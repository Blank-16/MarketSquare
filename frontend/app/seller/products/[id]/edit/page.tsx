"use client";

import { use, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productService } from "@/services/productService";
import { ApiError } from "@/types/api-error";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const { data: product } = useQuery({
    queryKey: ["product", id],
    queryFn: () => productService.getById(id),
  });

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: productService.listCategories,
  });

  // Populate the form once, when the product first loads — an unconditional effect here would
  // stomp on the seller's in-progress edits every time an unrelated query refetch re-renders this
  // page, since `product` is a fresh object reference on every fetch.
  useEffect(() => {
    if (product && !isInitialized) {
      setTitle(product.title);
      setDescription(product.description);
      setPrice(String(product.price));
      setStockQuantity(String(product.stockQuantity));
      setImageUrl(product.imageUrls[0] ?? "");
      setIsInitialized(true);
    }
  }, [product, isInitialized]);

  useEffect(() => {
    if (product && categories && !categoryId) {
      const matched = categories.find((category) => category.name === product.categoryName);
      if (matched) {
        setCategoryId(matched.id);
      }
    }
  }, [product, categories, categoryId]);

  const updateProduct = useMutation({
    mutationFn: () =>
      productService.update(id, {
        title,
        description,
        price: Number(price),
        stockQuantity: Number(stockQuantity),
        categoryId,
        imageUrls: imageUrl ? [imageUrl] : [],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["product", id] });
      queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      router.push("/seller/dashboard");
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Could not save these changes."),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    updateProduct.mutate();
  }

  if (!product) {
    return <p className="text-sm text-[var(--color-ink-muted)]">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="font-display mb-6 text-3xl font-semibold">Edit listing</h1>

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
        </div>

        {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            disabled={updateProduct.isPending}
            className="rounded-md bg-[var(--color-primary)] px-6 py-2 font-medium text-white hover:bg-[var(--color-primary-dark)] disabled:opacity-60"
          >
            {updateProduct.isPending ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => router.push("/seller/dashboard")}
            className="text-sm text-[var(--color-ink-muted)]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
