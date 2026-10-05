import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="container-shell py-24 text-center">
      <p className="eyebrow">404</p>
      <h1 className="display-title mt-4 text-4xl">We couldn’t find that page</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-500">
        The address may be outdated, but there are plenty of products waiting in the marketplace.
      </p>
      <ButtonLink href="/" className="mt-7">
        Continue shopping
      </ButtonLink>
    </main>
  );
}
