"use client";

import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productService } from "@/services/productService";
import { reviewService } from "@/services/reviewService";
import { cartService } from "@/services/cartService";
import { sellerService } from "@/services/sellerService";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useWishlist } from "@/hooks/useWishlist";
import { ApiError } from "@/types/api-error";
import { Heart, Star } from "lucide-react";

function formatPrice(price: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price);
}

function SoldByBlock({ sellerUserId }: { sellerUserId: string }) {
  const { data: seller } = useQuery({
    queryKey: ["seller-by-user", sellerUserId],
    queryFn: () => sellerService.getByUserId(sellerUserId),
    retry: false,
  });

  if (!seller) {
    return null;
  }

  return (
    <div className="mt-6 flex items-center justify-between rounded-md border border-[var(--color-border)] p-3 text-sm">
      <div>
        <p className="text-xs uppercase tracking-wide text-[var(--color-ink-muted)]">Sold by</p>
        <p className="font-medium">{seller.storeName}</p>
      </div>
      <div className="flex items-center gap-1 text-[var(--color-gold)]">
        <Star size={14} fill="currentColor" />
        <span className="text-[var(--color-ink)]">
          {seller.averageRating > 0 ? seller.averageRating.toFixed(1) : "New"}
        </span>
        <span className="text-[var(--color-ink-muted)]">· {seller.totalOrders} orders</span>
      </div>
    </div>
  );
}

function ReviewForm({ productId }: { productId: string }) {
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const submitReview = useMutation({
    mutationFn: () => reviewService.create({ productId, rating, comment }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reviews", productId] });
      setIsOpen(false);
      setComment("");
    },
  });

  if (!isOpen) {
    return (
      <button onClick={() => setIsOpen(true)} className="mb-4 text-sm text-[var(--color-primary)] underline">
        Leave a review
      </button>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitReview.mutate();
      }}
      className="mb-6 space-y-3 rounded-md border border-[var(--color-border)] p-4"
    >
      <div className="flex items-center gap-2">
        <label htmlFor="rating" className="text-sm font-medium">
          Rating
        </label>
        <select
          id="rating"
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
          className="rounded-md border border-[var(--color-border)] px-2 py-1 text-sm"
        >
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} star{value > 1 ? "s" : ""}
            </option>
          ))}
        </select>
      </div>

      <textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Share your thoughts about this product"
        rows={3}
        className="w-full rounded-md border border-[var(--color-border)] px-3 py-2 text-sm"
      />

      {submitReview.isError && (
        <p className="text-sm text-[var(--color-danger)]">
          {submitReview.error instanceof ApiError
            ? submitReview.error.message
            : "Could not submit your review."}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={submitReview.isPending}
          className="rounded-md bg-[var(--color-primary)] px-4 py-1.5 text-sm text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
        >
          {submitReview.isPending ? "Submitting…" : "Submit review"}
        </button>
        <button type="button" onClick={() => setIsOpen(false)} className="text-sm text-[var(--color-ink-muted)]">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const email = useAuthStore((state) => state.email);
  const wishlist = useWishlist();
  const [quantity, setQuantity] = useState(1);
  const [addToCartError, setAddToCartError] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);

  const { data: product, isLoading } = useQuery({
    queryKey: ["product", id],
    queryFn: () => productService.getById(id),
  });

  const { data: reviews } = useQuery({
    queryKey: ["reviews", id],
    queryFn: () => reviewService.listByProduct(id),
  });

  const addToCart = useMutation({
    mutationFn: () => cartService.addItem(id, quantity),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["cart"] });
      setAddedToCart(true);
      setAddToCartError(null);
    },
    onError: (err) => {
      setAddToCartError(err instanceof ApiError ? err.message : "Could not add this item to your cart.");
    },
  });

  if (isLoading) {
    return <p className="text-sm text-[var(--color-ink-muted)]">Loading…</p>;
  }

  if (!product) {
    return <p className="text-sm text-[var(--color-danger)]">This listing could not be found.</p>;
  }

  return (
    <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
      <div className="aspect-square overflow-hidden rounded-lg bg-[var(--color-bg)]">
        {product.imageUrls[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.imageUrls[0]} alt={product.title} className="h-full w-full object-cover" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/placeholder-product.jpg" alt="Product placeholder" className="h-full w-full object-cover opacity-80 grayscale sm:grayscale-0" />
        )}
      </div>

      <div>
        <p className="text-xs uppercase tracking-wide text-[var(--color-ink-muted)]">{product.categoryName}</p>
        <h1 className="font-display mt-1 text-3xl font-semibold">{product.title}</h1>
        <p className="font-price mt-3 text-2xl text-[var(--color-primary-dark)]">{formatPrice(product.price)}</p>
        <p className="mt-4 whitespace-pre-line text-[var(--color-ink)]">{product.description}</p>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)]">
          {product.stockQuantity > 0 ? `${product.stockQuantity} in stock` : "Out of stock"}
        </p>

        {email ? (
          <div className="mt-6 flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={product.stockQuantity}
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              className="w-20 rounded-md border border-[var(--color-border)] px-3 py-2"
            />
            <button
              onClick={() => addToCart.mutate()}
              disabled={addToCart.isPending || product.stockQuantity === 0}
              className="rounded-md bg-[var(--color-primary)] px-6 py-2 font-medium text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
            >
              {addToCart.isPending ? "Adding…" : "Add to cart"}
            </button>
            <button
              onClick={() => wishlist.toggle(product.id)}
              aria-label={wishlist.isWishlisted(product.id) ? "Remove from wishlist" : "Add to wishlist"}
              aria-pressed={wishlist.isWishlisted(product.id)}
              className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--color-border)] hover:text-[var(--color-accent)]"
            >
              <Heart
                size={18}
                fill={wishlist.isWishlisted(product.id) ? "currentColor" : "none"}
                className={wishlist.isWishlisted(product.id) ? "text-[var(--color-accent)]" : ""}
              />
            </button>
          </div>
        ) : (
          <p className="mt-6 text-sm text-[var(--color-ink-muted)]">Log in to add this to your cart.</p>
        )}

        {addedToCart && <p className="mt-2 text-sm text-[var(--color-primary)]">Added to your cart.</p>}
        {addToCartError && <p className="mt-2 text-sm text-[var(--color-danger)]">{addToCartError}</p>}

        <SoldByBlock sellerUserId={product.sellerId} />

        <section className="mt-10 border-t border-[var(--color-border)] pt-6">
          <h2 className="font-display mb-4 text-xl font-semibold">Reviews</h2>

          {email && <ReviewForm productId={id} />}

          {reviews?.content.length === 0 && (
            <p className="text-sm text-[var(--color-ink-muted)]">No reviews yet.</p>
          )}
          <ul className="space-y-4">
            {reviews?.content.map((review) => (
              <li key={review.id} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-[var(--color-gold)]">{"★".repeat(review.rating)}</span>
                  {review.verifiedPurchase && (
                    <span className="text-xs text-[var(--color-primary)]">Verified purchase</span>
                  )}
                </div>
                {review.comment && <p className="mt-1 text-[var(--color-ink)]">{review.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
