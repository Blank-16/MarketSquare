import { ShieldX } from "lucide-react";
import Link from "next/link";

export function PlatformAccessRequired() {
  return (
    <main className="container-shell py-20 text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-50 text-danger-500">
        <ShieldX aria-hidden="true" size={30} />
      </span>
      <p className="eyebrow mt-6 justify-center">Restricted control plane</p>
      <h1 className="display-title mt-3 text-4xl">Super administrator access required</h1>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-ink-500">
        This workspace manages privileged staff identities and security audit records.
      </p>
      <Link
        href="/login?next=/platform"
        className="mt-7 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-semibold tracking-tight text-on-primary hover:bg-primary-hover"
      >
        Sign in with an authorized account
      </Link>
    </main>
  );
}
