"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ProductForm } from "@/components/seller/ProductForm";
import { productService } from "@/services/productService";
import { ApiError } from "@/types/api-error";
import type { ProductPayload } from "@/types/catalog";

export default function NewProductPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const categories = useQuery({ queryKey: ["categories"], queryFn: productService.listCategories });
  const create = useMutation({
    mutationFn: (payload: ProductPayload) => productService.create(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["seller-products"] });
      router.push("/seller/dashboard");
    },
    onError: (cause) =>
      setError(cause instanceof ApiError ? cause.message : "The listing could not be created."),
  });
  return (
    <main className="container-shell max-w-5xl py-8">
      <div className="mb-6">
        <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Seller Center</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Create a listing</h1>
      </div>
      {categories.isLoading ? (
        <div className="h-96 animate-pulse rounded-xl bg-slate-200" />
      ) : (
        <ProductForm
          categories={categories.data ?? []}
          pending={create.isPending}
          error={error}
          submitLabel="Create draft listing"
          onCancel={() => router.push("/seller/dashboard")}
          onSubmit={(payload) => create.mutate(payload)}
        />
      )}
    </main>
  );
}
