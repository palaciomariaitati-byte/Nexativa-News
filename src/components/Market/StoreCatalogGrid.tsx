"use client";

import React, { useMemo, useState } from "react";
import {
  MapPin,
  MessageCircle,
  Package,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  MarketListing,
  formatCurrencyPrice,
  normalizeWhatsAppDigits,
} from "@/lib/market/types";

interface StoreCatalogGridProps {
  listings: MarketListing[];
  storeName: string;
  storeSlug: string;
  storeWhatsapp: string | null;
}

export default function StoreCatalogGrid({
  listings,
  storeName,
  storeSlug,
  storeWhatsapp,
}: StoreCatalogGridProps) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Todas");

  const categories = useMemo(() => {
    const set = new Set<string>();
    listings.forEach((item) => {
      if (item.category && item.category.trim()) {
        set.add(item.category.trim());
      }
    });
    return ["Todas", ...Array.from(set)];
  }, [listings]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listings.filter((item) => {
      const matchesCat =
        selectedCategory === "Todas" ||
        item.category.toLowerCase() === selectedCategory.toLowerCase();
      const matchesQuery =
        !q ||
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [listings, query, selectedCategory]);

  if (listings.length === 0) {
    const fallbackWa = normalizeWhatsAppDigits(storeWhatsapp);
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0f141b] p-10 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-[#e5b242]">
          <Package className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-serif font-bold text-white">
          Catálogo en actualización
        </h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Esta tienda está habilitada en Nora Market Ituzaingó. Consultá
          disponibilidad de productos directamente por WhatsApp.
        </p>
        {fallbackWa && (
          <a
            href={`https://wa.me/${fallbackWa}?text=${encodeURIComponent(
              `¡Hola ${storeName}! Vi tu tienda en Nexativa News (/tienda/${storeSlug}) y quiero consultar por tus productos.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Consultar por WhatsApp</span>
          </a>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Barra de búsqueda y filtro del catálogo */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#0f141b] border border-white/10 rounded-2xl p-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar productos en esta tienda..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#080c12] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#e5b242]"
          />
        </div>

        {categories.length > 2 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-[#e5b242] text-slate-950"
                    : "bg-white/5 text-slate-300 hover:bg-white/10 border border-white/10"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grilla de productos */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => {
            const waDigits = normalizeWhatsAppDigits(item.whatsapp || storeWhatsapp);
            const waMessage = encodeURIComponent(
              `¡Hola ${storeName}! Te consulto por "${item.title}" (${formatCurrencyPrice(
                item.price,
                item.currency
              )}) publicado en tu tienda de Nexativa News: https://www.nexativanews.com.ar/tienda/${storeSlug}`
            );
            const waHref = waDigits ? `https://wa.me/${waDigits}?text=${waMessage}` : null;

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-white/10 bg-[#0f141b] overflow-hidden flex flex-col hover:border-amber-500/40 hover:-translate-y-1 transition-all duration-300 shadow-lg group"
              >
                <div className="relative h-56 w-full bg-[#080c12] overflow-hidden border-b border-white/5">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-2">
                      <Package className="w-10 h-10 opacity-50" />
                      <span className="text-xs font-mono uppercase">Sin fotografía</span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                      <Tag className="w-3 h-3" />
                      {item.category}
                    </span>
                    {item.is_featured && (
                      <span className="px-2.5 py-1 rounded-full bg-[#e5b242] text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow">
                        <Sparkles className="w-3 h-3" />
                        Destacado
                      </span>
                    )}
                  </div>

                  {item.condition && (
                    <span className="absolute bottom-3 right-3 px-2.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md border border-white/10 text-[10px] font-semibold text-slate-200 uppercase">
                      {item.condition}
                    </span>
                  )}
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="font-serif font-bold text-lg text-white leading-snug line-clamp-2">
                      {item.title}
                    </h3>
                  </div>

                  {item.description && (
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-3 mb-4">
                      {item.description}
                    </p>
                  )}

                  <div className="mt-auto pt-4 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-2xl font-black font-mono text-[#e5b242]">
                        {formatCurrencyPrice(item.price, item.currency)}
                      </span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-cyan-400" />
                        {item.location.split(",")[0]}
                      </span>
                    </div>

                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-md shadow-emerald-500/15"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>Consultar por WhatsApp</span>
                      </a>
                    ) : (
                      <div className="w-full py-2.5 px-4 rounded-xl bg-white/5 text-slate-400 font-semibold text-xs text-center border border-white/10">
                        Producto aprobado en tienda
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/10 bg-[#0f141b] p-8 text-center text-sm text-slate-400">
          No se encontraron productos que coincidan con &ldquo;{query}&rdquo;.
        </div>
      )}
    </div>
  );
}
