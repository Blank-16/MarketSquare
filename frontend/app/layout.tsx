import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "MarketSquare: More choice. Better value.",
    template: "%s | MarketSquare",
  },
  description:
    "Shop everyday essentials, electronics, home, fashion, and more from trusted marketplace sellers.",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6faf9" },
    { media: "(prefers-color-scheme: dark)", color: "#070a12" },
  ],
};

const footerColumns: ReadonlyArray<{ heading: string; links: ReadonlyArray<readonly [string, string]> }> = [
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
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen">
        <Providers>
          <a
            href="#main-content"
            className="fixed top-2 left-2 z-[100] -translate-y-20 rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary transition-transform focus:translate-y-0"
          >
            Skip to content
          </a>
          <Navbar />
          <div id="main-content" className="min-h-[65vh]">
            {children}
          </div>
          <footer className="board mt-20 text-white">
            <div className="border-b border-white/10">
              <div className="container-shell grid gap-8 py-14 sm:py-16 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
                <p className="display-title max-w-3xl text-4xl sm:text-5xl">
                  The useful, the beautiful, and the hard to find, all in one square.
                </p>
                <div className="lg:justify-self-end">
                  <p className="max-w-md text-sm leading-6 text-slate-300">
                    Independent storefronts, clear choices, protected payments, and one dependable checkout.
                  </p>
                  <Link
                    href="/#catalog"
                    className="mt-5 inline-flex rounded-full bg-accent-400 px-6 py-3 text-sm font-medium text-on-accent hover:bg-accent-500 hover:shadow-glow"
                  >
                    Browse the latest finds
                  </Link>
                </div>
              </div>
            </div>
            <div className="container-shell grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-5">
              <div className="sm:col-span-2">
                <p className="display-title text-2xl">MarketSquare</p>
                <p className="mt-3 max-w-sm text-sm leading-6 text-slate-300">
                  A multi-seller marketplace for thoughtfully made everyday goods.
                </p>
              </div>
              {footerColumns.map(({ heading, links }) => (
                <div key={heading}>
                  <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">{heading}</p>
                  <ul className="mt-4 space-y-3 text-sm text-slate-300">
                    {links.map(([label, href]) => (
                      <li key={label}>
                        <Link href={href} className="hover:text-white">
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className="border-t border-white/10 py-5 text-center text-xs text-slate-400">
              © {new Date().getFullYear()} MarketSquare. Stripe test-mode payments power this demo.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
