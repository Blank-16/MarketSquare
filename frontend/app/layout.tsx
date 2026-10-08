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
            className="fixed top-2 left-2 z-[100] -translate-y-20 rounded-md bg-primary px-4 py-2 text-base text-on-primary transition-transform focus:translate-y-0"
          >
            Skip to content
          </a>
          <Navbar />
          <div id="main-content" className="min-h-[65vh]">
            {children}
          </div>
          <footer className="mt-24 border-t border-line bg-canvas-2">
            <div className="container-shell grid gap-12 py-14 md:grid-cols-[1.2fr_2fr]">
              <div>
                <p className="display-title text-3xl font-normal">MarketSquare</p>
                <p className="serif mt-3 max-w-sm text-lg leading-snug text-ink-700">
                  A market for thoughtfully made everyday things, sold by the people who make them.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
                {footerColumns.map(({ heading, links }) => (
                  <div key={heading}>
                    <p className="text-base font-medium">{heading}</p>
                    <ul className="mt-4 space-y-2.5 text-base text-ink-700">
                      {links.map(([label, href]) => (
                        <li key={label}>
                          <Link
                            href={href}
                            className="hover:text-brand-700 hover:underline hover:underline-offset-4"
                          >
                            {label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
            <div className="container-shell border-t border-line py-5 text-sm text-ink-500">
              © {new Date().getFullYear()} MarketSquare. Payments run on Stripe test mode in this demo.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
