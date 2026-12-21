"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  Building2,
  Compass,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  Newspaper,
  Pause,
  Play,
  PlusCircle,
  Radio,
  Send,
  Sparkles,
  Store,
  Tv,
  Volume2,
} from "lucide-react";
import type { Article, Product, Sponsor } from "@/lib/types";
import type { VerifiedProperty } from "@/lib/supabase/serverQueries";
import type { PostalScene } from "@/lib/postales";
import type {
  NoraAction,
  NoraResultItem,
  NoraSessionState,
} from "@/lib/nora/soulEngine";
import SovereignHomeDesign from "@/components/Home/SovereignHomeDesign";
import VideoSection from "@/components/VideoSection";
import PortalQrInstallCard from "@/components/Home/PortalQrInstallCard";
import DailyBriefStrip from "@/components/Home/DailyBriefStrip";
import {
  HolidayHomeSpotlight,
  NORA_AVATAR_DEFAULT,
  NORA_AVATAR_XMAS,
  useHolidayToggle,
} from "@/components/Holiday/HolidayFestiveBanner";
import SafeNewsImage from "@/components/SafeNewsImage";
import NexoraInstitutionalFooter from "@/components/Footer/NexoraInstitutionalFooter";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const DEFAULT_CADENA4_RADIO_URL = "https://ohradio.cc/cp/widgets/player/dj/?p=9402";

function resolveFmStreamUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "https://ohradio.cc/9402/stream";
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes("ohradio.cc")) {
      const portParam = parsed.searchParams.get("p");
      if (portParam && /^\d+$/.test(portParam)) {
        return `https://ohradio.cc/${portParam}/stream`;
      }
      if (parsed.pathname.includes("/stream")) {
        return trimmed;
      }
    }
  } catch {
    // URL inválida o relativa: seguimos con fallback por extensión
  }
  if (
    /\.(mp3|aac|ogg|m3u8)(\?|$)/i.test(trimmed) ||
    trimmed.includes("/stream") ||
    trimmed.includes("/listen")
  ) {
    return trimmed;
  }
  return null;
}

interface AutonomousHomePortalProps {
  postales: PostalScene[];
  initialArticles: Article[];
  sponsors: Sponsor[];
  newsFlashes: Array<{
    id: string;
    title: string;
    content?: string;
    summary?: string;
    video_url?: string;
    created_at?: string;
  }>;
  products: Product[];
  properties: VerifiedProperty[];
  stores: any[];
}

const HERO_SESSION_KEY = "nora_hero_session_v1";

