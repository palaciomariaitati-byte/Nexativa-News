"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Radio, Tv, Play, Pause, Volume2, X, ChevronUp } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Link from "next/link";

const DEFAULT_CADENA4_RADIO_URL = "https://ohradio.cc/cp/widgets/player/dj/?p=9402";

/**
 * Barra discreta y persistente de Radio FM En Vivo & Streaming TV (Cadena 4 • Productora 4).
 * Ubicada en esquina inferior izquierda para no chocar jamás con NoraAgent (esquina inferior derecha).
 */
export default function PersistentMediaBar() {
  const pathname = usePathname();
  const [radioUrl, setRadioUrl] = useState<string>(DEFAULT_CADENA4_RADIO_URL);
  const [radioName, setRadioName] = useState<string>("Cadena 4 • FM En Vivo");
  const [liveVideoTitle, setLiveVideoTitle] = useState<string>("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isExcluded =
    pathname === "/" ||
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/embed");

  useEffect(() => {
    if (isExcluded) return;
    const supabase = getSupabaseBrowserClient();
    let mounted = true;

    async function loadMediaSettings() {
      try {
        const { data } = await supabase
          .from("settings")
          .select("key, value")
          .in("key", ["radio_url", "radio_name"]);

        if (!mounted || !data) return;
        const urlRow = data.find((d: any) => d.key === "radio_url");
        const nameRow = data.find((d: any) => d.key === "radio_name");
        if (urlRow?.value) setRadioUrl(urlRow.value);
        if (nameRow?.value) setRadioName(nameRow.value);

        const { data: vid } = await supabase
          .from("video_queue")
          .select("title")
          .in("status", ["playing", "queued"])
          .order("status", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (mounted && vid?.title) setLiveVideoTitle(vid.title);
      } catch { }
    }

    loadMediaSettings();
    return () => {
      mounted = false;
    };
  }, [isExcluded]);

  useEffect(() => {
    const audio = document.createElement("audio");
    audio.preload = "none";
    audio.crossOrigin = "anonymous";
    audio.style.display = "none";
    document.body.appendChild(audio);
    audioRef.current = audio;

    audio.onplaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      (window as typeof window & { __nexativaRadioPlaying?: boolean }).__nexativaRadioPlaying = true;
    };
    audio.onwaiting = () => setIsBuffering(true);
    audio.onpause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      (window as typeof window & { __nexativaRadioPlaying?: boolean }).__nexativaRadioPlaying = false;
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setIsBuffering(false);
      (window as typeof window & { __nexativaRadioPlaying?: boolean }).__nexativaRadioPlaying = false;
    };

    const handleExternalMediaPlay = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "tv" && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
        setIsPlaying(false);
        setIsBuffering(false);
      }
    };
    window.addEventListener("nexativa-media-play", handleExternalMediaPlay);

    return () => {
      window.removeEventListener("nexativa-media-play", handleExternalMediaPlay);
      audio.pause();
      audio.removeAttribute("src");
      if (document.body.contains(audio)) {
        document.body.removeChild(audio);
      }
      audioRef.current = null;
    };
  }, []);

  if (isExcluded) return null;

  const resolveStreamUrl = (raw: string): string => {
    let url = (raw || DEFAULT_CADENA4_RADIO_URL).trim();
    const sonicMatch = url.match(/https?:\/\/([^/]+)\/(?:cp\/)?widgets\/player\/dj\/\?p=([0-9]+)/i);
    if (sonicMatch) {
      url = `https://${sonicMatch[1]}/${sonicMatch[2]}/stream`;
    }
    if (url.toLowerCase().includes("pistarincon") || url.toLowerCase().includes("xn--pistarinconsoado")) {
      url = "https://miestacion.turadioonline.com.ar/8180/stream";
    }
    url = url.replace("http://", "https://");
    const clean = url.split("nocache=")[0].replace(/[?&]$/, "");
    const sep = clean.includes("?") ? "&" : "?";
    return `${clean}${sep}nocache=${Date.now()}`;
  };

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying || isBuffering) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      window.dispatchEvent(new CustomEvent("nexativa-media-play", { detail: { source: "radio" } }));
      setIsBuffering(true);
      audio.src = resolveStreamUrl(radioUrl);
      audio.volume = 1.0;
      audio.load();
      audio.play().catch(() => {
        setIsBuffering(false);
        setIsPlaying(false);
      });
    }
  };

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        aria-label="Abrir reproductor Radio y TV En Vivo"
        className="fixed bottom-20 sm:bottom-6 left-4 sm:left-6 z-40 px-3 py-2 rounded-full border border-amber-500/40 bg-[#0b1416]/85 backdrop-blur-md text-xs font-bold text-[#e5b242] shadow-xl flex items-center gap-2 hover:scale-105 transition cursor-pointer"
      >
        <span className={`w-2 h-2 rounded-full ${isPlaying ? "bg-emerald-400 animate-ping" : "bg-red-500 animate-pulse"}`} />
        <Radio className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">FM / TV</span>
        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-20 sm:bottom-6 left-3 sm:left-6 z-40 max-w-[calc(100vw-96px)] sm:max-w-[310px] rounded-2xl border border-white/15 shadow-2xl px-3 py-2 flex items-center gap-2.5"
      style={{
        backgroundColor: "rgba(11, 20, 22, 0.72)",
        backdropFilter: "blur(14px)",
      }}
    >
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? "Pausar Radio FM" : "Reproducir Radio FM en vivo"}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${isPlaying
          ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30"
          : "bg-[#e5b242] hover:bg-amber-400 text-slate-950"
          }`}
      >
        {isBuffering ? (
          <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
        ) : isPlaying ? (
          <Pause className="w-4 h-4" />
        ) : (
          <Play className="w-4 h-4 ml-0.5" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${isPlaying ? "bg-emerald-400 animate-ping" : "bg-red-500 animate-pulse"}`} />
          <span className="text-[9px] font-black uppercase tracking-widest text-[#e5b242] truncate">
            Cadena 4 • Productora 4
          </span>
        </div>
        <p className="text-[11px] font-bold text-white truncate flex items-center gap-1">
          {isPlaying && <Volume2 className="w-3 h-3 text-emerald-400 shrink-0" />}
          <span className="truncate">{isBuffering ? "Conectando FM..." : radioName}</span>
        </p>
      </div>

      <Link
        href="/#streaming-vivo"
        title={liveVideoTitle ? `Ver TV En Vivo: ${liveVideoTitle}` : "Ver Streaming TV En Vivo"}
        className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-amber-500/20 text-slate-200 hover:text-[#e5b242] transition shrink-0 flex items-center gap-1 text-[10px] font-bold"
      >
        <Tv className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">TV</span>
      </Link>

      <button
        type="button"
        onClick={() => setMinimized(true)}
        aria-label="Minimizar reproductor"
        className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
