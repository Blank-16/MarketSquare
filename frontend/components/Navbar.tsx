import Link from "next/link";
import { ShoppingBag } from "lucide-react";

export function Navbar() {
  return (
    <header className="fixed top-0 w-full z-50 bg-surface/80 dark:bg-surface-container/80 backdrop-blur-md border-b border-outline-variant/30 dark:border-outline/20">
      <div className="flex justify-between items-center w-full px-margin-mobile md:px-margin-desktop py-4 max-w-container-max mx-auto">
        <Link
          href="/"
          className="font-display text-display-lg-mobile md:text-3xl tracking-tighter text-primary dark:text-primary-fixed-dim"
        >
          ARTISAN
        </Link>
        <nav className="flex items-center gap-6 text-sm text-primary dark:text-primary-fixed-dim">
          <Link href="/cart" className="hover:bg-surface-container-low dark:hover:bg-surface-container-highest transition-all duration-300 rounded-full p-2 scale-95 active:scale-90 relative">
            <ShoppingBag size={24} strokeWidth={1.5} />
          </Link>
          <div className="flex items-center gap-3 border-l border-outline-variant/50 pl-6">
            <Link href="/login" className="font-label-caps text-label-caps hover:text-primary-container transition-colors uppercase tracking-widest">
              Log in
            </Link>
            <Link
              href="/register"
              className="font-label-caps text-label-caps rounded-sm bg-primary px-4 py-2 text-on-primary hover:bg-primary-container transition-colors uppercase tracking-widest"
            >
              Sign up
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
