import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container-shell py-24 text-center">
      <p className="text-sm font-black tracking-widest text-brand-600 uppercase">404</p>
      <h1 className="mt-3 text-4xl font-black">We couldn&apos;t find that page</h1>
      <p className="mx-auto mt-3 max-w-md text-ink-500">
        The address may be outdated, but there are plenty of products waiting in the marketplace.
      </p>
      <Link
        href="/"
        className="mt-7 inline-flex rounded-md bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-deep"
      >
        Continue shopping
      </Link>
    </main>
  );
}
