"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, Gift, ArrowRight, MessageCircle } from "lucide-react";
import { isXmasThemeEnabled, WHATSAPP_CHANNEL_URL } from "@/lib/holidayTheme";

/**
 * Guirnalda festiva sutil para la cabecera global (reversible vía NEXT_PUBLIC_HOLIDAY_THEME).
 * No bloquea lectura ni interacción.
 */
export function HolidayTopGarland() {
  if (!isXmasThemeEnabled()) return null;

  return (
    <div
      aria-label="Edición Especial Navidad Nexativa News"
      className="relative overflow-hidden border-b border-amber-400/25 bg-gradient-to-r from-[#2a0a0f] via-[#132a1e] to-[#2a0a0f] text-amber-100"
    >
      <div className="holiday-lights-bar pointer-events-none absolute inset-x-0 top-0 h-[2px]" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs sm:px-6">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3 w-3" />
            Navidad 2026
          </span>
          <span className="text-[11px] text-amber-100/90 sm:text-xs">
            ¡Felices Fiestas en Ituzaingó y la región! Creá tu placa navideña gratis para Estados de WhatsApp.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/especiales/motivos-navidad"
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-0.5 text-[11px] font-extrabold text-slate-950 shadow-sm transition hover:brightness-110"
          >
            <Gift className="h-3 w-3" />
            Crear Motivo 9:16
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * Tarjeta destacada en la portada principal para abrir el Creador de Motivos Navideños y el Canal de WhatsApp.
 */
export function HolidayHomeSpotlight() {
  if (!isXmasThemeEnabled()) return null;

  return (
    <section
      aria-label="Especial Navidad Nexativa News"
      className="relative mx-auto my-4 max-w-7xl overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#2d0c12]/90 via-[#0f1f19]/95 to-[#1d1508]/95 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.45)] sm:p-6"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-10 left-10 h-32 w-32 rounded-full bg-rose-500/10 blur-3xl" />

      <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Especial Fiestas · Nexativa News
          </div>
          <h2 className="font-serif text-xl font-bold text-white sm:text-2xl">
            Estudio de Motivos Navideños para Estados de WhatsApp y Comercios
          </h2>
          <p className="max-w-2xl text-sm text-amber-100/80">
            Diseñá en segundos tu placa vertical <strong className="text-amber-300">9:16 (1080×1920)</strong> con plantillas de Ituzaingó, stickers festivos arrastrables, tu saludo o promo comercial, y descargala lista para compartir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            href="/especiales/motivos-navidad"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:scale-[1.02]"
          >
            <Gift className="h-4 w-4" />
            Abrir Creador Navideño
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={WHATSAPP_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-2.5 text-sm font-bold text-emerald-200 transition hover:bg-emerald-900/70"
          >
            <MessageCircle className="h-4 w-4 text-emerald-400" />
            Canal de WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
