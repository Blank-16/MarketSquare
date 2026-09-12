"use client";

import { useSearchParams } from "next/navigation";
import { CatalogHome } from "@/components/CatalogHome";

export function CatalogHomeRoute() {
  const params = useSearchParams();
  return (
    <CatalogHome
      initialQuery={params.get("q") ?? ""}
      initialCategorySlug={params.get("category") ?? undefined}
    />
  );
}
