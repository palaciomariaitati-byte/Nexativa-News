import React from "react";
import type { Metadata } from "next";
import { Sparkles, Store as StoreIcon } from "lucide-react";
import { getMarketDirectoryData } from "@/lib/market/db";
import MarketDirectoryClient from "@/components/Market/MarketDirectoryClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Nora Market Ituzaingó — Tiendas Oficiales y Avisos Destacados",
  description:
    "Directorio comercial oficial de Nora Market Ituzaingó en Nexativa News. Descubrí tiendas verificadas, catálogos locales y trato directo por WhatsApp.",
  alternates: {
    canonical: "/market",
  },
  openGraph: {
    title: "Nora Market Ituzaingó | Nexativa News",
    description:
      "Tiendas activas, catálogos con QR y avisos destacados de comercios y vendedores de Ituzaingó, Corrientes.",
    url: "https://www.nexativanews.com.ar/market",
    siteName: "Nexativa News",
    locale: "es_AR",
    type: "website",
  },
};

export default async function MarketDirectoryPage() {
  const { stores, featuredListings } = await getMarketDirectoryData();

  return (
    <div className="min-h-screen bg-[#0a0e14] text-slate-100 pb-24">
      {/* Hero Editorial Masthead */}
      <section className="border-b border-white/10 bg-gradient-to-b from-[#111826] via-[#0d121c] to-[#0a0e14] pt-10 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold uppercase tracking-widest text-[#e5b242]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Vidriera Comercial Oficial • Ituzaingó, Corrientes</span>
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <h1 className="text-3xl sm:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
                Nora Market <span className="text-[#e5b242] italic">Ituzaingó</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Directorio general de tiendas verificadas, emprendedores y avisos
                destacados de la región. Explorá cada vidriera, escaneá su QR y
                contactá directo por WhatsApp sin intermediarios.
              </p>
            </div>

            <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#0f141b] border border-white/10 text-xs text-slate-300 shrink-0">
              <StoreIcon className="w-4 h-4 text-[#e5b242]" />
              <span>
                <strong className="text-white font-mono">{stores.length}</strong>{" "}
                tiendas activas
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-xs text-slate-300 leading-relaxed">
          <strong className="text-amber-300">Aviso Legal (Ley 24.240 · DNU 274/2019 · Ley 25.326):</strong>{" "}
          Nexativa News / Nora Market actúa exclusivamente como plataforma tecnológica de intermediación y difusión local. Cada vendedor, comercio o prestador decide sus precios en moneda legal y es exclusivo responsable por stock, calidad, garantías y entrega. Contacto ARCO y bajas:{" "}
          <a href="mailto:nexoraone@nexativanews.com.ar" className="text-amber-300 underline">
            nexoraone@nexativanews.com.ar
          </a>{" "}
          ·{" "}
          <a href="/legal" className="text-sky-300 underline">
            Ver Compendio Legal
          </a>
          .
        </div>
        <MarketDirectoryClient
          stores={stores}
          featuredListings={featuredListings}
        />
      </main>
    </div>
  );
}
