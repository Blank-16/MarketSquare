import { CatalogHome } from "@/components/CatalogHome";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q, category } = await searchParams;
  return <CatalogHome initialQuery={q ?? ""} initialCategorySlug={category} />;
}
