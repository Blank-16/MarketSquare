import { api } from "@/lib/api";
import type { Page, Product, ProductPayload, ProductSuggestion, Category } from "@/types/catalog";

export interface ProductSearchParams {
  sellerId?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  q?: string;
  page?: number;
  size?: number;
  sort?: string;
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const productService = {
  search: (params: ProductSearchParams) =>
    api.get<Page<Product>>(
      `/products${buildQuery({
        sellerId: params.sellerId,
        categoryId: params.categoryId,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        q: params.q,
        page: params.page,
        size: params.size,
        sort: params.sort,
      })}`,
    ),
  popular: (categoryId?: string, limit = 8) =>
    api.get<Product[]>(`/products/popular${buildQuery({ categoryId, limit })}`),
  suggest: (q: string) => api.get<ProductSuggestion[]>(`/products/suggest${buildQuery({ q })}`),
  getById: (id: string) => api.get<Product>(`/products/${id}`),
  listCategories: () => api.get<Category[]>("/categories"),
  create: (payload: ProductPayload) => api.post<Product>("/products", payload),
  update: (id: string, payload: ProductPayload) => api.patch<Product>(`/products/${id}`, payload),
  publish: (id: string) => api.post<void>(`/products/${id}/publish`),
  archive: (id: string) => api.delete<void>(`/products/${id}`),
  mine: (page = 0, size = 20) => api.get<Page<Product>>(`/products/mine${buildQuery({ page, size })}`),
};