export default function AutonomousHomePortal({
  postales,
  initialArticles,
  sponsors,
  newsFlashes,
  products,
  properties,
  stores,
}: AutonomousHomePortalProps) {
  const router = useRouter();
  const { active: isHolidayActive } = useHolidayToggle();
  const noraAvatarSrc = isHolidayActive ? NORA_AVATAR_XMAS : NORA_AVATAR_DEFAULT;
  const [viewMode, setViewMode] = useState<"autonomous" | "classic">("autonomous");
  const [sceneIndex, setSceneIndex] = useState(0);
  const [radioWidgetUrl, setRadioWidgetUrl] = useState<string>(DEFAULT_CADENA4_RADIO_URL);
  const [radioPausedByTv, setRadioPausedByTv] = useState(false);
  const [radioPlaying, setRadioPlaying] = useState(false);
  const [radioBuffering, setRadioBuffering] = useState(false);
  const radioAudioRef = useRef<HTMLAudioElement | null>(null);
  const directFmStreamUrl = resolveFmStreamUrl(radioWidgetUrl);

  const stopFmAudio = useCallback(() => {
    const audio = radioAudioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    setRadioPlaying(false);
    setRadioBuffering(false);
  }, []);

  const handleToggleFmRadio = useCallback(async () => {
    if (radioPlaying || radioBuffering) {
      stopFmAudio();
      setRadioPausedByTv(false);
      return;
    }

    setRadioPausedByTv(false);
    window.dispatchEvent(new CustomEvent("nexativa-media-play", { detail: { source: "radio" } }));

    if (!directFmStreamUrl) {
      setRadioPlaying(true);
      setRadioBuffering(false);
      return;
    }

    const audio = radioAudioRef.current;
    if (!audio) return;

    setRadioBuffering(true);
    try {
      const cacheBust = directFmStreamUrl.includes("?")
        ? `&nocache=${Date.now()}`
        : `?nocache=${Date.now()}`;
      audio.src = `${directFmStreamUrl}${cacheBust}`;
      await audio.play();
      setRadioPlaying(true);
    } catch {
      stopFmAudio();
    } finally {
      setRadioBuffering(false);
    }
  }, [directFmStreamUrl, radioBuffering, radioPlaying, stopFmAudio]);

  useEffect(() => {
    const handleMediaConflict = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "tv") {
        stopFmAudio();
        setRadioPausedByTv(true);
      } else if (detail?.source === "radio") {
        setRadioPausedByTv(false);
      }
    };
    window.addEventListener("nexativa-media-play", handleMediaConflict);
    return () => {
      window.removeEventListener("nexativa-media-play", handleMediaConflict);
      stopFmAudio();
    };
  }, [stopFmAudio]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    supabase
      .from("settings")
      .select("value")
      .eq("key", "radio_url")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value && data.value.trim()) {
          setRadioWidgetUrl(data.value.trim());
        }
      });
  }, []);

  // Nora SOUL DB Hero Query state
  const [query, setQuery] = useState("");
  const [loadingReply, setLoadingReply] = useState(false);
  const [noraReply, setNoraReply] = useState<string>("");
  const [noraActions, setNoraActions] = useState<NoraAction[]>([]);
  const [noraItems, setNoraItems] = useState<NoraResultItem[]>([]);
  const [sessionState, setSessionState] = useState<NoraSessionState>({
    turnCount: 0,
    askedClarification: false,
    askedTopics: [],
  });

  // Rotación suave de postales cada 9 segundos
  useEffect(() => {
    if (postales.length <= 1 || viewMode !== "autonomous") return;
    const timer = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % postales.length);
    }, 9000);
    return () => clearInterval(timer);
  }, [postales.length, viewMode]);

  // Restaurar estado anti-bucle de sessionStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = sessionStorage.getItem(HERO_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.state) setSessionState(parsed.state);
      }
    } catch {}
  }, []);

  const handleHeroAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || loadingReply) return;

    setLoadingReply(true);
    const nextState: NoraSessionState = {
      ...sessionState,
      turnCount: sessionState.turnCount + 1,
    };

    try {
      const res = await fetch("/api/nora", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          currentPath: "/",
          sessionState: nextState,
        }),
      });
      const data = await res.json();

      const updatedTopics = [...nextState.askedTopics];
      if (data.clarificationKey && !updatedTopics.includes(data.clarificationKey)) {
        updatedTopics.push(data.clarificationKey);
      }

      const finalState: NoraSessionState = {
        turnCount: nextState.turnCount,
        askedClarification: Boolean(nextState.askedClarification || data.askedClarification),
        askedTopics: updatedTopics,
        lastAgent: data.agent || nextState.lastAgent,
      };
      setSessionState(finalState);
      try {
        sessionStorage.setItem(HERO_SESSION_KEY, JSON.stringify({ state: finalState }));
      } catch {}

      setNoraReply(data.reply || "");
      setNoraActions(Array.isArray(data.actions) ? data.actions : []);
      setNoraItems(Array.isArray(data.items) ? data.items : []);
      setQuery("");
    } catch {
      setNoraReply(
        "Se cortó un segundito la señal 😅 Elegí directo cualquiera de los accesos de acá abajo para ir al toque:"
      );
    } finally {
      setLoadingReply(false);
    }
  };

  const handleActionClick = (action: NoraAction) => {
    if (action.type === "whatsapp") {
      window.open(action.href, "_blank", "noopener,noreferrer");
      return;
    }
    router.push(action.href);
  };

  const activeScene = postales[sceneIndex] || postales[0];
  const latestFlash = newsFlashes[0];

  return (
    <>
      {viewMode === "classic" ? (
        <div className="relative">
          <div className="sticky top-0 z-50 h-11 min-h-[44px] bg-[#0b1416]/95 backdrop-blur-md border-b border-amber-500/30 px-4 flex items-center justify-between text-xs shadow-sm">
            <span className="text-amber-300 font-bold flex items-center gap-2 truncate">
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Modo Portal Clásico</span>
            </span>
            <button
              type="button"
              onClick={() => setViewMode("autonomous")}
              className="px-3.5 py-1.5 rounded-full bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black uppercase tracking-wider text-[11px] flex items-center gap-1.5 transition cursor-pointer shadow shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Volver a Vista Autónoma Nora</span>
            </button>
          </div>

          <div className="px-4 pt-3">
            <DailyBriefStrip variant="solid" />
            <HolidayHomeSpotlight />
          </div>

          <SovereignHomeDesign
            initialArticles={initialArticles}
            sponsors={sponsors}
            newsFlashes={newsFlashes}
            products={products}
            properties={properties}
            stores={stores}
            hasTopSwitcherBar={true}
          />
        </div>
      ) : (
        <div className="relative min-h-screen w-full overflow-x-hidden text-white">
      {/* Fondo fotográfico inteligente con crossfade suave */}
      <div className="fixed inset-0 -z-20 overflow-hidden bg-[#0b1416]">
        {postales.map((scene, idx) => (
          <div
            key={scene.id}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              idx === sceneIndex ? "opacity-100" : "opacity-0"
            }`}
          >
            <img
              src={scene.url}
              alt={scene.label}
              className="w-full h-full object-cover scale-105"
            />
          </div>
        ))}
        {/* Capa atmosférica luminosa para contraste nítido sin oscurecer el paisaje */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b1416]/55 via-[#0b1416]/25 to-[#0b1416]/80" />
        {/* Viñeta y destello navideño suave sobre el fondo del hero (solo en modo Navidad) */}
        {isHolidayActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#6b0f1a]/40 via-transparent to-[#093624]/45"
          />
        )}
      </div>

      {/* Acceso destacado al Estudio Navideño (reversible vía NEXT_PUBLIC_HOLIDAY_THEME) */}
      <div className="relative z-10 px-4 pt-3">
        <HolidayHomeSpotlight />
      </div>

      {/* Anillo óptico periférico suave */}
      <div
        className="pointer-events-none fixed inset-2 sm:inset-4 -z-10 rounded-[28px] border border-white/15"
        style={{
          boxShadow: "inset 0 0 80px rgba(229, 178, 66, 0.08), 0 0 40px rgba(11, 20, 22, 0.35)",
        }}
      />

      {/* Barra Superior con Marca, Etiqueta Atmosférica e Interruptor de Vista */}
      <header className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 flex flex-wrap items-center justify-between gap-3">
        <div
          className="px-4 py-2 rounded-full border border-white/20 flex items-center gap-3 shadow-lg"
          style={{
            backgroundColor: "rgba(11, 20, 22, 0.22)",
            backdropFilter: "blur(12px)",
          }}
        >
          <span className="font-serif font-black tracking-wider text-sm sm:text-base drop-shadow">
            NEXATIVA <span className="text-[#e5b242] italic">NEWS</span>
          </span>
          <span className="hidden md:inline text-white/30">•</span>
          <span className="hidden md:inline text-[11px] font-medium text-white/90 drop-shadow">
            Ituzaingó, Corrientes
          </span>
        </div>

        {/* Interruptor Superior: Vista Autónoma Nora <-> Modo Portal Clásico */}
        <div
          className="p-1 rounded-full border border-white/20 flex items-center gap-1 shadow-lg"
          style={{
            backgroundColor: "rgba(11, 20, 22, 0.28)",
            backdropFilter: "blur(12px)",
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode("autonomous")}
            className="px-3.5 py-1.5 rounded-full bg-[#e5b242] text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Vista Autónoma</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("classic")}
            className="px-3.5 py-1.5 rounded-full text-white/90 hover:text-white hover:bg-white/10 font-bold text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Portal Clásico</span>
          </button>
        </div>
      </header>

      {/* Flash informativo sutil si hay noticia de última hora */}
      {latestFlash && (
        <div className="relative z-20 max-w-4xl mx-auto px-4 sm:px-6 mt-4">
          <div
            className="rounded-full border border-amber-400/30 px-4 py-1.5 flex items-center gap-2.5 text-xs shadow-md"
            style={{
              backgroundColor: "rgba(11, 20, 22, 0.32)",
              backdropFilter: "blur(12px)",
            }}
          >
            <span className="px-2 py-0.5 rounded-full bg-red-600 text-white font-black text-[9px] uppercase tracking-wider shrink-0 animate-pulse">
              Última Hora
            </span>
            <p className="truncate text-white/95 font-medium drop-shadow">
              {latestFlash.title}
            </p>
          </div>
        </div>
      )}

      {/* CONTENIDO CENTRAL */}
      <main className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-28 space-y-8">
        {/* TARJETA CENTRAL DE NORA (VIDRIO ULTRA CLARO) */}
        <section
          className="rounded-3xl border border-white/25 p-6 sm:p-8 lg:p-10 shadow-2xl space-y-6"
          style={{
            backgroundColor: "rgba(11, 20, 22, 0.22)",
            backdropFilter: "blur(14px)",
          }}
        >
          {/* Identidad Nora SOUL DB */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            <div className="relative shrink-0">
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 shadow-2xl ${
                  isHolidayActive
                    ? "bg-gradient-to-tr from-red-600 via-amber-300 to-emerald-500 ring-2 ring-amber-300/60"
                    : "bg-gradient-to-tr from-[#e5b242] via-amber-300 to-cyan-400"
                }`}
              >
                <img
                  src={noraAvatarSrc}
                  alt="Nora de Nexativa News"
                  className="w-full h-full object-cover object-top rounded-full border-2 border-white/80"
                  onError={(e) => {
                    if (e.currentTarget.src.includes("nora-avatar-navidad.png")) {
                      e.currentTarget.src = NORA_AVATAR_DEFAULT;
                    }
                  }}
                />
              </div>
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-400 border-2 border-[#0b1416] shadow" />
            </div>

            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold uppercase tracking-widest text-amber-200 drop-shadow">
                  <Compass className="w-3 h-3" />
                  <span>Ituzaingó y Litoral • En Tiempo Real</span>
                </div>
                {isHolidayActive && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-900/80 border border-amber-300/60 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 shadow-sm">
                    🎄 Edición Navidad
                  </span>
                )}
              </div>
              <h1
                className="text-2xl sm:text-4xl font-serif font-bold text-white leading-tight"
                style={{ textShadow: "0 2px 12px rgba(0,0,0,0.55)" }}
              >
                ¡Hola! Soy Nora. ¿Qué estás buscando hoy?
              </h1>
              <p
                className="text-sm sm:text-base text-white/95 max-w-2xl leading-relaxed"
                style={{ textShadow: "0 1px 8px rgba(0,0,0,0.6)" }}
              >
                Te conecto en segundos con tiendas de Ituzaingó, alquileres verificados,
                oficios, clasificados y las noticias del día. Escribime como le hablarías
                a una vecina o elegí un atajo directo.
              </p>
            </div>
          </div>

          {/* Barra de Consulta Natural conectada a /api/nora */}
          <form onSubmit={handleHeroAsk} className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej: busco cabaña para el finde, chipá casero, electricista, noticias de hoy..."
              aria-label="Consultale a Nora qué estás buscando en Ituzaingó"
              className="w-full rounded-2xl border border-white/30 bg-[#0b1416]/55 backdrop-blur-md pl-5 pr-14 py-4 text-sm sm:text-base text-white placeholder:text-white/65 focus:outline-none focus:border-[#e5b242] shadow-xl"
            />
            <button
              type="submit"
              disabled={!query.trim() || loadingReply}
              aria-label="Enviar consulta a Nora"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-3 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-45 text-slate-950 font-bold transition cursor-pointer shadow-lg"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Respuesta instantánea de Nora SOUL DB */}
          {(loadingReply || noraReply) && (
            <div className="rounded-2xl border border-amber-400/30 bg-[#0b1416]/75 backdrop-blur-md p-4 sm:p-5 space-y-3 animate-in fade-in duration-200">
              {loadingReply ? (
                <p className="text-sm text-amber-200 font-medium animate-pulse">
                  Nora está buscando en Ituzaingó...
                </p>
              ) : (
                <>
                  <p className="text-sm sm:text-base text-white leading-relaxed">
                    {noraReply}
                  </p>

                  {noraItems.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
                      {noraItems.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/15 bg-white/5 p-3 flex flex-col justify-between gap-2"
                        >
                          <div>
                            {item.badge && (
                              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                                {item.badge}
                              </span>
                            )}
                            <p className="font-bold text-sm text-white line-clamp-1">
                              {item.title}
                            </p>
                            {item.subtitle && (
                              <p className="text-xs text-slate-300 line-clamp-1">
                                {item.subtitle}
                              </p>
                            )}
                            {item.price && (
                              <p className="text-sm font-mono font-black text-[#e5b242] mt-1">
                                {item.price}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {item.href && (
                              <Link
                                href={item.href}
                                className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-bold text-xs text-center transition"
                              >
                                Ver ahora
                              </Link>
                            )}
                            {item.whatsappHref && (
                              <a
                                href={item.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="py-1.5 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-xs font-bold flex items-center gap-1 transition"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WA</span>
                              </a>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {noraActions.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {noraActions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => handleActionClick(act)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                            act.variant === "whatsapp"
                              ? "bg-emerald-500/25 hover:bg-emerald-500 text-emerald-200 hover:text-slate-950 border border-emerald-400/40"
                              : act.variant === "primary"
                              ? "bg-[#e5b242] hover:bg-amber-400 text-slate-950"
                              : "bg-white/15 hover:bg-white/25 text-white border border-white/20"
                          }`}
                        >
                          <span>{act.label}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* 5 Atajos Directos en 1 Clic */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
            <Link
              href="/noticias"
              className="rounded-2xl border border-white/25 bg-[#0b1416]/45 hover:bg-[#e5b242] hover:text-slate-950 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 transition group shadow-md"
            >
              <Newspaper className="w-5 h-5 text-[#e5b242] group-hover:text-slate-950 shrink-0" />
              <div>
                <span className="font-bold text-xs sm:text-sm block">Ver Noticias</span>
                <span className="text-[11px] opacity-80 block">Ituzaingó y región</span>
              </div>
            </Link>

            <Link
              href="/market"
              className="rounded-2xl border border-amber-400/40 bg-amber-500/20 hover:bg-[#e5b242] hover:text-slate-950 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 transition group shadow-md"
            >
              <Store className="w-5 h-5 text-[#e5b242] group-hover:text-slate-950 shrink-0" />
              <div>
                <span className="font-bold text-xs sm:text-sm block">Nora Market</span>
                <span className="text-[11px] opacity-85 block">Tiendas y catálogos</span>
              </div>
            </Link>

            <Link
              href="/guia/inmuebles"
              className="rounded-2xl border border-white/25 bg-[#0b1416]/45 hover:bg-rose-400 hover:text-slate-950 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 transition group shadow-md"
            >
              <Building2 className="w-5 h-5 text-rose-300 group-hover:text-slate-950 shrink-0" />
              <div>
                <span className="font-bold text-xs sm:text-sm block">Alquileres</span>
                <span className="text-[11px] opacity-80 block">Verificados sin estafas</span>
              </div>
            </Link>

            <Link
              href="/empleos"
              className="rounded-2xl border border-white/25 bg-[#0b1416]/45 hover:bg-emerald-400 hover:text-slate-950 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 transition group shadow-md"
            >
              <Briefcase className="w-5 h-5 text-emerald-300 group-hover:text-slate-950 shrink-0" />
              <div>
                <span className="font-bold text-xs sm:text-sm block">Oficios y Guía</span>
                <span className="text-[11px] opacity-80 block">Prestadores y empleo</span>
              </div>
            </Link>

            <Link
              href="/guia/registro"
              className="rounded-2xl border border-cyan-400/40 bg-cyan-500/20 hover:bg-cyan-400 hover:text-slate-950 p-3.5 flex items-center sm:flex-col sm:items-start gap-3 transition group shadow-md"
            >
              <PlusCircle className="w-5 h-5 text-cyan-300 group-hover:text-slate-950 shrink-0" />
              <div>
                <span className="font-bold text-xs sm:text-sm block">Sumar Negocio</span>
                <span className="text-[11px] opacity-85 block">Gratis • Sin CUIT</span>
              </div>
            </Link>
          </div>

          {/* Franja compacta Clima Ituzaingó • Dólar • Horóscopo Diario */}
          <DailyBriefStrip variant="glass" />

          {/* Noticias Recientes: Cadena 4 & Ituzaingó */}
          {initialArticles && initialArticles.length > 0 && (
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-widest text-amber-300 flex items-center gap-2">
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>Últimas Noticias • Cadena 4 &amp; Ituzaingó</span>
                </span>
                <Link
                  href="/noticias"
                  className="text-[11px] font-bold text-white/80 hover:text-[#e5b242] transition"
                >
                  Ver todas →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[...initialArticles]
                  .sort((a, b) => {
                    const aC4 = a.external_url?.toLowerCase().includes("cadena4.com.ar") ? 1 : 0;
                    const bC4 = b.external_url?.toLowerCase().includes("cadena4.com.ar") ? 1 : 0;
                    return bC4 - aC4;
                  })
                  .slice(0, 3)
                  .map((art) => {
                    const isCadena4 = art.external_url?.toLowerCase().includes("cadena4.com.ar");
                    const href = art.external_url || `/noticias/${art.id}`;
                    const isExternal = Boolean(art.external_url);
                    const CardInner = (
                      <div className="h-full rounded-2xl border border-white/15 bg-[#0b1416]/65 hover:border-amber-400/50 overflow-hidden flex flex-col transition group">
                        <div className="relative h-28 w-full overflow-hidden">
                          <SafeNewsImage
                            src={art.image_url}
                            alt={art.title}
                            category={isCadena4 ? "CADENA 4" : art.category || "NOTICIAS"}
                            compact={true}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                          />
                          {isCadena4 && (
                            <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded bg-red-600 text-white text-[9px] font-black uppercase tracking-wider shadow">
                              CADENA 4
                            </span>
                          )}
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between gap-1.5">
                          <h3 className="text-xs font-bold text-white group-hover:text-[#e5b242] line-clamp-2 leading-snug">
                            {art.title}
                          </h3>
                          <span className="text-[10px] text-slate-300/80">
                            {isCadena4
                              ? "Fuente: Cadena 4 • Vía Nexativa News"
                              : `Fuente: ${art.external_url ? (() => { try { return new URL(art.external_url).hostname.replace(/^www\./, ""); } catch { return art.category || "Portal"; } })() : "Redacción Nexativa News"} • Vía Nexativa News`}
                          </span>
                        </div>
                      </div>
                    );

                    return isExternal ? (
                      <a
                        key={art.id}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block h-full"
                      >
                        {CardInner}
                      </a>
                    ) : (
                      <Link key={art.id} href={href} className="block h-full">
                        {CardInner}
                      </Link>
                    );
                  })}
              </div>
            </div>
          )}

          {/* Acceso rápido a Publicidad y Auspiciantes + Clasificados */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/clasificados"
                className="inline-flex items-center gap-1.5 text-white/90 hover:text-[#e5b242] font-bold transition"
              >
                <span>🏷️ Clasificados Locales</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
              <span className="text-white/30">•</span>
              <a
                href="https://wa.me/5493786611250?text=Hola%20Nexativa%20News%2C%20quiero%20informaci%C3%B3n%20sobre%20Publicidad%20y%20Auspiciantes."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-amber-200 hover:text-amber-100 font-bold transition"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>Publicidad y Auspiciantes</span>
              </a>
            </div>

            {/* Indicador atmosférico honesto + selector de postal */}
            {activeScene && (
              <div className="flex items-center gap-2 text-[11px] text-white/85">
                <span className="drop-shadow">
                  {activeScene.label} — <span className="opacity-75">{activeScene.atmosphere}</span>
                </span>
                {postales.length > 1 && (
                  <div className="flex items-center gap-1 ml-1">
                    {postales.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSceneIndex(i)}
                        aria-label={`Ver postal ${s.label}`}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          i === sceneIndex ? "w-5 bg-[#e5b242]" : "w-1.5 bg-white/40 hover:bg-white/70"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* REPRODUCTOR DE RADIO FM EN VIVO & STREAMING VIDEO TV (CADENA 4 • PRODUCTORA 4) */}
        <section
          id="streaming-vivo"
          className="rounded-3xl border border-white/20 p-5 sm:p-7 shadow-2xl space-y-4 scroll-mt-10"
          style={{
            backgroundColor: "rgba(11, 20, 22, 0.34)",
            backdropFilter: "blur(14px)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#e5b242] block">
                  Cadena 4 • Productora 4
                </span>
                <h2 className="text-lg sm:text-xl font-serif font-bold text-white flex items-center gap-2">
                  <Tv className="w-5 h-5 text-[#e5b242]" />
                  <span>Radio FM En Vivo & Streaming TV</span>
                </h2>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-red-500/20 border border-red-400/40 text-red-200 text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Radio className="w-3 h-3" />
              <span>Señal Activa</span>
            </span>
          </div>

          {/* Player Oficial Radio FM Cadena 4 (cero scroll interno + botón maestro accesible) */}
          <div className="rounded-2xl border border-amber-400/25 bg-[#0b1416]/75 p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Radio className={`w-4 h-4 shrink-0 ${radioPlaying ? "text-emerald-400 animate-pulse" : "text-amber-300"}`} />
                <span>Radio FM Cadena 4 — Señal Oficial En Vivo</span>
              </span>
              <button
                type="button"
                onClick={() => void handleToggleFmRadio()}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition cursor-pointer shadow shrink-0 ${
                  radioPlaying || radioBuffering
                    ? "bg-rose-500/90 hover:bg-rose-400 text-white"
                    : "bg-[#e5b242] hover:bg-amber-300 text-slate-950"
                }`}
              >
                {radioPlaying || radioBuffering ? (
                  <>
                    <Pause className="w-4 h-4 shrink-0" />
                    <span>{radioBuffering ? "Conectando..." : "Pausar FM"}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 shrink-0 fill-current" />
                    <span>Escuchar FM</span>
                  </>
                )}
              </button>
            </div>
            {directFmStreamUrl || radioPausedByTv || !radioPlaying ? (
              <div className="w-full min-h-[64px] rounded-xl border border-white/10 bg-black/50 flex items-center justify-between gap-3 px-4 py-3 text-xs text-slate-300">
                <div className="flex items-center gap-3 min-w-0">
                  <Volume2 className={`w-4 h-4 shrink-0 ${radioPlaying ? "text-emerald-400" : "text-slate-500"}`} />
                  <span className="truncate">
                    {radioPausedByTv
                      ? "Radio pausada automáticamente mientras escuchás TV En Vivo."
                      : radioBuffering
                      ? "Conectando transmisión en vivo de FM Cadena 4..."
                      : radioPlaying
                      ? "FM Cadena 4 en vivo • Audio continuo al navegar"
                      : "Señal FM Cadena 4 lista • Tocá Escuchar FM para reproducir en un toque."}
                  </span>
                </div>
                {radioPlaying && (
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                    Al Aire
                  </span>
                )}
              </div>
            ) : (
              <iframe
                src={radioWidgetUrl}
                title="Radio FM Cadena 4 En Vivo"
                scrolling="no"
                className="w-full h-[110px] overflow-hidden rounded-xl border border-white/10 bg-black/40"
                allow="autoplay"
              />
            )}
          </div>

          <VideoSection />
        </section>

        {/* BLOQUE COMPACTO QR REAL ESCANEABLE + INSTALACIÓN PWA */}
        <PortalQrInstallCard />
      </main>

      <div className="relative z-20">
        <NexoraInstitutionalFooter glass />
      </div>
    </div>
      )}

      <audio ref={radioAudioRef} preload="none" onError={stopFmAudio} className="hidden" />

      {/* Botón fijo inferior izquierdo accesible en un toque (Vista Autónoma y Clásica) */}
      <div className="fixed bottom-4 left-4 z-40">
        <button
          type="button"
          onClick={() => void handleToggleFmRadio()}
          aria-label={radioPlaying || radioBuffering ? "Pausar FM Cadena 4" : "Escuchar FM Cadena 4"}
          className={`min-h-[44px] px-4 py-2.5 rounded-full border shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-black tracking-wide transition cursor-pointer ${
            radioPlaying || radioBuffering
              ? "bg-emerald-500 text-slate-950 border-emerald-300 hover:bg-emerald-400"
              : "bg-[#0b1416]/95 text-amber-300 border-amber-400/50 hover:bg-[#132226]"
          }`}
        >
          {radioPlaying || radioBuffering ? (
            <Pause className="w-4 h-4 shrink-0" />
          ) : (
            <Play className="w-4 h-4 shrink-0 fill-current" />
          )}
          <span>
            {radioBuffering
              ? "Conectando FM..."
              : radioPlaying
              ? "Pausar FM"
              : "Escuchar FM"}
          </span>
          <span className="hidden sm:inline text-[10px] font-semibold opacity-80">
            • Cadena 4
          </span>
        </button>
      </div>
    </>
  );
}
