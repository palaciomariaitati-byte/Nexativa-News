"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Radio, Tv } from "lucide-react";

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
        compact ? "mt-8 pt-6 pb-6 px-4 rounded-2xl" : "mt-16 pt-10 pb-24 sm:pb-12 px-4 sm:px-6 lg:px-8"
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
                <img
                  src="/LogoNexoraOne.png"
                  alt="Nexora One Engine"
                  onError={() => setLogoError(true)}
                  className="h-10 w-auto max-w-[140px] object-contain rounded-lg"
                />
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
                  Desarrollado por Nexora One Engine • Arquitectura Soberana SOUL DB
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#e5b242] shrink-0" />
              <span>Ituzaingó, Corrientes, Argentina</span>
            </p>
          </div>

          {/* Contacto Oficial */}
          <div className="space-y-2.5">
            <h4 className="text-[11px] font-bold uppercase tracking-widest text-white">
              Contacto Oficial
            </h4>
            <div className="space-y-2 text-xs">
              <a
                href="https://wa.me/5492994620854?text=Hola%20Nexativa%20News%20%2F%20Nora%2C%20me%20contacto%20desde%20el%20portal."
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-emerald-400 hover:text-emerald-300 font-semibold transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp Redacción & Nora (+54 9 299 462-0854)</span>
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
        <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <p className="text-center sm:text-left">
            Copyright © 2026 Nexativa News • Todos los derechos reservados • Una solución de{" "}
            <strong className="text-amber-300">Nexora One Engine</strong> (Ituzaingó, Corrientes, Argentina).
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <Link href="/legal-and-ip/terminos" className="hover:text-white hover:underline">
              Términos
            </Link>
            <Link href="/legal-and-ip/politica-privacidad" className="hover:text-white hover:underline">
              Privacidad
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
