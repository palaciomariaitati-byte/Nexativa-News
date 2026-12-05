"use client";

import React, { useEffect, useState } from "react";
import { CloudRain, CloudSun, DollarSign, Sparkles } from "lucide-react";
import type { DailyBriefPayload } from "@/lib/dailyBrief";

interface DailyBriefStripProps {
  variant?: "glass" | "solid";
}

function fmtArsCompact(val?: number | null) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return "s/d";
  return `$${Math.round(Number(val)).toLocaleString("es-AR")}`;
}

export default function DailyBriefStrip({ variant = "glass" }: DailyBriefStripProps) {
  const [data, setData] = useState<DailyBriefPayload | null>(null);
  const [selectedSignKey, setSelectedSignKey] = useState<string>("aries");

  useEffect(() => {
    let active = true;
    fetch("/api/daily-brief")
      .then((r) => (r.ok ? r.json() : null))
      .then((json: DailyBriefPayload | null) => {
        if (active && json?.ok) {
          setData(json);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (!data) {
    return null;
  }

  const activeSign =
    data.horoscope.find((s) => s.key === selectedSignKey) || data.horoscope[0];

  const shellClass =
    variant === "glass"
      ? "rounded-2xl border border-white/20 px-4 py-3 text-white shadow-xl"
      : "max-w-7xl mx-auto my-3 rounded-2xl border border-slate-700/70 bg-[#0b1416] px-4 py-3 text-white shadow-lg";

  const shellStyle =
    variant === "glass"
      ? {
          backgroundColor: "rgba(11, 20, 22, 0.56)",
          backdropFilter: "blur(14px)",
        }
      : undefined;

  return (
    <section
      aria-label="Servicio Diario Ituzaingó: Clima, Dólar y Horóscopo"
      className={shellClass}
      style={shellStyle}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        {/* Clima Real Ituzaingó */}
        <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/35 flex items-center justify-center shrink-0">
            <CloudSun className="w-5 h-5 text-sky-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-sky-300">
              <span>Clima Ituzaingó</span>
              {data.weather.rainProb !== null && (
                <span className="inline-flex items-center gap-1 text-cyan-200/90 font-semibold">
                  <CloudRain className="w-3 h-3" />
                  {data.weather.rainProb}%
                </span>
              )}
            </div>
            <div className="text-xs sm:text-sm font-bold text-white truncate">
              {data.weather.tempC !== null ? `${data.weather.tempC}°C · ` : ""}
              {data.weather.condition}
              {data.weather.minC !== null && data.weather.maxC !== null && (
                <span className="ml-1.5 text-[11px] font-medium text-slate-300">
                  ({data.weather.minC}° / {data.weather.maxC}°)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Cotizaciones Dólar */}
        <div className="lg:col-span-4 flex items-center gap-3 min-w-0 border-t lg:border-t-0 lg:border-l border-white/10 pt-2.5 lg:pt-0 lg:pl-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5 text-emerald-300" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
              Cotizaciones • {data.displayDate}
            </div>
            <div className="text-xs font-bold text-white flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span>
                Blue: <strong className="text-emerald-300">{fmtArsCompact(data.dolares.blue?.venta)}</strong>
              </span>
              <span>
                Oficial: <strong className="text-sky-200">{fmtArsCompact(data.dolares.oficial?.venta)}</strong>
              </span>
              <span>
                MEP: <strong className="text-amber-300">{fmtArsCompact(data.dolares.mep?.venta)}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Horóscopo Diario con selector rápido */}
        <div className="lg:col-span-4 flex items-start gap-2.5 min-w-0 border-t lg:border-t-0 lg:border-l border-white/10 pt-2.5 lg:pt-0 lg:pl-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4 text-[#e5b242]" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#e5b242]">
                Horóscopo Diario
              </span>
              <select
                aria-label="Elegir signo del zodíaco"
                value={activeSign?.key || "aries"}
                onChange={(e) => setSelectedSignKey(e.target.value)}
                className="rounded-lg border border-amber-400/40 bg-[#0b1416] px-2 py-0.5 text-[11px] font-bold text-amber-200 focus:outline-none cursor-pointer"
              >
                {data.horoscope.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.icon} {s.name}
                  </option>
                ))}
              </select>
            </div>
            {activeSign && (
              <p className="text-[11px] leading-snug text-slate-200 line-clamp-2">
                <strong className="text-white">
                  {activeSign.icon} {activeSign.name}:
                </strong>{" "}
                {activeSign.advice}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
