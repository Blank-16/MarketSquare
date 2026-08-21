import type { Metadata } from "next";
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
    <html lang="en">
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
          <footer className="mt-14 bg-ink-950 text-white">
            <div className="container-shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5">
              <div className="sm:col-span-2">
                <p className="text-2xl font-black tracking-tight">MarketSquare</p>
                <p className="mt-3 max-w-md text-sm leading-6 text-slate-300">
                  A global marketplace built around clear prices, protected payments, and dependable delivery.
                </p>
              </div>
              {[
                {
                  heading: "Shop",
                  links: [
                    ["Browse products", "/"],
                    ["Wishlist", "/wishlist"],
                    ["Shopping cart", "/cart"],
                  ],
                },
                {
                  heading: "Support",
                  links: [
                    ["Order tracking", "/orders"],
                    ["Returns", "/orders"],
                    ["Your account", "/orders"],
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
                  <ul className="mt-4 space-y-3 text-sm text-slate-300">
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
            <div className="border-t border-white/10 py-5 text-center text-xs text-slate-400">
              © {new Date().getFullYear()} MarketSquare. Stripe test-mode payments are used in this demo.
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
