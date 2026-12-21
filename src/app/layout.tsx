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
    default: "Nexativa News | Noticias de Ituzaingó, Corrientes, Argentina y el Mundo",
    template: "%s | Nexativa News",
  },
  description:
    "Diario digital con las últimas noticias de Ituzaingó y la región (Corrientes, Misiones, NEA), actualidad nacional de Argentina e información internacional. Seguinos también en nuestro canal de WhatsApp.",
  keywords: [
    "Nexativa News",
    "noticias de Ituzaingó",
    "noticias de Corrientes",
    "Ituzaingó Corrientes",
    "diario digital Ituzaingó",
    "noticias NEA",
    "Nordeste Argentino",
    "Misiones",
    "actualidad Argentina",
    "noticias internacionales",
    "canal de WhatsApp Nexativa News",
  ],
  authors: [{ name: "Redacción Nexativa News", url: tenantConfig.domain }],
  publisher: tenantConfig.siteName,
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: tenantConfig.domain,
    siteName: tenantConfig.siteName,
    title: "Nexativa News | Noticias de Ituzaingó, Corrientes, Argentina y el Mundo",
    description:
      "Diario digital con las últimas noticias de Ituzaingó y la región (Corrientes, Misiones, NEA), actualidad nacional de Argentina e información internacional. Seguinos también en nuestro canal de WhatsApp.",
    images: [
      {
        url: "/og-nexativa-default.jpg",
        width: 1200,
        height: 630,
        alt: "Nexativa News — Noticias de Ituzaingó, Corrientes, Argentina y el Mundo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nexativa News | Noticias de Ituzaingó, Corrientes, Argentina y el Mundo",
    description:
      "Diario digital con las últimas noticias de Ituzaingó y la región (Corrientes, Misiones, NEA), actualidad nacional de Argentina e información internacional.",
    images: ["/og-nexativa-default.jpg"],
  },
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/main-icon.png",
    apple: "/icons/main-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: tenantConfig.siteName,
  },
};

import ModernLayoutWrapper from "@/components/ModernLayoutWrapper";
import SemanticJsonLd from "@/components/SemanticJsonLd";
import { HolidayTopGarland } from "@/components/Holiday/HolidayFestiveBanner";
import { isXmasThemeEnabled } from "@/lib/holidayTheme";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const xmasEnabled = isXmasThemeEnabled();
  return (
    <html
      lang="es-AR"
      className={`${outfit.variable} ${inter.variable} h-full antialiased dark`}
    >
      <body className={`min-h-full flex flex-col font-sans text-gray-200 text-lg ${xmasEnabled ? "holiday-xmas" : ""}`}>
        <SemanticJsonLd />
        <Providers>
          <GlobalRealtimeListener />
          <PwaInstallPrompt />
          <ModernLayoutWrapper>
            <HolidayTopGarland />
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
