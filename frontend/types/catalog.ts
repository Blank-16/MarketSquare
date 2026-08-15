export interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export interface Product {
  id: string;
  sellerId: string;
  categoryName: string;
  title: string;
  description: string;
  price: number;
  stockQuantity: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  imageUrls: string[];
  createdAt: string;
}

export interface ProductPayload {
  title: string;
  description: string;
  price: number;
  stockQuantity: number;
  categoryId: string;
  imageUrls: string[];
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
