"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { productService } from "@/services/productService";
import { ApiError } from "@/types/api-error";

export default function NewProductPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: productService.listCategories,
  });

  const createProduct = useMutation({
    mutationFn: () =>
      productService.create({
        title,
        description,
        price: Number(price),
        stockQuantity: Number(stockQuantity),
        categoryId,
        imageUrls: imageUrl ? [imageUrl] : [],
      }),
    onSuccess: () => router.push("/seller/dashboard"),
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not create this listing."),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    createProduct.mutate();
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display mb-6 text-3xl font-semibold">New listing</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Title</label>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Description</label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
            rows={4}
            className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Price (USD)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              required
              className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Stock</label>
            <input
              type="number"
              min={0}
              value={stockQuantity}
              onChange={(event) => setStockQuantity(event.target.value)}
              required
              className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Category</label>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
            className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
          >
            <option value="" disabled>
              Select a category
            </option>
            {categories?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Image URL</label>
          <input
            value={imageUrl}
            onChange={(event) => setImageUrl(event.target.value)}
            placeholder="https://…"
            className="w-full rounded-md border border-[var(--color-border)] px-3 py-2"
          />
          <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
            Direct-to-S3 pre-signed upload is the production path for this field; a plain URL keeps this
            demo self-contained without cloud storage credentials.
          </p>
        </div>

        {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}

        <button
          type="submit"
          disabled={createProduct.isPending}
          className="w-full rounded-md bg-[var(--color-primary)] py-2 font-medium text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
        >
          {createProduct.isPending ? "Creating…" : "Create draft listing"}
        </button>
      </form>
    </div>
  );
}
