import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Playfair_Display, Poppins } from "next/font/google";

import { RevealOnScroll } from "@/components/public/reveal-on-scroll";
import { publicEnv } from "@/lib/public-env";

import "./globals.css";

// Normal style only (the default; no `style` option): no Playfair text on the
// site is italic (italic notes use the body face), and the unused italic file
// was preloaded on every page.
const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-poppins",
  display: "swap",
});

const description =
  "B2B lead generation and cold email outreach, done for you by Outbound BD.";

// No `alternates.canonical` here on purpose: Next shallow-merges metadata, so
// a canonical set in the root layout is inherited by every page that doesn't
// override it, which pointed every page's canonical at the homepage. Each
// indexable page sets its own self-referencing canonical instead.
export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "Outbound BD",
    template: "%s | Outbound BD",
  },
  description,
  openGraph: {
    type: "website",
    siteName: "Outbound BD",
    title: "Outbound BD — Cold Email Outreach & B2B Lead Generation",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Outbound BD — Cold Email Outreach & B2B Lead Generation",
    description,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  verification: {
    other: {
      "facebook-domain-verification": "bp4mjgz2iu1n5nef2qgnnwxnmm60uk",
      "impact-site-verification": "5cd68d63-1348-41d2-affb-987f22a4657e",
    },
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${poppins.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-canvas text-ink">
        {children}
        <RevealOnScroll />
      </body>
    </html>
  );
}
