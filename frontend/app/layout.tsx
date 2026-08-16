import type { Metadata } from "next";
import { DM_Sans, Libre_Caslon_Text, IBM_Plex_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const libreCaslon = Libre_Caslon_Text({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-display",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-body",
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ARTISAN - Handcrafted with Intent",
  description: "Browse and sell handmade goods from independent sellers.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${libreCaslon.variable} ${dmSans.variable} ${plexMono.variable}`}>
      <body className="antialiased min-h-screen flex flex-col pt-[80px]">
        <Providers>
          <Navbar />
          {children}
          {/* Footer */}
          <footer className="w-full mt-section-gap bg-surface-container-lowest dark:bg-surface-container-low border-t border-outline-variant/20">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter px-margin-mobile md:px-margin-desktop py-12 max-w-container-max mx-auto">
              <div className="flex flex-col gap-4">
                <span className="font-headline-sm text-headline-sm text-tertiary dark:text-tertiary-fixed-dim">ARTISAN</span>
                <p className="font-body-sm text-body-sm text-secondary dark:text-secondary-fixed-dim">
                  © 2024 Artisan Studio. Crafted for Intentional Living.
                </p>
              </div>
              <div className="flex flex-wrap gap-x-8 gap-y-4 md:justify-end items-center">
                <a className="font-label-caps text-label-caps text-on-tertiary-fixed-variant dark:text-tertiary-fixed-dim hover:text-primary underline decoration-primary/30 underline-offset-4 opacity-80 hover:opacity-100 transition-opacity" href="#">About</a>
                <a className="font-label-caps text-label-caps text-on-tertiary-fixed-variant dark:text-tertiary-fixed-dim hover:text-primary underline decoration-primary/30 underline-offset-4 opacity-80 hover:opacity-100 transition-opacity" href="#">Shipping</a>
                <a className="font-label-caps text-label-caps text-on-tertiary-fixed-variant dark:text-tertiary-fixed-dim hover:text-primary underline decoration-primary/30 underline-offset-4 opacity-80 hover:opacity-100 transition-opacity" href="#">Terms</a>
                <a className="font-label-caps text-label-caps text-on-tertiary-fixed-variant dark:text-tertiary-fixed-dim hover:text-primary underline decoration-primary/30 underline-offset-4 opacity-80 hover:opacity-100 transition-opacity" href="#">Instagram</a>
                <a className="font-label-caps text-label-caps text-on-tertiary-fixed-variant dark:text-tertiary-fixed-dim hover:text-primary underline decoration-primary/30 underline-offset-4 opacity-80 hover:opacity-100 transition-opacity" href="#">Pinterest</a>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
