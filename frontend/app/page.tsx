import { Suspense } from "react";
import { CatalogHome } from "@/components/CatalogHome";
import { CatalogHomeRoute } from "@/components/CatalogHomeRoute";

// Static shell: search parameters are read in the browser so one cached HTML document serves every visitor.
export default function HomePage() {
  return (
    <Suspense fallback={<CatalogHome initialQuery="" />}>
      <CatalogHomeRoute />
    </Suspense>
  );
}
