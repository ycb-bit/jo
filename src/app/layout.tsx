import type { Metadata, Viewport } from "next";
import { Archivo, Caveat, Noto_Sans_Ethiopic } from "next/font/google";
import "./globals.css";
import { AnnouncementBar } from "@/components/announcement-bar";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { SmoothScroll } from "@/components/smooth-scroll";
import { Toaster } from "@/components/toaster";
import { AnalyticsTracker } from "@/components/analytics-tracker";
import { SiteIntro } from "@/components/site-intro";
import { AuthProvider } from "@/lib/auth-context";
import { LanguageProvider } from "@/lib/i18n";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo" });
// Handwritten face for the AUREM wordmark.
const hand = Caveat({ subsets: ["latin"], variable: "--font-hand" });
// Amharic needs Ethiopic glyphs — Archivo only carries latin.
const ethiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  weight: ["400", "500", "700"],
  variable: "--font-ethiopic",
});

/**
 * Canonical site origin. Set NEXT_PUBLIC_SITE_URL in the environment
 * (Settings → Environment) to the live domain, e.g. https://aurem.studio
 */
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://jostudio.example").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AUREM — Cloth, made to be worn out",
    template: "%s · AUREM",
  },
  description:
    "AUREM is an independent cloth maker. Small-batch garments cut, sewn and finished by hand. Bank transfer checkout, verified by humans.",
  keywords: [
    "handmade clothing",
    "small batch garments",
    "workwear",
    "overtime",
    "independent clothing maker",
    "Ethiopia",
  ],
  authors: [{ name: "AUREM" }],
  creator: "AUREM",
  openGraph: {
    type: "website",
    siteName: "AUREM",
    title: "AUREM — Cloth, made to be worn out",
    description:
      "Small-batch garments cut, sewn and finished by hand. Bank transfer checkout, verified by humans.",
    url: SITE_URL,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "AUREM — Cloth, made to be worn out",
    description:
      "Small-batch garments cut, sewn and finished by hand. Bank transfer checkout, verified by humans.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  alternates: { canonical: "/" },
  category: "shopping",
};

export const viewport: Viewport = {
  themeColor: "#0d0d0d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${ethiopic.variable} ${hand.variable}`} suppressHydrationWarning>
      <body className="grain min-h-screen antialiased" suppressHydrationWarning>
        <LanguageProvider>
          <AuthProvider>
            <AnalyticsTracker />
            <SiteIntro />
            <SmoothScroll>
              <AnnouncementBar />
              <Nav />
              <main>{children}</main>
              <Footer />
            </SmoothScroll>
            <Toaster />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
