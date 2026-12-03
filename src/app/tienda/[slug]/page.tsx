import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  AtSign,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Store as StoreIcon,
  UserCheck,
} from "lucide-react";
import { getMarketStoreBySlug } from "@/lib/market/db";
import {
  buildStoreUrl,
  getStoreOriginInfo,
  normalizeWhatsAppDigits,
} from "@/lib/market/types";
import StoreQrCard from "@/components/Market/StoreQrCard";
import StoreCatalogGrid from "@/components/Market/StoreCatalogGrid";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface StorePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: StorePageProps): Promise<Metadata> {
  const { slug } = await params;
  const store = await getMarketStoreBySlug(slug);

  if (!store) {
    return {
      title: "Tienda no encontrada | Nora Market Ituzaingó",
    };
  }

  const canonicalUrl = buildStoreUrl(store.slug);
  const ogImage = store.banner_url || store.logo_url || "/banner-nexativa.jpg";
  const description =
    store.description ||
    `Catálogo oficial de ${store.name} en ${store.city}. Vidriera comercial verificada de Nora Market Ituzaingó en Nexativa News.`;

  return {
    title: `${store.name} | Tienda Oficial Nora Market`,
    description,
    alternates: {
      canonical: `/tienda/${store.slug}`,
    },
    openGraph: {
      title: `${store.name} — Nora Market Ituzaingó`,
      description,
      url: canonicalUrl,
      siteName: "Nexativa News",
      locale: "es_AR",
      type: "website",
      images: ogImage ? [{ url: ogImage }] : [],
    },
    twitter: {
      card: "summary_large_image",
      title: `${store.name} — Nora Market Ituzaingó`,
      description,
      images: ogImage ? [ogImage] : [],
    },
  };
}

export default async function TiendaSlugPage({ params }: StorePageProps) {
  const { slug } = await params;
  const store = await getMarketStoreBySlug(slug);

  if (!store) {
    notFound();
  }

  const storeUrl = store.store_url || buildStoreUrl(store.slug);
  const waDigits = normalizeWhatsAppDigits(store.whatsapp || store.phone);
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
        `¡Hola ${store.name}! Vi tu tienda oficial en Nexativa News (${storeUrl}) y quiero hacer una consulta.`
      )}`
    : null;

  const instagramHref = store.instagram
    ? store.instagram.startsWith("http")
      ? store.instagram
      : `https://instagram.com/${store.instagram.replace(/^@/, "")}`
    : null;

  const listings = store.listings || [];
  const originInfo = getStoreOriginInfo(store.source_origin);
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="min-h-screen bg-[#0a0e14] text-slate-100 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 space-y-10">
        {/* Top Editorial Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <Link
            href="/market"
            className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-[#e5b242] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Directorio Nora Market</span>
          </Link>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold uppercase tracking-widest text-[#e5b242]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Vidriera Verificada • Nexativa News</span>
          </div>
        </div>

        {/* Store Editorial Masthead + QR Sidebar */}
        <section className="rounded-3xl border border-white/10 bg-[#0f141b] overflow-hidden shadow-2xl">
          {store.banner_url && (
            <div className="relative h-44 sm:h-64 w-full overflow-hidden border-b border-white/10">
              <img
                src={store.banner_url}
                alt={`Portada de ${store.name}`}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0f141b] via-[#0f141b]/40 to-transparent" />
            </div>
          )}

          <div className="p-6 sm:p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Store Info (8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                {store.logo_url ? (
                  <img
                    src={store.logo_url}
                    alt={store.name}
                    className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-[#e5b242]/50 bg-[#080c12] shadow-xl shrink-0"
                  />
                ) : (
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-gradient-to-br from-[#1b2434] to-[#0a0e14] border-2 border-[#e5b242]/40 flex items-center justify-center text-3xl font-serif font-black text-[#e5b242] shadow-xl shrink-0">
                    {initials || <StoreIcon className="w-10 h-10" />}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold flex items-center gap-1 ${
                        originInfo.isPortal
                          ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                          : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {originInfo.label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                      {store.is_polirubro ? "Polirubro" : store.category}
                    </span>
                    {store.is_polirubro &&
                      store.categories
                        .filter((c) => c.toLowerCase() !== "polirubro")
                        .slice(0, 4)
                        .map((subCat) => (
                          <span
                            key={subCat}
                            className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-semibold text-slate-300"
                          >
                            {subCat}
                          </span>
                        ))}
                  </div>

                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-bold text-white tracking-tight leading-tight">
                    {store.name}
                  </h1>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#e5b242]" />
                      {[store.address, store.neighborhood, store.city].filter(Boolean).join(" • ")}
                    </span>
                    {store.owner_name && store.owner_name !== store.name && (
                      <span className="inline-flex items-center gap-1.5 text-slate-400">
                        <UserCheck className="w-4 h-4 text-cyan-400" />
                        Vendedor: <strong className="text-slate-200">{store.owner_name}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {store.description && (
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl border-l-2 border-[#e5b242]/60 pl-4">
                  {store.description}
                </p>
              )}

              {/* Metrics + Direct Contact CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm uppercase tracking-wider shadow-lg shadow-emerald-500/20 transition active:scale-95"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span>Contactar por WhatsApp</span>
                  </a>
                )}

                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-pink-300 font-bold text-xs uppercase tracking-wider transition"
                  >
                    <AtSign className="w-4 h-4" />
                    <span>Instagram</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                  </a>
                )}

                <div className="px-4 py-2.5 rounded-2xl bg-[#080c12] border border-white/10 text-xs text-slate-300 flex items-center gap-2">
                  <span className="text-[#e5b242] font-mono font-black text-base">
                    {listings.length || store.approved_count}
                  </span>
                  <span>productos aprobados</span>
                </div>
              </div>
            </div>

            {/* Real Scannable QR Card (4 cols) */}
            <div className="lg:col-span-4">
              <StoreQrCard
                storeUrl={storeUrl}
                storeName={store.name}
                slug={store.slug}
                initialQrDataUrl={store.qr_data_url}
              />
            </div>
          </div>
        </section>

        {/* Catalog Section */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#e5b242]">
                Catálogo Nora Market Ituzaingó
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-0.5">
                Productos y Publicaciones Aprobadas
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {listings.length} {listings.length === 1 ? "artículo" : "artículos"} en vidriera
            </span>
          </div>

          <StoreCatalogGrid
            listings={listings}
            storeName={store.name}
            storeSlug={store.slug}
            storeWhatsapp={store.whatsapp || store.phone}
          />
        </section>
      </div>
    </div>
  );
}
