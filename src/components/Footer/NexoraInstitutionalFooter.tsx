"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ExternalLink, Mail, MapPin, MessageCircle, Radio, Store, Tv } from "lucide-react";

const NEXORA_STORE_URL =
  process.env.NEXT_PUBLIC_NEXORA_STORE_URL?.trim() || "https://nexora-store-app.vercel.app/";

interface NexoraInstitutionalFooterProps {
  compact?: boolean;
  glass?: boolean;
}

export default function NexoraInstitutionalFooter({
  compact = false,
  glass = false,
}: NexoraInstitutionalFooterProps) {
  const [logoError, setLogoError] = useState(false);

  return (
    <footer
      className={`border-t border-white/15 text-slate-300 ${
        compact ? "mt-8 pt-6 pb-24 px-4 rounded-2xl" : "mt-16 pt-10 pb-24 px-4 sm:px-6 lg:px-8"
      }`}
      style={
        glass
          ? {
              backgroundColor: "rgba(11, 20, 22, 0.58)",
              backdropFilter: "blur(14px)",
            }
          : {
              backgroundColor: "#080c12",
            }
      }
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div
          className={`grid grid-cols-1 ${
            compact ? "md:grid-cols-2" : "md:grid-cols-3"
          } gap-6 items-start`}
        >
          {/* Marca & Firma Nexora One Engine */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              {!logoError ? (
                <div className="h-11 w-auto max-w-[190px] px-2.5 bg-black rounded-xl border border-sky-400/30 flex items-center justify-center shrink-0">
                  <img
                    src="/LogoNexoraOne.png"
                    alt="Nexora One Engine"
                    onError={() => setLogoError(true)}
                    className="h-8 w-auto max-w-full object-contain"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#e5b242] to-cyan-500 flex items-center justify-center font-serif font-black text-slate-950 text-sm shadow">
                  N1
                </div>
              )}
              <div>
                <p className="font-serif font-black text-sm sm:text-base text-white tracking-wider">
                  NEXATIVA <span className="text-[#e5b242] italic">NEWS</span>
                </p>
                <p className="text-[11px] font-semibold text-amber-300/90">
                  Desarrollado por Nexora One Engine • Ingeniería Digital &amp; Soluciones Inteligentes • Ituzaingó, Corrientes
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#e5b242] shrink-0" />
              <span>Ituzaingó, Corrientes, Argentina</span>
            </p>

            <a
              href={NEXORA_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-400 hover:text-slate-950 border border-cyan-400/40 text-cyan-200 font-bold text-xs transition"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>App Store Nexora One • Explorar Apps y Agentes</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          {/* Contacto Oficial */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-white">
              Contacto Oficial
            </h4>
            <div className="space-y-2 text-xs">
              <a
                href="https://wa.me/5493786611250?text=Hola%20Nexativa%20News%2C%20consulto%20por%20Publicidad%2C%20Tiendas%20y%20Servicios%20Comerciales."
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2 text-emerald-400 hover:text-emerald-300 font-semibold transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Publicidad, Tiendas y Servicios Comerciales: +54 9 3786 61-1250</span>
              </a>

              <a
                href="https://wa.me/5493786414533?text=Hola%20Nexora%20One%20Engine%2C%20me%20contacto%20por%20desarrollo%20y%20soluciones%20tecnol%C3%B3gicas."
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-2 text-sky-400 hover:text-sky-300 font-semibold transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Nexora One Engine (Laboratorio &amp; Desarrollo): +54 9 3786 41-4533</span>
              </a>

              <a
                href="mailto:nexoraone@nexativanews.com.ar"
                className="flex items-center gap-2 text-amber-300 hover:text-amber-200 font-semibold transition"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>nexoraone@nexativanews.com.ar</span>
              </a>
            </div>
          </div>

          {/* Señales En Vivo & Accesos (en vista completa) */}
          {!compact && (
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-white">
                Cadena 4 • Productora 4 & Portal
              </h4>
              <div className="flex flex-wrap gap-2 text-xs">
                <Link
                  href="/#streaming-vivo"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-[#e5b242] hover:text-slate-950 border border-white/10 font-bold transition"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Radio FM Cadena 4</span>
                </Link>
                <Link
                  href="/#streaming-vivo"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-cyan-400 hover:text-slate-950 border border-white/10 font-bold transition"
                >
                  <Tv className="w-3.5 h-3.5" />
                  <span>Productora 4 TV</span>
                </Link>
                <Link
                  href="/market"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 font-semibold transition"
                >
                  <span>Nora Market</span>
                </Link>
                <Link
                  href="/guia"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 font-semibold transition"
                >
                  <span>Guía Comercial</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Copyright Legal */}
        <div className="pt-4 border-t border-white/10 space-y-2 text-[11px] text-slate-400">
          <p className="text-[10px] text-slate-400/90 leading-relaxed text-center sm:text-left">
            Plataforma tecnológica de difusión e intermediación (Ley 24.240 / DNU 274/2019): cada comercio, prestador y anunciante responde por precios, stock y calidad. Citas informativas con atribución de fuente (Ley 11.723 Art. 28). Derechos ARCO y baja (Ley 25.326): nexoraone@nexativanews.com.ar.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="text-center sm:text-left">
              Copyright © 2026 Nexativa News • Todos los derechos reservados • Una solución de{" "}
              <strong className="text-amber-300">Nexora One Engine</strong> (Ituzaingó, Corrientes, Argentina).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
              <Link href="/legal" className="font-semibold text-amber-300 hover:text-amber-200 hover:underline">
                Marco Legal (Ley 11.723 · 25.326 · 24.240)
              </Link>
              <Link href="/legal-and-ip/terminos" className="hover:text-white hover:underline">
                Términos
              </Link>
              <Link href="/legal-and-ip/politica-privacidad" className="hover:text-white hover:underline">
                Privacidad
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
