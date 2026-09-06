import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "MarketSquare — More choice. Better value.",
    template: "%s | MarketSquare",
  },
  description:
    "Shop everyday essentials, electronics, home, fashion, and more from trusted marketplace sellers.",
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <Providers>
          <a
            href="#main-content"
            className="fixed top-2 left-2 z-[100] -translate-y-20 bg-ink-950 px-4 py-2 text-sm font-semibold text-white transition-transform focus:translate-y-0"
          >
            Skip to content
          </a>
          <Navbar />
          <div id="main-content" className="min-h-[65vh]">
            {children}
          </div>
          <footer className="mt-16 overflow-hidden bg-ink-950 text-white">
            <div className="container-shell border-b border-white/10 py-12 sm:py-16">
              <p className="text-xs font-bold tracking-[0.2em] text-accent-400 uppercase">
                Make room for something good
              </p>
              <div className="mt-4 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
                <p className="display-title max-w-3xl text-4xl leading-[1.05] sm:text-5xl">
                  The useful, the beautiful, and the hard to find—all in one square.
                </p>
                <div className="lg:justify-self-end">
                  <p className="max-w-md text-sm leading-6 text-stone-300">
                    Independent storefronts, clear choices, protected payments, and one dependable checkout.
                  </p>
                  <Link
                    href="/#catalog"
                    className="mt-5 inline-flex rounded-full bg-accent-400 px-5 py-2.5 text-sm font-black text-ink-950 hover:bg-accent-500"
                  >
                    Explore the market
                  </Link>
                </div>
              </div>
            </div>
            <div className="container-shell grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-5">
              <div className="sm:col-span-2">
                <p className="display-title text-3xl">MarketSquare</p>
                <p className="mt-3 max-w-sm text-sm leading-6 text-stone-400">
                  A modern multi-seller marketplace for thoughtfully made everyday goods.
                </p>
              </div>
              {[
                {
                  heading: "Shop",
                  links: [
                    ["Browse products", "/"],
                    ["Storefronts", "/stores"],
                    ["Wishlist", "/wishlist"],
                    ["Shopping cart", "/cart"],
                  ],
                },
                {
                  heading: "Support",
                  links: [
                    ["Order tracking", "/orders"],
                    ["Shipping & returns", "/help#shipping-returns"],
                    ["Payments & protection", "/help#payments"],
                    ["Help center", "/help"],
                    ["Your account", "/account"],
                  ],
                },
                {
                  heading: "Sell",
                  links: [
                    ["Seller center", "/seller/dashboard"],
                    ["Become a seller", "/register"],
                    ["Sign in", "/login"],
                  ],
                },
              ].map(({ heading, links }) => (
                <div key={heading}>
                  <p className="text-sm font-bold">{heading}</p>
                  <ul className="mt-4 space-y-3 text-sm text-stone-400">
                    {links.map(([label, href]) => (
                      <li key={label}>
                        <a href={href} className="hover:text-white">
                          {label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 py-5 text-center text-xs text-stone-400">
              © {new Date().getFullYear()} MarketSquare. Stripe test-mode payments power this demo.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
