import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-display mb-3 text-3xl font-semibold">Page not found</h1>
      <p className="text-[var(--color-ink-muted)]">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/" className="mt-6 inline-block text-[var(--color-primary)] underline">
        Back to browsing
      </Link>
    </div>
  );
}
