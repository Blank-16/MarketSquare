export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export interface Product {
  id: string;
  sellerId: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  description: string;
  price: number;
  stockQuantity: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  imageUrls: string[];
  createdAt: string;
  brand: string;
  variants: ProductVariant[];
  compareAtPrice: number | null;
  available: boolean;
  maxOrderQuantity?: number | null;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  attributes: Record<string, string>;
  available: boolean;
}

export interface ProductPayload {
  title: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: string;
  imageUrls: string[];
  brand?: string;
  variants?: ProductVariantPayload[];
  maxOrderQuantity?: number | null;
}

export interface ProductVariantPayload {
  sku: string;
  name: string;
  price: number;
  compareAtPrice?: number | null;
  stockQuantity: number;
  attributes: Record<string, string>;
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface ProductSuggestion {
  id: string;
  title: string;
  price: number;
  imageUrl: string | null;
}
