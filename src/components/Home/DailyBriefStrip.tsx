"use client";

import React, { useEffect, useState } from "react";
import {
  CloudRain,
  CloudSun,
  DollarSign,
  Droplets,
  Maximize2,
  MessageCircle,
  Sparkles,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import type { DailyBriefPayload } from "@/lib/dailyBrief";

interface DailyBriefStripProps {
  variant?: "glass" | "solid";
}

const WA_CHANNEL_CTA_URL =
  process.env.NEXT_PUBLIC_WA_CHANNEL_URL?.trim() || "https://www.nexativanews.com.ar/sumate";

function fmtArsCompact(val?: number | null) {
  if (!Number.isFinite(Number(val)) || Number(val) <= 0) return "s/d";
  return `$${Math.round(Number(val)).toLocaleString("es-AR")}`;
}

export default function DailyBriefStrip({ variant = "glass" }: DailyBriefStripProps) {
  const [data, setData] = useState<DailyBriefPayload | null>(null);
  const [selectedSignKey, setSelectedSignKey] = useState<string>("aries");
  const [modalView, setModalView] = useState<"weather" | "horoscope" | null>(null);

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

  useEffect(() => {
    if (!modalView) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalView(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalView]);

  if (!data) {
    return null;
  }

  const activeSign =
    data.horoscope.find((s) => s.key === selectedSignKey) || data.horoscope[0];

  const shellClass =
    variant === "glass"
      ? "rounded-2xl border border-white/20 px-4 py-3.5 text-white shadow-xl space-y-3"
      : "max-w-7xl mx-auto my-3 rounded-2xl border border-slate-700/70 bg-[#0b1416] px-4 py-3.5 text-white shadow-lg space-y-3";

  const shellStyle =
    variant === "glass"
      ? {
          backgroundColor: "rgba(11, 20, 22, 0.62)",
          backdropFilter: "blur(14px)",
        }
      : undefined;

  return (
    <>
      <section
        aria-label="Servicio Diario Ituzaingó: Clima, Dólar y Horóscopo"
        className={shellClass}
        style={shellStyle}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          {/* Bloque Clima Real Ituzaingó (clic para ampliar) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setModalView("weather")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setModalView("weather");
              }
            }}
            className="lg:col-span-4 flex items-center justify-between gap-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-2.5 transition cursor-pointer min-w-0 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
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
                <div className="text-xs sm:text-sm font-bold text-white">
                  {data.weather.tempC !== null ? `${data.weather.tempC}°C · ` : ""}
                  {data.weather.condition}
                  {data.weather.minC !== null && data.weather.maxC !== null && (
                    <span className="ml-1.5 text-[11px] font-medium text-slate-300">
                      ({data.weather.minC}° / {data.weather.maxC}°)
                    </span>
                  )}
                </div>
                {(data.weather.feelsLikeC !== null || data.weather.humidity !== null) && (
                  <div className="text-[10px] text-slate-300/85 mt-0.5">
                    {data.weather.feelsLikeC !== null ? `ST ${data.weather.feelsLikeC}°` : ""}
                    {data.weather.humidity !== null ? ` · Hum ${data.weather.humidity}%` : ""}
                    {data.weather.windKmh !== null ? ` · Viento ${data.weather.windKmh} km/h` : ""}
                  </div>
                )}
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-200">
              <Maximize2 className="w-3 h-3" />
              <span className="hidden sm:inline">Ver completo</span>
            </span>
          </div>

          {/* Cotizaciones Dólar */}
          <div className="lg:col-span-3 flex items-center gap-3 min-w-0 rounded-xl bg-white/5 border border-white/10 p-2.5">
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

          {/* Bloque Horóscopo Diario sin cortes abruptos (clic / Ampliar) */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setModalView("horoscope")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setModalView("horoscope");
              }
            }}
            className="lg:col-span-5 flex items-start gap-2.5 min-w-0 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-2.5 transition cursor-pointer text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-[#e5b242]" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#e5b242]">
                  Horóscopo Diario
                </span>
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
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
                  <button
                    type="button"
                    onClick={() => setModalView("horoscope")}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-[#e5b242]/20 hover:bg-[#e5b242]/30 px-2 py-0.5 text-[10px] font-bold text-amber-200 cursor-pointer"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Ampliar</span>
                  </button>
                </div>
              </div>
              {activeSign && (
                <p className="text-[11px] leading-relaxed text-slate-200">
                  <strong className="text-white">
                    {activeSign.icon} {activeSign.name}:
                  </strong>{" "}
                  {activeSign.advice}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Embudo directo al Canal Oficial de WhatsApp */}
        <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="text-[11px] text-slate-300 text-center sm:text-left">
            Recibí todas las mañanas el panorama completo directo en tu WhatsApp.
          </span>
          <a
            href={WA_CHANNEL_CTA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/20 hover:bg-emerald-500 hover:text-slate-950 px-3.5 py-1.5 text-[11px] font-bold text-emerald-200 transition text-center"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span>📲 Recibí el Horóscopo y el Clima todos los días a las 08:00 hs en nuestro Canal de WhatsApp</span>
          </a>
        </div>
      </section>

      {/* Modal Detallado (Horóscopo Completo 12 Signos / Pronóstico Extendido 3 días) */}
      {modalView && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Servicio Diario Detallado: Clima Ituzaingó y Horóscopo"
          onClick={() => setModalView(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl rounded-3xl border border-amber-400/35 bg-[#0b1416] text-white p-5 sm:p-6 shadow-2xl space-y-5 my-auto"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalView("weather")}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer ${
                    modalView === "weather"
                      ? "bg-sky-400 text-slate-950"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  <CloudSun className="w-4 h-4" />
                  <span>Clima Extendido</span>
                </button>
                <button
                  type="button"
                  onClick={() => setModalView("horoscope")}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer ${
                    modalView === "horoscope"
                      ? "bg-[#e5b242] text-slate-950"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Horóscopo Diario</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setModalView(null)}
                aria-label="Cerrar modal"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalView === "horoscope" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {data.horoscope.map((sign) => (
                    <button
                      key={sign.key}
                      type="button"
                      onClick={() => setSelectedSignKey(sign.key)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        activeSign?.key === sign.key
                          ? "border-[#e5b242] bg-[#e5b242] text-slate-950 shadow"
                          : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {sign.icon} {sign.name}
                    </button>
                  ))}
                </div>

                {activeSign && (
                  <div className="rounded-2xl border border-amber-400/30 bg-white/5 p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-lg sm:text-xl font-serif font-bold text-white flex items-center gap-2">
                        <span className="text-2xl">{activeSign.icon}</span>
                        <span>{activeSign.name}</span>
                      </h3>
                      <span className="text-[11px] font-mono text-amber-300">
                        {data.displayDate}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-100">
                      {activeSign.advice}
                    </p>

                    <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                      <strong className="text-emerald-300 block uppercase text-[10px] tracking-wider mb-1">
                        Consejo Clave de Hoy
                      </strong>
                      {activeSign.keyTip}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-amber-200 font-semibold">
                        🍀 Número de suerte: <strong className="text-white">{activeSign.luckyNumber}</strong>
                      </span>
                      <span className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-cyan-200 font-semibold">
                        🎨 Color del día: <strong className="text-white">{activeSign.luckyColor}</strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-sky-400/30 bg-white/5 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-sky-300">
                        {data.weather.city}
                      </span>
                      <h3 className="text-2xl font-black text-white flex items-center gap-2">
                        {data.weather.tempC !== null ? `${data.weather.tempC}°C` : "--"}
                        <span className="text-base font-bold text-sky-200">
                          · {data.weather.condition}
                        </span>
                      </h3>
                    </div>
                    <span className="text-xs font-mono text-slate-300">
                      {data.displayDate}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Thermometer className="w-3 h-3 text-amber-300" />
                        Sensación térmica
                      </div>
                      <div className="font-bold text-white mt-0.5">
                        {data.weather.feelsLikeC !== null ? `${data.weather.feelsLikeC}°C` : "s/d"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Droplets className="w-3 h-3 text-cyan-300" />
                        Humedad
                      </div>
                      <div className="font-bold text-white mt-0.5">
                        {data.weather.humidity !== null ? `${data.weather.humidity}%` : "s/d"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Wind className="w-3 h-3 text-sky-300" />
                        Viento
                      </div>
                      <div className="font-bold text-white mt-0.5">
                        {data.weather.windKmh !== null ? `${data.weather.windKmh} km/h` : "s/d"}
                      </div>
                    </div>
                    <div className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                      <div className="text-[10px] text-slate-400 flex items-center gap-1">
                        <CloudRain className="w-3 h-3 text-emerald-300" />
                        Mín / Máx · Lluvia
                      </div>
                      <div className="font-bold text-white mt-0.5">
                        {data.weather.minC ?? "--"}° / {data.weather.maxC ?? "--"}° · {data.weather.rainProb ?? 0}%
                      </div>
                    </div>
                  </div>
                </div>

                {data.weather.forecast3Days.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-300">
                      Pronóstico Próximos 3 Días
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {data.weather.forecast3Days.map((day) => (
                        <div
                          key={day.date}
                          className="rounded-xl border border-white/15 bg-white/5 p-3 space-y-1 text-xs"
                        >
                          <div className="font-black uppercase text-sky-300">
                            {day.dayLabel}
                          </div>
                          <div className="text-slate-100 font-semibold">
                            {day.condition}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
                            <span>
                              {day.minC ?? "--"}° / <strong className="text-white">{day.maxC ?? "--"}°</strong>
                            </span>
                            <span className="text-cyan-300">🌧️ {day.rainProb ?? 0}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Embudo al Canal de WhatsApp dentro del Modal */}
            <div className="pt-3 border-t border-white/10">
              <a
                href={WA_CHANNEL_CTA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] rounded-2xl border border-emerald-400/50 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-4 py-3 flex items-center justify-center gap-2 transition shadow-lg text-center"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>📲 Recibí el Horóscopo y el Clima todos los días a las 08:00 hs en nuestro Canal de WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
