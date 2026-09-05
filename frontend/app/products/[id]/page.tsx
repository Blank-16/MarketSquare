"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheck,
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
import { cartService } from "@/services/cartService";
import { productService } from "@/services/productService";
import { reviewService } from "@/services/reviewService";
import { sellerService } from "@/services/sellerService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { ApiError } from "@/types/api-error";

function money(value: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function SellerPanel({ sellerId }: { sellerId: string }) {
  const seller = useQuery({
    queryKey: ["seller", sellerId],
    queryFn: () => sellerService.getById(sellerId),
    retry: false,
  });

  if (!seller.data) return null;

  return (
    <section
      className="mt-7 rounded-[1.5rem] border border-brand-100 bg-brand-50 p-5"
      aria-label="Seller information"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-wider text-ink-500 uppercase">Sold by</p>
          <Link
            href={`/stores/${seller.data.id}`}
            className="mt-1 block font-black text-brand-700 hover:underline"
          >
            {seller.data.storeName}
          </Link>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="flex items-center gap-1 rounded bg-success-500 px-2 py-1 font-bold text-white">
            {seller.data.averageRating > 0 ? seller.data.averageRating.toFixed(1) : "New"}
            <Star aria-hidden="true" size={12} fill="currentColor" />
          </span>
          <span className="text-ink-500">{seller.data.totalOrders.toLocaleString()} orders</span>
        </div>
      </div>
      <Link
        href={`/stores/${seller.data.id}`}
        className="mt-4 inline-flex text-xs font-black text-brand-700 hover:underline"
      >
        Visit this storefront →
      </Link>
    </section>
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
      className="rounded-[1.25rem] border border-line bg-canvas p-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate();
      }}
    >
      <h3 className="font-black">Review this product</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-[140px_1fr]">
        <label className="text-sm font-semibold">
          Rating
          <select
            value={rating}
            onChange={(event) => setRating(Number(event.target.value))}
            className="mt-1 block h-11 w-full rounded-md border border-line bg-white px-3"
          >
            {[5, 4, 3, 2, 1].map((value) => (
              <option key={value} value={value}>
                {value} stars
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Your experience
          <textarea
            required
            minLength={5}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            rows={3}
            className="mt-1 block w-full rounded-md border border-line bg-white px-3 py-2"
          />
        </label>
      </div>
      {mutation.isError && (
        <p className="mt-2 text-sm font-semibold text-danger-500">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : "Your review could not be submitted."}
        </p>
      )}
      <button
        type="submit"
        disabled={mutation.isPending}
        className="mt-3 rounded-md bg-brand-600 px-5 py-2 text-sm font-bold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {mutation.isPending ? "Submitting…" : "Submit review"}
      </button>
    </form>
  );
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const [selectedVariantId, setSelectedVariantId] = useState<string>();
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const product = useQuery({ queryKey: ["product", id], queryFn: () => productService.getById(id) });
  const reviews = useQuery({ queryKey: ["reviews", id], queryFn: () => reviewService.listByProduct(id) });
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

  const addToCart = useMutation({
    mutationFn: () => cartService.addItem(id, selectedVariant?.id ?? null, quantity),
    onSuccess: (cart) => queryClient.setQueryData(["cart"], cart),
  });

  if (product.isLoading) {
    return (
      <main className="container-shell py-10">
        <div className="h-[600px] animate-pulse rounded-xl bg-slate-200" />
      </main>
    );
  }
  if (product.isError || !product.data) {
    return (
      <main className="container-shell py-20 text-center">
        <h1 className="text-2xl font-black">Product unavailable</h1>
        <p className="mt-2 text-ink-500">This listing may have been removed or archived.</p>
        <Link href="/" className="mt-5 inline-block font-bold text-brand-600">
          Return to catalog
        </Link>
      </main>
    );
  }

  const item = product.data;
  const images = item.imageUrls.length ? item.imageUrls : ["/placeholder-product.jpg"];
  const activeImageUrl = images[activeImage] ?? "/placeholder-product.jpg";
  const price = selectedVariant?.price ?? item.price;
  const compareAtPrice = selectedVariant?.compareAtPrice ?? item.compareAtPrice;
  const discount =
    compareAtPrice && compareAtPrice > price ? Math.round((1 - price / compareAtPrice) * 100) : null;
  const inStock = Boolean(selectedVariant?.available);

  return (
    <main className="container-shell py-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="mb-5 text-xs text-ink-500">
        <Link href="/" className="hover:text-brand-600">
          Home
        </Link>{" "}
        /{" "}
        <Link
          href={`/?category=${encodeURIComponent(item.categorySlug)}#catalog`}
          className="hover:text-brand-600"
        >
          {item.categoryName}
        </Link>{" "}
        / <span className="text-ink-700">{item.title}</span>
      </nav>

      <div className="surface-card grid overflow-hidden rounded-[2rem] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="border-b border-line bg-[#ecebe5] p-4 sm:p-7 lg:border-r lg:border-b-0">
          <div className="relative aspect-square overflow-hidden rounded-[1.5rem] bg-white">
            <Image
              src={activeImageUrl}
              alt={item.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="object-contain p-4"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-4 flex gap-2 overflow-x-auto" aria-label="Product images">
              {images.map((image, index) => (
                <button
                  key={`${image}-${index}`}
                  type="button"
                  onClick={() => setActiveImage(index)}
                  aria-label={`View image ${index + 1}`}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-md border bg-white ${activeImage === index ? "border-brand-500 ring-2 ring-brand-100" : "border-line"}`}
                >
                  <Image src={image} alt="" fill sizes="64px" className="object-contain p-1" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="p-5 sm:p-8">
          <p className="eyebrow">{item.brand || item.categoryName}</p>
          <h1 className="display-title mt-3 text-3xl leading-tight sm:text-4xl">{item.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="flex items-center gap-1 rounded bg-success-500 px-2 py-1 font-bold text-white">
              {averageRating ? averageRating.toFixed(1) : "New"}
              <Star aria-hidden="true" size={12} fill="currentColor" />
            </span>
            <a href="#reviews" className="font-semibold text-brand-600 hover:underline">
              {reviews.data?.totalElements ?? 0} ratings & reviews
            </a>
            <span className="flex items-center gap-1 text-ink-500">
              <BadgeCheck aria-hidden="true" size={16} /> Verified listing
            </span>
          </div>

          <div className="mt-6 rounded-[1.5rem] bg-canvas p-5">
            <p className="text-[10px] font-black tracking-widest text-success-500 uppercase">Market price</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-black">{money(price)}</span>
              {compareAtPrice && (
                <span className="text-lg text-ink-500 line-through">{money(compareAtPrice)}</span>
              )}
              {discount && <span className="font-bold text-success-500">{discount}% off</span>}
            </div>
            <p className="mt-1 text-xs text-ink-500">
              Taxes calculated at checkout. Stripe may present supported local currency.
            </p>
          </div>

          {item.variants.length > 0 && (
            <fieldset className="mt-6">
              <legend className="text-sm font-black">Choose an option</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {item.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={!variant.available}
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`min-w-28 rounded-2xl border px-4 py-3 text-left text-sm ${selectedVariant?.id === variant.id ? "border-brand-500 bg-brand-50 ring-2 ring-brand-100" : "border-line bg-white"} disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-ink-500`}
                  >
                    <span className="block font-bold">{variant.name}</span>
                    <span className="mt-0.5 block text-xs">
                      {money(variant.price)} ·{" "}
                      {variant.available ? `${variant.stockQuantity} left` : "Sold out"}
                    </span>
                  </button>
                ))}
              </div>
              {selectedVariant && Object.keys(selectedVariant.attributes).length > 0 && (
                <p className="mt-2 text-xs text-ink-500">
                  {Object.entries(selectedVariant.attributes)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(" · ")}
                </p>
              )}
            </fieldset>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <label className="sr-only" htmlFor="product-quantity">
              Quantity
            </label>
            <select
              id="product-quantity"
              value={quantity}
              disabled={!inStock}
              onChange={(event) => setQuantity(Number(event.target.value))}
              className="h-12 min-w-[100px] cursor-pointer rounded-full border border-line bg-white py-0 pl-5 pr-10 font-bold text-ink-950 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {Array.from({ length: Math.min(selectedVariant?.stockQuantity ?? 1, 10) }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  Qty: {index + 1}
                </option>
              ))}
            </select>
            {email ? (
              <button
                type="button"
                onClick={() => addToCart.mutate()}
                disabled={!inStock || addToCart.isPending}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-accent-400 px-6 font-black text-ink-950 hover:bg-accent-500 disabled:bg-slate-300"
              >
                <ShoppingCart aria-hidden="true" size={20} />{" "}
                {addToCart.isPending ? "Adding…" : inStock ? "Add to cart" : "Out of stock"}
              </button>
            ) : (
              <Link
                href={`/login?next=/products/${id}`}
                className="flex h-12 flex-1 items-center justify-center rounded-full bg-brand-600 px-6 font-black text-white"
              >
                Sign in to buy
              </Link>
            )}
            {email ? (
              <button
                type="button"
                aria-label={wishlist.isWishlisted(id) ? "Remove from wishlist" : "Add to wishlist"}
                aria-pressed={wishlist.isWishlisted(id)}
                onClick={() => wishlist.toggle(id)}
                className="grid h-12 w-12 place-items-center rounded-full border border-line bg-white text-danger-500"
              >
                <Heart
                  aria-hidden="true"
                  size={21}
                  fill={wishlist.isWishlisted(id) ? "currentColor" : "none"}
                />
              </button>
            ) : (
              <Link
                href={`/login?next=/products/${id}`}
                aria-label="Sign in to add this product to your wishlist"
                className="grid h-12 w-12 place-items-center rounded-full border border-line bg-white text-danger-500"
              >
                <Heart aria-hidden="true" size={21} />
              </Link>
            )}
          </div>
          {addToCart.isSuccess && (
            <p role="status" className="mt-3 text-sm font-bold text-success-500">
              Added to your cart.
            </p>
          )}
          {addToCart.isError && (
            <p role="alert" className="mt-3 text-sm font-bold text-danger-500">
              {addToCart.error instanceof ApiError
                ? addToCart.error.message
                : "This item could not be added."}
            </p>
          )}

          <div className="mt-6 grid gap-3 border-t border-line pt-5 sm:grid-cols-2">
            {[
              { icon: Truck, title: "Tracked delivery", body: "Standard and express options" },
              { icon: RotateCcw, title: "30-day returns", body: "Request returns from Orders" },
              { icon: ShieldCheck, title: "Secure payments", body: "Processed by Stripe" },
              { icon: PackageCheck, title: "Stock verified", body: "SKU-level availability" },
            ].map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex items-center gap-3">
                <Icon aria-hidden="true" className="text-brand-600" size={21} />
                <div>
                  <p className="text-sm font-bold">{title}</p>
                  <p className="text-xs text-ink-500">{body}</p>
                </div>
              </div>
            ))}
          </div>

          <SellerPanel sellerId={item.sellerId} />
        </section>
      </div>

      <section className="surface-card mt-6 rounded-[2rem] p-5 sm:p-8">
        <p className="eyebrow">Inside the listing</p>
        <h2 className="display-title mt-2 text-3xl">Product details</h2>
        <p className="mt-4 max-w-4xl whitespace-pre-line text-sm leading-7 text-ink-700">
          {item.description}
        </p>
        {selectedVariant && (
          <dl className="mt-5 grid max-w-2xl grid-cols-[140px_1fr] gap-y-2 border-t border-line pt-4 text-sm">
            <dt className="font-bold text-ink-500">SKU</dt>
            <dd>{selectedVariant.sku}</dd>
            {Object.entries(selectedVariant.attributes).map(([key, value]) => (
              <span className="contents" key={key}>
                <dt className="font-bold text-ink-500">{key}</dt>
                <dd>{value}</dd>
              </span>
            ))}
          </dl>
        )}
      </section>

      {related.data && related.data.content.filter((entry) => entry.id !== id).length > 0 && (
        <section className="mt-10">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <p className="eyebrow">Keep exploring</p>
              <h2 className="display-title mt-2 text-3xl">More from {item.categoryName}</h2>
            </div>
            <Link
              href={`/?category=${encodeURIComponent(item.categorySlug)}#catalog`}
              className="hidden text-sm font-black text-brand-700 hover:underline sm:block"
            >
              View category →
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

      <section id="reviews" className="surface-card mt-6 scroll-mt-36 rounded-[2rem] p-5 sm:p-8">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <p className="eyebrow">Customer feedback</p>
            <h2 className="display-title mt-2 text-3xl">Ratings & reviews</h2>
          </div>
          <p className="text-sm font-bold">
            {averageRating ? `${averageRating.toFixed(1)} / 5` : "No ratings yet"}
          </p>
        </div>
        {email && <ReviewForm productId={id} />}
        <ul className="mt-5 divide-y divide-line">
          {reviews.data?.content.map((review) => (
            <li key={review.id} className="py-4">
              <div className="flex items-center gap-2">
                <span className="rounded bg-success-500 px-2 py-0.5 text-xs font-bold text-white">
                  {review.rating} ★
                </span>
                {review.verifiedPurchase && (
                  <span className="text-xs font-bold text-success-500">Verified purchase</span>
                )}
              </div>
              {review.comment && <p className="mt-2 text-sm leading-6 text-ink-700">{review.comment}</p>}
            </li>
          ))}
        </ul>
        {reviews.data?.content.length === 0 && (
          <p className="text-sm text-ink-500">Be the first to review this product after purchase.</p>
        )}
      </section>
    </main>
  );
}
