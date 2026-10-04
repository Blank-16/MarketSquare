"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
  ChevronRight,
  Heart,
  PackageCheck,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { AccordionSection } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { FormField, Select, Textarea } from "@/components/ui/Field";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { ProductDetailSkeleton } from "@/components/ui/Skeleton";
import { cartService } from "@/services/cartService";
import { productService } from "@/services/productService";
import { reviewService } from "@/services/reviewService";
import { sellerService } from "@/services/sellerService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { toast } from "@/hooks/useToast";
import { LOW_STOCK_THRESHOLD, formatMoney } from "@/lib/commerce";
import { ApiError } from "@/types/api-error";

const MAX_QUANTITY_CAP = 10;
const PLACEHOLDER_IMAGE = "/placeholder-product.webp";

type SectionId = "details" | "seller" | "reviews";

const perks = [
  { icon: Truck, title: "Tracked delivery", body: "Standard and express options" },
  { icon: RotateCcw, title: "30-day returns", body: "Request returns from Orders" },
  { icon: ShieldCheck, title: "Secure payments", body: "Processed by Stripe" },
  { icon: PackageCheck, title: "Stock verified", body: "SKU-level availability" },
] as const;

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex gap-0.5 text-brand-500" role="img" aria-label={`${value} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          aria-hidden="true"
          size={13}
          fill={index < Math.round(value) ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const mutation = useMutation({
    mutationFn: () => reviewService.create({ productId, rating, comment: comment.trim() }),
    onSuccess: () => {
      setComment("");
      void queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
    },
  });

  return (
    <form
      className="rounded-2xl border border-teal-500/10 bg-canvas-2/60 p-5 dark:border-slate-700/30"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <h3 className="text-sm font-semibold">Review this product</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[140px_1fr]">
        <FormField label="Rating" htmlFor="review-rating">
          <Select
            id="review-rating"
            value={rating}
            onChange={(event) => setRating(Number(event.target.value))}
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} stars
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="Your experience" htmlFor="review-comment">
          <Textarea
            id="review-comment"
            required
            minLength={5}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
          />
        </FormField>
      </div>
      {mutation.isError && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger-500">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : "Your review could not be submitted."}
        </p>
      )}
      <Button type="submit" size="sm" disabled={mutation.isPending} className="mt-4">
        {mutation.isPending ? "Submitting" : "Submit review"}
      </Button>
    </form>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const [selectedVariantId, setSelectedVariantId] = useState<string>();
  const [activeImage, setActiveImage] = useState(0);
  const [visitedImages, setVisitedImages] = useState<ReadonlySet<number>>(() => new Set([0]));
  const [quantity, setQuantity] = useState(1);
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>({
    details: true,
    seller: false,
    reviews: false,
  });

  const product = useQuery({ queryKey: ["product", id], queryFn: () => productService.getById(id) });
  const reviews = useQuery({ queryKey: ["reviews", id], queryFn: () => reviewService.listByProduct(id) });
  const sellerId = product.data?.sellerId;
  const seller = useQuery({
    queryKey: ["seller", sellerId],
    queryFn: () => sellerService.getById(sellerId ?? ""),
    enabled: Boolean(sellerId),
    retry: false,
  });
  const related = useQuery({
    queryKey: ["related-products", product.data?.categoryId, id],
    queryFn: () =>
      productService.search({
        categoryId: product.data?.categoryId,
        page: 0,
        size: 6,
        sort: "createdAt,desc",
      }),
    enabled: Boolean(product.data?.categoryId),
  });
  const selectedVariant =
    product.data?.variants.find((variant) => variant.id === selectedVariantId) ??
    product.data?.variants.find((variant) => variant.available) ??
    product.data?.variants[0];

  useEffect(() => {
    if (selectedVariant && !selectedVariantId) setSelectedVariantId(selectedVariant.id);
  }, [selectedVariant, selectedVariantId]);

  const averageRating = useMemo(() => {
    const entries = reviews.data?.content ?? [];
    return entries.length ? entries.reduce((sum, review) => sum + review.rating, 0) / entries.length : 0;
  }, [reviews.data]);

  const maxQuantity = Math.max(
    1,
    Math.min(
      selectedVariant?.stockQuantity ?? 1,
      product.data?.maxOrderQuantity ?? MAX_QUANTITY_CAP,
      MAX_QUANTITY_CAP,
    ),
  );
  const quantityToAdd = Math.min(quantity, maxQuantity);

  const addToCart = useMutation({
    mutationFn: () => cartService.addItem(id, selectedVariant?.id ?? null, quantityToAdd),
    onSuccess: (cart) => {
      queryClient.setQueryData(["cart"], cart);
      toast.success(
        `Added ${quantityToAdd} ${quantityToAdd > 1 ? "items" : "item"} to your cart.`,
        "Added to Cart",
      );
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : "Could not add this item to your cart.";
      toast.warning(msg, "Inventory Notice");
    },
  });

  function selectImage(index: number) {
    setActiveImage(index);
    setVisitedImages((current) => (current.has(index) ? current : new Set(current).add(index)));
  }

  function toggleSection(section: SectionId) {
    setOpenSections((current) => ({ ...current, [section]: !current[section] }));
  }

  function showReviews() {
    setOpenSections((current) => ({ ...current, reviews: true }));
    requestAnimationFrame(() =>
      document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }

  if (product.isLoading) return <ProductDetailSkeleton />;
  if (product.isError || !product.data) {
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="display-title text-3xl">Product unavailable</h1>
        <p className="mt-2 text-ink-500">This listing may have been removed or archived.</p>
        <Link
          href="/"
          className="mt-5 inline-block text-sm font-medium text-brand-700 underline underline-offset-4"
        >
          Return to catalog
        </Link>
      </main>
    );
  }

  const item = product.data;
  const images = item.imageUrls.length ? item.imageUrls : [PLACEHOLDER_IMAGE];
  const price = selectedVariant?.price ?? item.price;
  const compareAtPrice = selectedVariant?.compareAtPrice ?? item.compareAtPrice;
  const discount =
    compareAtPrice && compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : null;
  const inStock = Boolean(selectedVariant?.available);
  const lowStock =
    selectedVariant && selectedVariant.available && selectedVariant.stockQuantity <= LOW_STOCK_THRESHOLD
      ? selectedVariant.stockQuantity
      : null;
  const purchaseLimit = item.maxOrderQuantity ? item.maxOrderQuantity : null;
  const attributeEntries = selectedVariant ? Object.entries(selectedVariant.attributes) : [];
  const reviewCount = reviews.data?.totalElements ?? 0;
  const wishlisted = wishlist.isWishlisted(id);
  const roundButton =
    "grid h-12 w-12 shrink-0 place-items-center rounded-full border border-teal-500/20 bg-canvas-2/80 text-danger-500 hover:border-danger-500/50 dark:border-slate-700/50";

  return (
    <main className="container-shell py-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-700">
          Home
        </Link>
        <ChevronRight aria-hidden="true" size={13} />
        <Link
          href={`/?category=${encodeURIComponent(item.categorySlug)}#catalog`}
          className="hover:text-brand-700"
        >
          {item.categoryName}
        </Link>
        <ChevronRight aria-hidden="true" size={13} />
        <span className="text-ink-700">{item.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-14">
        <section aria-label="Product gallery" className="lg:sticky lg:top-36 lg:self-start">
          <div className="glass relative aspect-square overflow-hidden rounded-3xl shadow-card">
            {images.map((image, index) =>
              visitedImages.has(index) ? (
                <Image
                  key={`${image}-${index}`}
                  src={image}
                  alt={index === activeImage ? item.title : ""}
                  fill
                  priority={index === 0}
                  sizes="(max-width: 1024px) 100vw, 52vw"
                  className={`object-contain p-6 transition-opacity duration-500 ease-out ${index === activeImage ? "opacity-100" : "opacity-0"}`}
                />
              ) : null,
            )}
          </div>
          {images.length > 1 && (
            <div role="group" className="mt-4 flex gap-3 overflow-x-auto p-1" aria-label="Product images">
              {images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => selectImage(index)}
                  aria-label={`View image ${index + 1}`}
                  aria-current={activeImage === index}
                  className={`glass relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl hover:border-brand-500/60 ${activeImage === index ? "border-brand-500 ring-2 ring-brand-500/40" : "opacity-70 hover:opacity-100"}`}
                >
                  <Image src={image} alt="" fill sizes="72px" className="object-contain p-1.5" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Purchase options">
          <p className="eyebrow">{item.brand || item.categoryName}</p>
          <h1 className="display-title mt-3 text-3xl sm:text-4xl">{item.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <span className="flex items-center gap-2">
              <Stars value={averageRating} />
              <span className="font-medium tabular-nums">
                {averageRating ? averageRating.toFixed(1) : "New"}
              </span>
            </span>
            <button
              type="button"
              onClick={showReviews}
              className="text-ink-500 underline-offset-4 hover:text-brand-700 hover:underline"
            >
              {reviewCount} ratings & reviews
            </button>
            <span className="flex items-center gap-1.5 text-ink-500">
              <BadgeCheck aria-hidden="true" size={15} className="text-brand-500" /> Verified listing
            </span>
          </div>

          <div className="mt-7 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-4xl font-semibold tracking-tight tabular-nums">{formatMoney(price)}</span>
            {compareAtPrice && compareAtPrice > price && (
              <span className="text-lg text-ink-500 line-through tabular-nums">
                {formatMoney(compareAtPrice)}
              </span>
            )}
            {discount && (
              <span className="rounded-full bg-accent-400 px-2.5 py-1 text-xs font-semibold text-on-accent">
                {discount}% off
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-ink-500">
            Taxes calculated at checkout. Stripe may present supported local currency.
          </p>

          {item.variants.length > 0 && (
            <fieldset className="mt-8">
              <legend className="text-sm font-semibold">Choose an option</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {item.variants.map((variant) => {
                  const selected = selectedVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={!variant.available}
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`rounded-full border px-4 py-2 text-sm font-medium ${selected ? "border-brand-500 bg-brand-50 text-brand-700 shadow-glow" : "border-teal-500/20 bg-canvas-2/60 text-ink-950 hover:border-brand-500/60 dark:border-slate-700/50"} disabled:cursor-not-allowed disabled:text-ink-500 disabled:line-through disabled:opacity-50 disabled:hover:border-teal-500/20`}
                    >
                      {variant.name}
                      <span className="ml-2 text-xs font-normal text-ink-500 tabular-nums no-underline">
                        {formatMoney(variant.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
              {attributeEntries.length > 0 && (
                <p className="mt-3 text-xs text-ink-500">
                  {attributeEntries.map(([key, value]) => `${key}: ${value}`).join(", ")}
                </p>
              )}
            </fieldset>
          )}

          {(lowStock !== null ||
            purchaseLimit !== null ||
            (selectedVariant && !selectedVariant.available)) && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {selectedVariant && !selectedVariant.available && <Badge tone="warn">Sold out</Badge>}
              {lowStock !== null && <Badge tone="warn">Only {lowStock} left in stock</Badge>}
              {purchaseLimit !== null && <Badge tone="info">Limit {purchaseLimit} per customer</Badge>}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <QuantityStepper
              value={quantityToAdd}
              max={maxQuantity}
              disabled={!inStock}
              onChange={setQuantity}
            />
            {email ? (
              <Button
                onClick={() => addToCart.mutate()}
                disabled={!inStock || addToCart.isPending}
                className="min-w-44 flex-1"
              >
                <ShoppingCart aria-hidden="true" size={18} />
                {addToCart.isPending ? "Adding" : inStock ? "Add to cart" : "Out of stock"}
              </Button>
            ) : (
              <ButtonLink href={`/login?next=/products/${id}`} className="min-w-44 flex-1">
                Sign in to buy
              </ButtonLink>
            )}
            {email ? (
              <button
                type="button"
                aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={wishlisted}
                onClick={() => wishlist.toggle(id)}
                className={roundButton}
              >
                <Heart aria-hidden="true" size={19} fill={wishlisted ? "currentColor" : "none"} />
              </button>
            ) : (
              <Link
                href={`/login?next=/products/${id}`}
                aria-label="Sign in to add this product to your wishlist"
                className={roundButton}
              >
                <Heart aria-hidden="true" size={19} />
              </Link>
            )}
          </div>
          {inStock && (
            <p className="mt-3 text-xs text-ink-500">
              {quantityToAdd >= maxQuantity
                ? purchaseLimit !== null && purchaseLimit <= (selectedVariant?.stockQuantity ?? 0)
                  ? `Maximum of ${purchaseLimit} per order for this item.`
                  : "You have selected all available stock."
                : `Up to ${maxQuantity} per order.`}
            </p>
          )}
          {addToCart.isSuccess && (
            <p role="status" className="mt-3 text-sm font-medium text-success-500">
              Added to your cart.
            </p>
          )}
          {addToCart.isError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger-500">
              {addToCart.error instanceof ApiError
                ? addToCart.error.message
                : "This item could not be added."}
            </p>
          )}

          <ul className="mt-8 grid gap-4 border-t border-teal-500/10 pt-6 sm:grid-cols-2 dark:border-slate-700/30">
            {perks.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex items-center gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
                  <Icon aria-hidden="true" size={17} />
                </span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="text-xs text-ink-500">{body}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="glass mt-8 rounded-3xl px-6">
            <AccordionSection
              id="details"
              title="Description"
              open={openSections.details}
              onToggle={() => toggleSection("details")}
            >
              <p className="max-w-prose text-sm leading-7 whitespace-pre-line text-ink-700">
                {item.description}
              </p>
              {selectedVariant && (
                <dl className="mt-5 grid max-w-md grid-cols-[120px_1fr] gap-y-2 border-t border-teal-500/10 pt-4 text-sm dark:border-slate-700/30">
                  <dt className="text-ink-500">SKU</dt>
                  <dd>{selectedVariant.sku}</dd>
                  {attributeEntries.map(([key, value]) => (
                    <span className="contents" key={key}>
                      <dt className="text-ink-500">{key}</dt>
                      <dd>{value}</dd>
                    </span>
                  ))}
                </dl>
              )}
            </AccordionSection>

            {seller.data && (
              <AccordionSection
                id="seller"
                title="Seller store"
                meta={seller.data.storeName}
                open={openSections.seller}
                onToggle={() => toggleSection("seller")}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Sold by</p>
                    <Link
                      href={`/stores/${seller.data.id}`}
                      className="mt-1 block font-semibold text-brand-700 hover:underline"
                    >
                      {seller.data.storeName}
                    </Link>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 font-semibold text-brand-700">
                      <Star aria-hidden="true" size={13} fill="currentColor" />
                      {seller.data.averageRating > 0 ? seller.data.averageRating.toFixed(1) : "New"}
                    </span>
                    <span className="text-ink-500">{seller.data.totalOrders.toLocaleString()} orders</span>
                  </div>
                </div>
                <Link
                  href={`/stores/${seller.data.id}`}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
                >
                  Visit this storefront <ChevronRight aria-hidden="true" size={15} />
                </Link>
              </AccordionSection>
            )}

            <div id="reviews" className="scroll-mt-32">
              <AccordionSection
                id="reviews-section"
                title="Ratings & reviews"
                meta={averageRating ? `${averageRating.toFixed(1)} / 5` : "No ratings yet"}
                open={openSections.reviews}
                onToggle={() => toggleSection("reviews")}
              >
                {email && <ReviewForm productId={id} />}
                <ul className="mt-2 divide-y divide-teal-500/10 dark:divide-slate-700/30">
                  {reviews.data?.content.map((review) => (
                    <li key={review.id} className="py-4">
                      <div className="flex items-center gap-3">
                        <Stars value={review.rating} />
                        {review.verifiedPurchase && (
                          <span className="text-xs font-medium text-success-500">Verified purchase</span>
                        )}
                      </div>
                      {review.comment && (
                        <p className="mt-2 text-sm leading-6 text-ink-700">{review.comment}</p>
                      )}
                    </li>
                  ))}
                </ul>
                {reviews.data?.content.length === 0 && (
                  <p className="text-sm text-ink-500">Be the first to review this product after purchase.</p>
                )}
              </AccordionSection>
            </div>
          </div>
        </section>
      </div>

      {related.data && related.data.content.filter((entry) => entry.id !== id).length > 0 && (
        <section className="mt-20">
          <div className="mb-6 flex items-end justify-between">
            <div>
              <p className="eyebrow">Keep exploring</p>
              <h2 className="display-title mt-2 text-3xl">More from {item.categoryName}</h2>
            </div>
            <Link
              href={`/?category=${encodeURIComponent(item.categorySlug)}#catalog`}
              className="hidden items-center gap-1 text-sm font-medium text-brand-700 hover:underline sm:flex"
            >
              View category <ChevronRight aria-hidden="true" size={15} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {related.data.content
              .filter((entry) => entry.id !== id)
              .slice(0, 5)
              .map((entry) => (
                <ProductCard key={entry.id} product={entry} compact />
              ))}
          </div>
        </section>
      )}
    </main>
  );
}
