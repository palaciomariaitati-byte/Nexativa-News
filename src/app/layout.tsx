/*
 * Intellectual Property Rule:
 * All code, designs, assets, and algorithms in this project must be original or
 * fully open-source. It is strictly prohibited to use patented designs, commercial
 * trademarks, registered logos, or closed-source algorithms.
 */

import type { Metadata, Viewport } from "next";
import { Outfit, Inter } from "next/font/google";
import "./globals.css";
import { tenantConfig } from "@/lib/tenantConfig";

import Navbar from "@/components/Navbar/Navbar";
import Footer from "@/components/Footer/Footer";
import ExternalNewsCarousel from "@/components/ExternalNewsCarousel";
import FloatingShortcuts from "@/components/FloatingShortcuts";
import MobileBottomNav from "@/components/Navbar/MobileBottomNav";
import GlobalRealtimeListener from "@/components/GlobalRealtimeListener";
import Providers from "@/components/Providers";
import CartButton from "@/components/CartButton";
import NoraAgent from "@/components/NoraAgent";
import PersistentMediaBar from "@/components/PersistentMediaBar";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const viewport: Viewport = {
  themeColor: "#0B0F19",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(tenantConfig.domain),
  title: {
    default: `${tenantConfig.siteName} - ${tenantConfig.tagline}`,
    template: `%s | ${tenantConfig.siteName}`,
  },
  description: `${tenantConfig.tagline} — ${tenantConfig.city}, ${tenantConfig.province}, ${tenantConfig.country}.`,
  keywords: ["noticias", "marketplace", "turismo", "cultura", "regional", tenantConfig.city.toLowerCase(), tenantConfig.siteName.toLowerCase()],
  authors: [{ name: tenantConfig.siteName }],
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: tenantConfig.domain,
    siteName: tenantConfig.siteName,
    title: `${tenantConfig.siteName} - ${tenantConfig.tagline}`,
    description: `${tenantConfig.tagline} — ${tenantConfig.city}, ${tenantConfig.province}.`,
    images: [
      {
        url: "/banner-nexativa.jpg",
        width: 1200,
        height: 630,
        alt: `${tenantConfig.siteName} Banner`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${tenantConfig.siteName} - ${tenantConfig.tagline}`,
    description: `${tenantConfig.tagline} — ${tenantConfig.city}, ${tenantConfig.province}.`,
    images: ["/banner-nexativa.jpg"],
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/main-icon.png",
    apple: "/icons/main-icon.png"
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: tenantConfig.siteName,
  },
};

import ModernLayoutWrapper from "@/components/ModernLayoutWrapper";
import SemanticJsonLd from "@/components/SemanticJsonLd";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${outfit.variable} ${inter.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col font-sans text-gray-200 text-lg">
        <SemanticJsonLd />
        <Providers>
          <GlobalRealtimeListener />
          <PwaInstallPrompt />
          <ModernLayoutWrapper>
            <Navbar />
            <ExternalNewsCarousel />
          </ModernLayoutWrapper>
          <main className="flex-grow pb-16 sm:pb-0">{children}</main>
          <ModernLayoutWrapper>
            <Footer />
            <FloatingShortcuts />
            <MobileBottomNav />
            <CartButton />
          </ModernLayoutWrapper>
          <PersistentMediaBar />
          <NoraAgent />
        </Providers>
      </body>
    </html>
  );
}
