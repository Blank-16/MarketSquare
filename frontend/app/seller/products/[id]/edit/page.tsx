"use client";

import { use, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ProductForm } from "@/components/seller/ProductForm";
import { productService } from "@/services/productService";
import { ApiError } from "@/types/api-error";
import type { ProductPayload } from "@/types/catalog";

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const product = useQuery({ queryKey: ["product", id], queryFn: () => productService.getById(id) });
  const categories = useQuery({ queryKey: ["categories"], queryFn: productService.listCategories });
  const update = useMutation({
    mutationFn: (payload: ProductPayload) => productService.update(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["product", id] });
      void queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      router.push("/seller/dashboard");
    },
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : "The listing could not be updated."),
  });
  return (
    <main className="container-shell max-w-5xl py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Seller Center</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Edit listing</h1>
      </div>
      {product.isLoading || categories.isLoading ? (
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      ) : product.data ? (
        <ProductForm
          categories={categories.data ?? []}
          initialProduct={product.data}
          pending={update.isPending}
          error={error}
          submitLabel="Save changes"
          onCancel={() => router.push("/seller/dashboard")}
          onSubmit={(payload) => update.mutate(payload)}
        />
      ) : (
        <p className="text-sm font-semibold text-danger-500">This listing could not be loaded.</p>
      )}
    </main>
  );
}
