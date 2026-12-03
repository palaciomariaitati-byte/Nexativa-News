"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Store as StoreIcon,
  Tag,
} from "lucide-react";
import {
  MarketListing,
  MarketStore,
  formatCurrencyPrice,
  getStoreOriginInfo,
  normalizeWhatsAppDigits,
} from "@/lib/market/types";

interface MarketDirectoryClientProps {
  stores: MarketStore[];
  featuredListings: MarketListing[];
}

export default function MarketDirectoryClient({
  stores,
  featuredListings,
}: MarketDirectoryClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");
  const [originFilter, setOriginFilter] = useState<"all" | "portal_nexativa" | "nora_market_wa">("all");

  const storeBySlug = useMemo(() => {
    const map = new Map<string, MarketStore>();
    stores.forEach((s) => map.set(s.slug, s));
    return map;
  }, [stores]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    stores.forEach((s) => {
      if (s.category?.trim()) set.add(s.category.trim());
      (s.categories || []).forEach((c) => {
        if (c?.trim()) set.add(c.trim());
      });
    });
    featuredListings.forEach((l) => {
      if (l.category?.trim()) set.add(l.category.trim());
    });
    return ["Todas", ...Array.from(set)];
  }, [stores, featuredListings]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stores.filter((s) => {
      const originMatch = originFilter === "all" || s.source_origin === originFilter;
      const catMatch =
        selectedCategory === "Todas" ||
        s.category.toLowerCase() === selectedCategory.toLowerCase() ||
        (s.categories || []).some((c) => c.toLowerCase() === selectedCategory.toLowerCase());
      const queryMatch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        (s.neighborhood || "").toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        (s.categories || []).some((c) => c.toLowerCase().includes(q));
      return originMatch && catMatch && queryMatch;
    });
  }, [stores, searchQuery, selectedCategory, originFilter]);

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return featuredListings.filter((item) => {
      const parent = storeBySlug.get(item.store_slug);
      const originMatch =
        originFilter === "all" || (parent && parent.source_origin === originFilter);
      const catMatch =
        selectedCategory === "Todas" ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      const storeName = parent?.name || "";
      const queryMatch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        storeName.toLowerCase().includes(q);
      return originMatch && catMatch && queryMatch;
    });
  }, [featuredListings, searchQuery, selectedCategory, originFilter, storeBySlug]);

  return (
    <div className="space-y-12">
      {/* Buscador, Origen y Filtros */}
      <div className="rounded-2xl border border-white/10 bg-[#0f141b] p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tiendas, barrios, productos o rubros de Ituzaingó..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#080c12] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#e5b242]"
            />
          </div>

          {/* Filtro por origen unificado */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: "all", label: "Todas" },
              { id: "nora_market_wa", label: "Nora Market WA" },
              { id: "portal_nexativa", label: "Verificada en Portal" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOriginFilter(tab.id as any)}
                className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer border ${
                  originFilter === tab.id
                    ? "bg-[#e5b242] text-slate-950 border-[#e5b242]"
                    : "bg-[#080c12] text-slate-300 border-white/10 hover:border-white/25"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400 shrink-0 px-2">
            <span className="inline-flex items-center gap-1.5">
              <StoreIcon className="w-4 h-4 text-[#e5b242]" />
              <strong className="text-white">{filteredStores.length}</strong> tiendas
            </span>
            <span className="text-slate-700">•</span>
            <span className="inline-flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-cyan-400" />
              <strong className="text-white">{filteredListings.length}</strong> avisos
            </span>
          </div>
        </div>

        {categories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 transition cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-[#e5b242] text-slate-950 shadow-sm"
                    : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sección 1: Tiendas Activas Unificadas */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#e5b242]">
              Vidrieras Oficiales Unificadas
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-0.5">
              Tiendas Activas de Ituzaingó
            </h2>
          </div>
          <span className="text-xs text-slate-400">
            Tiendas del Portal Nexativa + Nora Market WA en un solo catálogo con QR
          </span>
        </div>

        {filteredStores.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredStores.map((store) => {
              const previewImg =
                store.banner_url ||
                store.listings?.find((l) => l.image_url)?.image_url ||
                null;
              const waDigits = normalizeWhatsAppDigits(store.whatsapp || store.phone);
              const originInfo = getStoreOriginInfo(store.source_origin);
              const initials = store.name
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || "")
                .join("");

              return (
                <article
                  key={store.id}
                  className="rounded-2xl border border-white/10 bg-[#0f141b] overflow-hidden flex flex-col hover:border-amber-500/40 hover:-translate-y-1 transition-all duration-300 shadow-lg group"
                >
                  {/* Cover preview */}
                  <Link
                    href={`/tienda/${store.slug}`}
                    className="relative h-36 w-full bg-gradient-to-br from-[#161e2c] to-[#090d14] overflow-hidden border-b border-white/5 block"
                  >
                    {previewImg ? (
                      <img
                        src={previewImg}
                        alt={store.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-700">
                        <StoreIcon className="w-10 h-10 opacity-40" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f141b] via-transparent to-transparent" />
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-md border text-[10px] font-bold flex items-center gap-1 ${
                        originInfo.isPortal
                          ? "border-amber-500/40 text-amber-300"
                          : "border-emerald-500/40 text-emerald-300"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {originInfo.label}
                    </span>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                      <QrCode className="w-3 h-3" />
                      QR
                    </span>
                  </Link>

                  {/* Body */}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-3.5 mb-3">
                      {store.logo_url ? (
                        <img
                          src={store.logo_url}
                          alt={store.name}
                          className="w-12 h-12 rounded-xl object-cover border border-amber-500/40 shrink-0 bg-black"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#182130] border border-amber-500/30 flex items-center justify-center font-serif font-black text-base text-[#e5b242] shrink-0">
                          {initials || "NM"}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 truncate">
                            {store.is_polirubro ? "Polirubro" : store.category}
                          </span>
                          {store.is_polirubro && store.categories.length > 1 && (
                            <span className="text-[10px] text-slate-400 truncate">
                              ({store.categories.slice(0, 2).join(" • ")})
                            </span>
                          )}
                        </div>
                        <Link href={`/tienda/${store.slug}`}>
                          <h3 className="font-serif font-bold text-lg text-white group-hover:text-[#e5b242] transition-colors truncate">
                            {store.name}
                          </h3>
                        </Link>
                      </div>
                    </div>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-4">
                      {store.description ||
                        `Catálogo oficial de ${store.name} en ${store.city}.`}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-4 pt-3 border-t border-white/5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#e5b242] shrink-0" />
                        {store.neighborhood ? `${store.neighborhood}, ${store.city}` : store.city}
                      </span>
                      <span className="font-mono font-bold text-slate-200 shrink-0">
                        {store.listings?.length || store.approved_count} ítems
                      </span>
                    </div>

                    <div className="mt-auto flex items-center gap-2">
                      <Link
                        href={`/tienda/${store.slug}`}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition"
                      >
                        <span>Visitar Tienda</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      {waDigits && (
                        <a
                          href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                            `¡Hola ${store.name}! Vi tu tienda en Nora Market Ituzaingó (Nexativa News).`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Contactar por WhatsApp"
                          className="p-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/30 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-white/10 bg-[#0f141b] p-10 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-[#e5b242]">
              <StoreIcon className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-serif font-bold text-white">
              {stores.length === 0
                ? "Próximamente nuevas tiendas de Nora Market"
                : "No hay tiendas que coincidan con tu búsqueda"}
            </h3>
            <p className="text-sm text-slate-400 max-w-lg mx-auto">
              Los vendedores de Ituzaingó que alcanzan 10 publicaciones aprobadas en
              Nora Market (o reciben activación guiada por Nora) desbloquean
              automáticamente su vidriera pública con código QR en Nexativa News.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/clasificados"
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Explorar Clasificados Regionales
              </Link>
              <Link
                href="/guia"
                className="px-5 py-2.5 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider transition"
              >
                Ver Guía Comercial
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Sección 2: Avisos Destacados */}
      {filteredListings.length > 0 && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Selección Comercial Regional
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-0.5">
                Avisos Destacados de Nora Market Ituzaingó
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredListings.slice(0, 24).map((item) => {
              const parentStore = storeBySlug.get(item.store_slug);
              const waDigits = normalizeWhatsAppDigits(
                item.whatsapp || parentStore?.whatsapp || parentStore?.phone
              );

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-white/10 bg-[#0f141b] overflow-hidden flex flex-col hover:border-cyan-500/40 transition group"
                >
                  <Link
                    href={`/tienda/${item.store_slug}`}
                    className="relative h-44 w-full bg-[#080c12] overflow-hidden block border-b border-white/5"
                  >
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600">
                        <Package className="w-8 h-8 opacity-50" />
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 text-amber-300 text-[10px] font-bold uppercase tracking-wider border border-white/10">
                      {item.category}
                    </span>
                  </Link>

                  <div className="p-4 flex-1 flex flex-col">
                    <Link
                      href={`/tienda/${item.store_slug}`}
                      className="text-[11px] font-bold text-cyan-400 hover:underline truncate mb-1"
                    >
                      {parentStore?.name || item.store_slug}
                    </Link>

                    <h3 className="font-bold text-sm text-white line-clamp-2 leading-snug mb-2">
                      {item.title}
                    </h3>

                    <div className="mt-auto pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="text-lg font-black font-mono text-[#e5b242]">
                        {formatCurrencyPrice(item.price, item.currency)}
                      </span>

                      <div className="flex items-center gap-1.5">
                        {waDigits && (
                          <a
                            href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                              `¡Hola! Te consulto por "${item.title}" visto en Nora Market Ituzaingó (Nexativa News).`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border border-emerald-500/30 transition"
                            title="WhatsApp directo"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <Link
                          href={`/tienda/${item.store_slug}`}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-[#e5b242] hover:text-slate-950 text-xs font-bold transition"
                        >
                          Ver tienda
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Banner institucional */}
      <section className="rounded-3xl border border-amber-500/20 bg-gradient-to-r from-[#0f141b] via-[#131b28] to-[#0f141b] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#e5b242]">
            <ShieldCheck className="w-4 h-4" />
            <span>Integración Bidireccional Nora Market ↔ Nexativa News</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-serif font-bold text-white">
            Tu comercio de Ituzaingó con vidriera propia y código QR
          </h3>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Sin requisitos fiscales ni CUIT obligatorio: un mismo WhatsApp puede tener
            una o más vidrieras oficiales en{" "}
            <span className="font-mono text-amber-300">
              nexativanews.com.ar/tienda/tu-comercio
            </span>{" "}
            con QR descargable en PNG y contacto directo.
          </p>
        </div>

        <Link
          href="/clasificados/publicar"
          className="shrink-0 px-6 py-3.5 rounded-2xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg transition"
        >
          Publicar Aviso en Nexativa
        </Link>
      </section>
    </div>
  );
}
