export const SORT_OPTIONS = ["createdAt,desc", "price,asc", "price,desc", "title,asc"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

export const DEFAULT_SORT: SortOption = "createdAt,desc";

export interface CatalogFilters {
  q: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  sort: SortOption;
  /** Zero-based page index. The URL carries it one-based. */
  page: number;
}

export const defaultFilters: CatalogFilters = { q: "", sort: DEFAULT_SORT, page: 0 };

function parseNumber(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function isSortOption(value: string | null): value is SortOption {
  return SORT_OPTIONS.some((option) => option === value);
}

export function parseFilters(params: URLSearchParams): CatalogFilters {
  const pageParam = parseNumber(params.get("page"));
  const sort = params.get("sort");
  return {
    q: params.get("q")?.trim() ?? "",
    category: params.get("category") || undefined,
    minPrice: parseNumber(params.get("min")),
    maxPrice: parseNumber(params.get("max")),
    sort: isSortOption(sort) ? sort : DEFAULT_SORT,
    page: pageParam !== undefined && pageParam >= 1 ? Math.floor(pageParam) - 1 : 0,
  };
}

export function serializeFilters(filters: CatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.minPrice !== undefined) params.set("min", String(filters.minPrice));
  if (filters.maxPrice !== undefined) params.set("max", String(filters.maxPrice));
  if (filters.sort !== DEFAULT_SORT) params.set("sort", filters.sort);
  if (filters.page > 0) params.set("page", String(filters.page + 1));
  return params.toString();
}
