import { StorefrontView } from "@/components/StorefrontView";

// Rendered on first request, then served from the Next.js cache and the CDN. Data loads in the browser.
export const revalidate = 60;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <StorefrontView id={id} />;
}
