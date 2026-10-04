"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { CatalogHome } from "@/components/CatalogHome";
import { parseFilters, serializeFilters, type CatalogFilters } from "@/lib/catalogFilters";

export function CatalogHomeRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseFilters(new URLSearchParams(params.toString())), [params]);

  function onFiltersChange(patch: Partial<CatalogFilters>) {
    const next = serializeFilters({ ...filters, ...patch });
    router.replace(`${pathname}${next ? `?${next}` : ""}#catalog`, { scroll: false });
  }

  return <CatalogHome filters={filters} onFiltersChange={onFiltersChange} />;
}
