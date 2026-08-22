import { CatalogHome } from "@/components/CatalogHome";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <CatalogHome initialQuery={q ?? ""} />;
}
