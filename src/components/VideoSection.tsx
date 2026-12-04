"use client";

import React, { useEffect, useState, useRef } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { VideoQueueItem } from "@/lib/types";
import dynamic from "next/dynamic";

const ReactPlayer = dynamic(() => import("react-player"), { ssr: false });

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  let videoId: string | null = null;
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname.includes("youtube.com")) {
      if (parsedUrl.pathname.startsWith("/shorts/")) {
        videoId = parsedUrl.pathname.split("/")[2];
      } else if (parsedUrl.pathname.startsWith("/live/")) {
        videoId = parsedUrl.pathname.split("/")[2];
      } else if (parsedUrl.pathname.startsWith("/embed/")) {
        videoId = parsedUrl.pathname.split("/")[2];
      } else {
        videoId = parsedUrl.searchParams.get("v");
      }
    } else if (parsedUrl.hostname.includes("youtu.be")) {
      videoId = parsedUrl.pathname.substring(1).split("/")[0];
    }
  } catch {
    // Ignore URL parse error
  }

  if (videoId) {
    return `https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1&enablejsapi=1`;
  }
  return null;
}

function getTwitchEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const parsedUrl = new URL(url);
    if (!parsedUrl.hostname.includes("twitch.tv")) return null;
    const host =
      typeof window !== "undefined" && window.location.hostname
        ? window.location.hostname
        : "www.nexativanews.com.ar";
    const parents = Array.from(new Set([host, "www.nexativanews.com.ar", "nexativanews.com.ar", "localhost"]))
      .map((p) => `parent=${encodeURIComponent(p)}`)
      .join("&");

    const parts = parsedUrl.pathname.split("/").filter(Boolean);
    if (parts[0] === "videos" && parts[1]) {
      return `https://player.twitch.tv/?video=${encodeURIComponent(parts[1])}&${parents}&autoplay=false`;
    }
    if (parts[0]) {
      return `https://player.twitch.tv/?channel=${encodeURIComponent(parts[0])}&${parents}&autoplay=false`;
    }
  } catch { }
  return null;
}

const PLAYER_CONFIG = {
  youtube: {
    playerVars: { autoplay: 1, playsinline: 1 }
  }
} as any;

const MEGA_983_YT_EMBED =
  "https://www.youtube.com/embed/live_stream?channel=UCtloZ7xFNO9O114pkoV9a5g&autoplay=1&playsinline=1&rel=0&enablejsapi=1";

const TV_ALTERNATE_INTERVAL_MS = 30 * 60 * 1000;

type PlaylistNewsItem = {
  id: string;
  title: string;
  category: "Local" | "Provincial";
  fileName: string;
  url: string;
  publicUrl?: string;
  uploadedAt: string;
  expiresAt: string;
  remainingMs: number;
};

type TvSequenceSlot = {
  slotKey: string;
  type: "spot" | "news" | "youtube";
  title: string;
  category: "Spot Oficial" | "Local" | "Provincial" | "Mega 98.3 • YT";
  url: string;
  expiresAt?: string;
};

function formatRemainingCountdown(expiresAt?: string, nowMs = Date.now()): string {
  if (!expiresAt) return "";
  const diff = Math.max(0, Date.parse(expiresAt) - nowMs);
  if (!Number.isFinite(diff) || diff <= 0) return "Expirado";
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${String(mins).padStart(2, "0")}m`;
}

export default function VideoSection() {
  const [activeVideo, setActiveVideo] = useState<VideoQueueItem | null>(null);
  const [showVideo, setShowVideo] = useState(true);
  const [loading, setLoading] = useState(true);
  const [isFloating, setIsFloating] = useState(false);
  const [mode, setMode] = useState<"tv" | "radio">("tv");
  const [radioUrl, setRadioUrl] = useState<string | null>("https://ohradio.cc/cp/widgets/player/dj/?p=9402");
  const [radioName, setRadioName] = useState<string>("Cadena 4 • FM En Vivo");
  const [radioLogo, setRadioLogo] = useState<string | null>(null);
  const [isRadioPlaying, setIsRadioPlaying] = useState(false);
  const [isRadioBuffering, setIsRadioBuffering] = useState(false);

  // NEXATIVA NEWS TV 24/7 (Spot Oficial + Playlist Dinámica 24h Nora Periodista)
  const [tvSpotUrl, setTvSpotUrl] = useState<string>(
    "/media/spot-oficial/Spot-20s-NexativaNews-NoraIA.webm"
  );
  const [tvNewsItems, setTvNewsItems] = useState<PlaylistNewsItem[]>([]);
  const [activeSlotKey, setActiveSlotKey] = useState<string>("spot-oficial");
  const [manualTvEpoch, setManualTvEpoch] = useState(0);
  const [tvMuted, setTvMuted] = useState(true);
  const [isTvFullscreen, setIsTvFullscreen] = useState(false);
  const [preferExternalLive, setPreferExternalLive] = useState(false);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());

  // ESTADOS DEL MOTOR DE INTERCALADO DE PAUTA PUBLICITARIA
  const [isAdPlaying, setIsAdPlaying] = useState(false);
  const [currentAdSpot, setCurrentAdSpot] = useState<any | null>(null);
  const [adSpots, setAdSpots] = useState<any[]>([]);
  const [lastTriggerToken, setLastTriggerToken] = useState<string | null>(null);

  const placeholderRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const adVideoRef = useRef<HTMLVideoElement | null>(null);
  const tvVideoRef = useRef<HTMLVideoElement | null>(null);
  const tvPlayerBoxRef = useRef<HTMLDivElement | null>(null);
  const supabase = getSupabaseBrowserClient();

  useEffect(() => {
    const a = document.createElement("audio");
    a.preload = "none";
    a.crossOrigin = "anonymous";
    a.style.display = "none";
    document.body.appendChild(a);
    audioRef.current = a;

    a.onplaying = () => {
      setIsRadioPlaying(true);
      setIsRadioBuffering(false);
    };
    a.onwaiting = () => setIsRadioBuffering(true);
    a.onpause = () => {
      setIsRadioPlaying(false);
      setIsRadioBuffering(false);
    };
    a.onerror = (e) => {
      console.error("Audio error:", e);
      setIsRadioPlaying(false);
      setIsRadioBuffering(false);
    };

    const handleExternalMediaPlay = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.source === "radio") {
        // Si la radio comienza a sonar, silenciamos el TV para no pisar el audio
        setTvMuted(true);
        if (tvVideoRef.current) tvVideoRef.current.muted = true;
      } else if (detail?.source === "tv" && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
        setIsRadioPlaying(false);
        setIsRadioBuffering(false);
      }
    };
    window.addEventListener("nexativa-media-play", handleExternalMediaPlay);

    return () => {
      window.removeEventListener("nexativa-media-play", handleExternalMediaPlay);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        if (document.body.contains(audioRef.current)) {
          document.body.removeChild(audioRef.current);
        }
        audioRef.current = null;
      }
    };
  }, []);

  const fetchTvPlaylist = React.useCallback(async () => {
    try {
      const res = await fetch("/api/tv-playlist", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.spot?.exists && (data?.spot?.publicUrl || data?.spot?.url)) {
        setTvSpotUrl(data.spot.publicUrl || data.spot.url);
      }
      if (Array.isArray(data?.items)) {
        setTvNewsItems(data.items);
      }
    } catch {
      // Mantiene el Spot Oficial 24/7 local si hay microcorte de red
    }
  }, []);

  useEffect(() => {
    void fetchTvPlaylist();
    const pollId = setInterval(() => {
      void fetchTvPlaylist();
    }, 60 * 1000);
    const clockId = setInterval(() => {
      setNowTickMs(Date.now());
    }, 30 * 1000);
    return () => {
      clearInterval(pollId);
      clearInterval(clockId);
    };
  }, [fetchTvPlaylist]);

  const activeNewsItems = React.useMemo(
    () => tvNewsItems.filter((item) => Date.parse(item.expiresAt) > nowTickMs),
    [tvNewsItems, nowTickMs]
  );

  const tvPlaylistSequence = React.useMemo<TvSequenceSlot[]>(() => {
    const seq: TvSequenceSlot[] = [];

    if (tvSpotUrl) {
      seq.push({
        slotKey: "spot-oficial",
        type: "spot",
        title: "Ituzaingó 24/7 • Nora IA",
        category: "Spot Oficial",
        url: tvSpotUrl,
      });
    }

    activeNewsItems.forEach((item) => {
      seq.push({
        slotKey: `news-${item.id}`,
        type: "news",
        title: item.title,
        category: item.category,
        url: item.publicUrl || item.url,
        expiresAt: item.expiresAt,
      });
    });

    seq.push({
      slotKey: "mega-983-yt",
      type: "youtube",
      title: "Mega 98.3 FM • Puro Rock Nacional En Vivo",
      category: "Mega 98.3 • YT",
      url: MEGA_983_YT_EMBED,
    });

    return seq;
  }, [activeNewsItems, tvSpotUrl]);

  const currentTvSlot = React.useMemo<TvSequenceSlot | null>(() => {
    if (tvPlaylistSequence.length === 0) return null;
    const exact = tvPlaylistSequence.find((s) => s.slotKey === activeSlotKey);
    if (exact) return exact;
    if (activeSlotKey.startsWith("news-")) {
      const anyNews = tvPlaylistSequence.find((s) => s.type === "news");
      if (anyNews) return anyNews;
    }
    return tvPlaylistSequence[0];
  }, [tvPlaylistSequence, activeSlotKey]);

  const tvRotationRef = useRef({
    mode,
    preferExternalLive,
    currentSlot: currentTvSlot,
    sequence: tvPlaylistSequence,
  });

  useEffect(() => {
    tvRotationRef.current = {
      mode,
      preferExternalLive,
      currentSlot: currentTvSlot,
      sequence: tvPlaylistSequence,
    };
  }, [mode, preferExternalLive, currentTvSlot, tvPlaylistSequence]);

  // Alterna automáticamente cada 30 minutos entre Spot Oficial 20s y Flash Informativo TV activo,
  // sin interrumpir nunca si el usuario eligió manualmente Mega 98.3 en YouTube.
  useEffect(() => {
    const alternateTimer = setInterval(() => {
      const state = tvRotationRef.current;
      if (state.mode !== "tv" || state.preferExternalLive) return;
      if (state.sequence.length === 0 || !state.currentSlot) return;

      if (state.currentSlot.type === "youtube") {
        return;
      }

      const firstSpot = state.sequence.find((s) => s.type === "spot");
      const firstNews = state.sequence.find((s) => s.type === "news");

      if (state.currentSlot.type === "spot" && firstNews) {
        setActiveSlotKey(firstNews.slotKey);
      } else if (state.currentSlot.type === "news" && firstSpot) {
        setActiveSlotKey(firstSpot.slotKey);
      }
    }, TV_ALTERNATE_INTERVAL_MS);

    return () => clearInterval(alternateTimer);
  }, [manualTvEpoch]);

  const handleSelectTvSource = (target: "spot" | "youtube" | "nora24h", newsItemId?: string) => {
    setMode("tv");
    setPreferExternalLive(false);
    if (target === "youtube") {
      setActiveSlotKey("mega-983-yt");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("nexativa-media-play", { detail: { source: "tv" } }));
      }
      return;
    }
    setManualTvEpoch((e) => e + 1);
    if (target === "nora24h") {
      void fetchTvPlaylist();
      if (newsItemId) {
        setActiveSlotKey(`news-${newsItemId}`);
      } else {
        const firstNews = tvPlaylistSequence.find((s) => s.type === "news");
        setActiveSlotKey(firstNews ? firstNews.slotKey : "spot-oficial");
      }
      return;
    }
    const spotSlot = tvPlaylistSequence.find((s) => s.type === "spot");
    setActiveSlotKey(spotSlot ? spotSlot.slotKey : "spot-oficial");
  };

  const handleNextTvSlot = () => {
    if (tvPlaylistSequence.length === 0) return;
    setMode("tv");
    setPreferExternalLive(false);
    setManualTvEpoch((e) => e + 1);
    const curIdx = Math.max(
      0,
      tvPlaylistSequence.findIndex((s) => s.slotKey === currentTvSlot?.slotKey)
    );
    const nextSlot = tvPlaylistSequence[(curIdx + 1) % tvPlaylistSequence.length];
    if (nextSlot) setActiveSlotKey(nextSlot.slotKey);
  };

  useEffect(() => {
    if (tvVideoRef.current) {
      tvVideoRef.current.muted = tvMuted;
      if (tvVideoRef.current.paused) {
        void tvVideoRef.current.play().catch(() => {});
      }
    }
  }, [currentTvSlot?.slotKey, tvMuted]);

  const handleToggleTvAudio = () => {
    const nextMuted = !tvMuted;
    setTvMuted(nextMuted);
    if (tvVideoRef.current) {
      tvVideoRef.current.muted = nextMuted;
      if (!nextMuted) {
        tvVideoRef.current.volume = 1;
        void tvVideoRef.current.play().catch(() => {});
      }
    }
    if (!nextMuted && typeof window !== "undefined") {
      // Pausa suavemente la Radio FM para que no se pisen los audios
      window.dispatchEvent(new CustomEvent("nexativa-media-play", { detail: { source: "tv" } }));
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsTvFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleToggleTvFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      const target = tvPlayerBoxRef.current || tvVideoRef.current;
      if (target?.requestFullscreen) {
        await target.requestFullscreen();
      }
    } catch {
      // Fallback silencioso si el navegador bloquea fullscreen sin gesto
    }
  };

  const handleTvSlotEnded = () => {
    if (currentTvSlot?.type === "news") {
      const newsSlots = tvPlaylistSequence.filter((slot) => slot.type === "news");
      if (newsSlots.length > 1) {
        const pos = newsSlots.findIndex((s) => s.slotKey === currentTvSlot.slotKey);
        const nextNews = newsSlots[(Math.max(0, pos) + 1) % newsSlots.length];
        if (nextNews) {
          setActiveSlotKey(nextNews.slotKey);
          return;
        }
      }
    }

    if (tvVideoRef.current) {
      tvVideoRef.current.currentTime = 0;
      void tvVideoRef.current.play().catch(() => {});
    }
  };

  const handleTvVideoError = () => {
    if (
      currentTvSlot?.type === "spot" &&
      tvSpotUrl !== "/media/Spot-20s-NexativaNews-NoraIA.webm"
    ) {
      setTvSpotUrl("/media/Spot-20s-NexativaNews-NoraIA.webm");
      return;
    }
    handleTvSlotEnded();
  };

  const toggleRadioPlay = () => {
    if (audioRef.current) {
      if (isRadioPlaying || isRadioBuffering) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
        setIsRadioPlaying(false);
        setIsRadioBuffering(false);
      } else {
        setIsRadioBuffering(true);
        if (radioUrl) {
          let actualUrl = radioUrl;
          // Auto-traducción para SonicPanel y widgets de radio comunes (ej: ohradio.cc/cp/widgets/player/dj/?p=9402)
          const sonicMatch = actualUrl.match(/https?:\/\/([^/]+)\/(?:cp\/)?widgets\/player\/dj\/\?p=([0-9]+)/i);
          if (sonicMatch) {
            actualUrl = `https://${sonicMatch[1]}/${sonicMatch[2]}/stream`;
          }

          const lowerUrl = actualUrl.toLowerCase();
          if (lowerUrl.includes("pistarincon") ||
            lowerUrl.includes("xn--pistarinconsoado")) {
            actualUrl = "https://miestacion.turadioonline.com.ar/8180/stream";
          }
          actualUrl = actualUrl.replace("http://", "https://");

          const cleanUrl = actualUrl.split('nocache=')[0].replace(/[?&]$/, '');
          const separator = cleanUrl.includes('?') ? '&' : '?';
          const freshUrl = `${cleanUrl}${separator}nocache=${Date.now()}`;
          audioRef.current.src = freshUrl;
        }
        audioRef.current.volume = 1.0;
        audioRef.current.load();

        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.error("Error al reproducir audio:", e);
            setIsRadioBuffering(false);
            setIsRadioPlaying(false);
          });
        }
      }
    }
  };

  useEffect(() => {
    if (mode === "tv" && audioRef.current && (isRadioPlaying || isRadioBuffering)) {
      audioRef.current.pause();
      setIsRadioPlaying(false);
      setIsRadioBuffering(false);
    }
  }, [mode, isRadioPlaying, isRadioBuffering]);

  useEffect(() => {
    const handleScroll = () => {
      if (!placeholderRef.current) return;
      const rect = placeholderRef.current.getBoundingClientRect();
      setIsFloating(rect.bottom < 0);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleVideoEnded = async () => {
    if (!activeVideo) return;
    try {
      console.log("Video finalizado, solicitando siguiente...");
      await fetch("/api/streaming/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: activeVideo.id }),
      });
    } catch (e) {
      console.error("Error al avanzar la cola:", e);
    }
  };

  // Función para disparar la emisión de un spot publicitario
  const triggerAdSpot = (spotsList?: any[]) => {
    const available = spotsList || adSpots;
    const activeSpots = available.filter(s => s.status === 'active');
    if (activeSpots.length === 0) return;

    // Seleccionar un spot activo al azar o en orden
    const spotToPlay = activeSpots[Math.floor(Math.random() * activeSpots.length)];
    setCurrentAdSpot(spotToPlay);
    setIsAdPlaying(true);
    console.log("🎬 Intercalando Pauta Publicitaria:", spotToPlay.title);
  };

  const handleAdEnded = () => {
    console.log("✅ Pauta Publicitaria finalizada. Retomando la señal en vivo.");
    setIsAdPlaying(false);
    setCurrentAdSpot(null);
  };

  // FETCH & REALTIME PARA CANAL DE VIVO Y PAUTAS
  useEffect(() => {
    let channel: any = null;
    let reconnectTimeout: NodeJS.Timeout;

    const fetchActiveVideoAndAds = async () => {
      // 1. Fetch Video de Vivo (playing, o fallback al primer queued disponible)
      const { data: playingVideo } = await supabase
        .from("video_queue")
        .select("*")
        .eq("status", "playing")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (playingVideo) {
        setActiveVideo(playingVideo);
      } else {
        const { data: queuedVideo } = await supabase
          .from("video_queue")
          .select("*")
          .eq("status", "queued")
          .order("position", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (queuedVideo) setActiveVideo(queuedVideo);
      }

      // 2. Fetch Radio Settings (URL, Nombre y Logo)
      const { data: settingsData } = await supabase
        .from("settings")
        .select("value")
        .eq("key", "radio_url")
        .maybeSingle();

      if (settingsData?.value) setRadioUrl(settingsData.value);

      const { data: radioNameData } = await supabase
        .from("settings")
        .select("value")
        .eq("key", "radio_name")
        .maybeSingle();
      if (radioNameData?.value) setRadioName(radioNameData.value);

      const { data: radioLogoData } = await supabase
        .from("settings")
        .select("value")
        .eq("key", "radio_logo")
        .maybeSingle();
      if (radioLogoData?.value) setRadioLogo(radioLogoData.value);

      // 3. Fetch Spots de Pauta Publicitaria Activos
      const { data: spots } = await supabase
        .from("ad_spots")
        .select("*")
        .eq("status", "active");

      if (spots) setAdSpots(spots);

      // 4. Fetch Configuración de Frecuencia y Token Manual
      const { data: adConfig } = await supabase
        .from("ad_settings")
        .select("*")
        .eq("partner_id", "cadena4")
        .maybeSingle();

      if (adConfig?.trigger_now_token && adConfig.trigger_now_token !== lastTriggerToken) {
        setLastTriggerToken(adConfig.trigger_now_token);
        if (spots && spots.length > 0) {
          triggerAdSpot(spots);
        }
      }

      setLoading(false);
    };

    fetchActiveVideoAndAds();

    const connectRealtime = () => {
      if (channel) supabase.removeChannel(channel);

      channel = supabase
        .channel("streaming_and_ads")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "video_queue" },
          () => fetchActiveVideoAndAds()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "ad_settings" },
          () => fetchActiveVideoAndAds()
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "ad_spots" },
          () => fetchActiveVideoAndAds()
        )
        .subscribe((status, err) => {
          if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || err) {
            clearTimeout(reconnectTimeout);
            reconnectTimeout = setTimeout(() => connectRealtime(), 3000);
          }
        });
    };

    connectRealtime();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchActiveVideoAndAds();
        connectRealtime();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    // TEMPORIZADOR DE CORTE AUTOMÁTICO DE PAUTA (Cada 15 minutos)
    const adInterval = setInterval(() => {
      console.log("⏰ Temporizador de Frecuencia de Pauta Activado");
      triggerAdSpot();
    }, 15 * 60 * 1000);

    return () => {
      clearInterval(adInterval);
      clearTimeout(reconnectTimeout);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (channel) supabase.removeChannel(channel);
    };
  }, [supabase, lastTriggerToken]);

  if (loading && !currentTvSlot) {
    return <div className="p-4 bg-gray-900 text-white text-center rounded-xl border border-white/10 w-full max-w-4xl mx-auto mt-8">Cargando transmisión en vivo...</div>;
  }

  const ytEmbed = activeVideo?.video_url ? getYouTubeEmbedUrl(activeVideo.video_url) : null;
  const twitchEmbed = activeVideo?.video_url ? getTwitchEmbedUrl(activeVideo.video_url) : null;
  const hasExternalLive = Boolean(ytEmbed || twitchEmbed || activeVideo?.video_url);
  const usePlaylistMode = mode === "tv" && Boolean(currentTvSlot) && !(preferExternalLive && hasExternalLive);

  if (!currentTvSlot && !activeVideo && !isAdPlaying && !radioUrl) {
    return <div className="p-4 bg-black/40 text-white/70 text-center rounded-xl border border-white/10 w-full max-w-4xl mx-auto mt-4 text-sm">Sin transmisiones cargadas aún. Podés pegar un enlace de YouTube o Twitch desde /admin.</div>;
  }

  const floatingClasses = isFloating
    ? "fixed bottom-20 left-4 w-[200px] sm:bottom-6 sm:left-6 sm:w-[300px] z-[60] shadow-2xl ring-1 ring-white/20 opacity-95 hover:opacity-100 scale-100 translate-y-0"
    : "relative w-full max-w-2xl mx-auto z-10 shadow-xl opacity-100 scale-100 translate-y-0";

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <div ref={placeholderRef} className="w-full h-px absolute -top-20" />

      {isFloating && showVideo && (
        <div className="w-full aspect-video rounded-xl bg-white/5 animate-pulse" />
      )}

      {showVideo ? (
        <div className={`transition-all duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] bg-black border border-white/10 rounded-xl overflow-hidden ${floatingClasses}`}>

          {!isFloating && (
            <div className="bg-black/75 border-b border-white/10 px-3.5 py-2.5 sm:px-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[var(--color-brand-accent)] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                  📺 Video TV & Streaming • Nexativa 24/7
                </span>
                <div className="flex items-center gap-1.5">
                  {hasExternalLive && currentTvSlot && (
                    <button
                      type="button"
                      onClick={() => setPreferExternalLive((v) => !v)}
                      className="rounded-md border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-200 hover:bg-white/20 transition cursor-pointer"
                    >
                      {preferExternalLive ? "📺 Volver a TV 24/7" : "🔴 Ver Vivo Externo"}
                    </button>
                  )}
                  {usePlaylistMode && (
                    <button
                      type="button"
                      onClick={handleToggleTvAudio}
                      className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 ${
                        tvMuted
                          ? "border-amber-400/50 bg-amber-400/20 text-amber-200 hover:bg-amber-400/30"
                          : "border-emerald-400/50 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35"
                      }`}
                    >
                      <span>{tvMuted ? "🔇 Activar Audio" : "🔊 Silenciar Audio"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Botones rápidos de cola TV: Spot 20s · Mega 98.3 (YT) · Nora 24h · Siguiente */}
              {!preferExternalLive && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectTvSource("spot")}
                    className={`rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      currentTvSlot?.type === "spot"
                        ? "border-[#e5b242] bg-[#e5b242] text-black shadow"
                        : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
                    }`}
                  >
                    Spot 20s
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTvSource("youtube")}
                    className={`rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      currentTvSlot?.type === "youtube"
                        ? "border-red-500 bg-red-600 text-white shadow"
                        : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
                    }`}
                  >
                    Mega 98.3 (YT)
                  </button>
                  {activeNewsItems.length > 0 ? (
                    activeNewsItems.map((item) => {
                      const isSelected = currentTvSlot?.slotKey === `news-${item.id}`;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTvSource("nora24h", item.id)}
                          title={`Flash Informativo TV: ${item.title}`}
                          className={`rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer max-w-[190px] truncate ${
                            isSelected
                              ? "border-emerald-400 bg-emerald-500 text-black shadow"
                              : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
                          }`}
                        >
                          🎬 {item.title}
                        </button>
                      );
                    })
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectTvSource("nora24h")}
                      className={`rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                        currentTvSlot?.type === "news"
                          ? "border-emerald-400 bg-emerald-500 text-black shadow"
                          : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/15"
                      }`}
                    >
                      Nora 24h
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNextTvSlot}
                    className="ml-auto rounded-md border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200 hover:bg-amber-400/20 transition cursor-pointer"
                  >
                    Siguiente ▶
                  </button>
                </div>
              )}
            </div>
          )}

          {isFloating && (
            <button
              onClick={() => setShowVideo(false)}
              className="absolute top-1 right-1 text-white hover:text-white bg-black/80 rounded-full w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center z-50 backdrop-blur-sm border border-white/20 shadow-lg text-xs"
              title="Cerrar reproductor"
            >
              ✖
            </button>
          )}

          <div className="flex flex-col relative group">

            {/* MARQUESINA INFORMATIVA SI HAY PAUTA PUBLICITARIA EN CURSO */}
            {isAdPlaying && (
              <div className="absolute top-0 left-0 w-full p-3 bg-gradient-to-r from-amber-600 via-amber-500 to-black z-50 flex items-center justify-between shadow-lg border-b border-amber-400/40 animate-fadeIn">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  <span className="text-black font-black text-xs uppercase tracking-widest">
                    PAUTA PUBLICITARIA • {currentAdSpot?.partner_id || "Cadena 4"}
                  </span>
                </div>
                <span className="text-[10px] text-black font-bold uppercase bg-white/30 px-2 py-0.5 rounded-full">
                  {currentAdSpot?.title || "Comercial Exclusivo"}
                </span>
              </div>
            )}

            <div className={`aspect-video w-full relative ${mode === "radio" ? "bg-gradient-to-br from-indigo-900 to-black" : "bg-black"}`}>

              {/* REPRODUCTOR DE PAUTA PUBLICITARIA SOBREPUESTO */}
              {isAdPlaying && currentAdSpot?.video_url ? (
                <video
                  ref={adVideoRef}
                  src={currentAdSpot.video_url}
                  autoPlay
                  controls
                  playsInline
                  onEnded={handleAdEnded}
                  className="w-full h-full object-contain bg-black z-40 relative"
                />
              ) : usePlaylistMode && currentTvSlot ? (
                <div ref={tvPlayerBoxRef} className="absolute inset-0 bg-black">
                  {currentTvSlot.type === "youtube" ? (
                    <iframe
                      key={`${currentTvSlot.slotKey}-${tvMuted ? "muted" : "sound"}`}
                      src={`${currentTvSlot.url}&mute=${tvMuted ? 1 : 0}`}
                      title={currentTvSlot.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      key={currentTvSlot.slotKey}
                      ref={tvVideoRef}
                      src={currentTvSlot.url}
                      autoPlay
                      muted={tvMuted}
                      loop={currentTvSlot.type === "spot" || (currentTvSlot.type === "news" && activeNewsItems.length <= 1)}
                      playsInline
                      onEnded={handleTvSlotEnded}
                      onError={handleTvVideoError}
                      className="w-full h-full object-cover"
                    />
                  )}

                  {/* Zócalo TV Sutil + Controles discretos en esquina inferior */}
                  <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 py-2 sm:px-4 sm:py-2.5 border-t border-white/10 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                            currentTvSlot.type === "youtube"
                              ? "bg-red-600 text-white"
                              : currentTvSlot.type === "news"
                                ? "bg-emerald-500 text-black"
                                : "bg-[#e5b242] text-black"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              currentTvSlot.type === "spot" ? "bg-black" : "bg-white animate-ping"
                            }`}
                          />
                          {currentTvSlot.type === "youtube"
                            ? "MEGA 98.3 (YT) • EN VIVO"
                            : currentTvSlot.type === "news"
                              ? `NORA PERIODISTA • ${currentTvSlot.category.toUpperCase()}`
                              : "SPOT OFICIAL • NEXATIVA & NORA IA 24/7"}
                        </span>
                        {currentTvSlot.expiresAt && (
                          <span className="rounded bg-black/70 border border-white/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                            Vigencia: {formatRemainingCountdown(currentTvSlot.expiresAt, nowTickMs)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] sm:text-xs font-semibold text-white/95 truncate drop-shadow">
                        {currentTvSlot.title}
                      </p>
                    </div>

                    <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleToggleTvAudio}
                        title={tvMuted ? "Activar audio" : "Silenciar audio"}
                        className={`rounded-md border px-2 py-1 text-[10px] font-bold backdrop-blur-md transition cursor-pointer ${
                          tvMuted
                            ? "border-amber-400/50 bg-black/70 text-amber-200 hover:bg-black/90"
                            : "border-emerald-400/50 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900/90"
                        }`}
                      >
                        {tvMuted ? "🔇 Audio" : "🔊 Silenciar"}
                      </button>
                      <button
                        type="button"
                        onClick={handleNextTvSlot}
                        title="Siguiente fuente en cola"
                        className="rounded-md border border-white/25 bg-black/70 px-2 py-1 text-[10px] font-bold text-white/90 backdrop-blur-md hover:bg-black/90 transition cursor-pointer"
                      >
                        Siguiente ▶
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleTvFullscreen()}
                        title={isTvFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
                        className="rounded-md border border-white/25 bg-black/70 px-2 py-1 text-[10px] font-bold text-white/90 backdrop-blur-md hover:bg-black/90 transition cursor-pointer"
                      >
                        {isTvFullscreen ? "🗗 Salir" : "⛶ Pantalla"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : mode === "tv" && ytEmbed ? (
                <iframe
                  src={ytEmbed}
                  title={activeVideo?.title || "YouTube Streaming En Vivo"}
                  className="absolute inset-0 w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : mode === "tv" && twitchEmbed ? (
                <iframe
                  src={twitchEmbed}
                  title={activeVideo?.title || "Twitch Streaming En Vivo"}
                  className="absolute inset-0 w-full h-full border-0"
                  allowFullScreen
                />
              ) : mode === "tv" && activeVideo?.video_url ? (
                <ReactPlayer
                  src={activeVideo.video_url}
                  className="absolute top-0 left-0"
                  width="100%"
                  height="100%"
                  playing={!isAdPlaying}
                  muted={false}
                  controls={true}
                  playsInline={true}
                  onPlay={() => {
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(new CustomEvent("nexativa-media-play", { detail: { source: "tv" } }));
                    }
                  }}
                  onEnded={handleVideoEnded}
                  config={PLAYER_CONFIG}
                />
              ) : mode === "radio" && radioUrl ? (
                <>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pb-8 z-10 bg-[#0a0a0a]">
                    <div className="w-32 h-32 sm:w-48 sm:h-48 rounded-2xl flex items-center justify-center mb-6 relative shadow-[0_0_40px_rgba(200,150,100,0.15)] bg-gradient-to-br from-[#1e1b4b] via-[#0f172a] to-black p-4 border border-white/10">
                      {radioLogo ? (
                        <img src={radioLogo} alt={radioName} className="w-full h-full object-contain drop-shadow-xl rounded-xl" />
                      ) : (radioUrl && (radioUrl.includes("pistarincon") || radioUrl.includes("xn--pistarinconsoado"))) ? (
                        <img src="https://xn--pistarinconsoado-jub.com.ar/assets/logo.png" alt="Rincón Soñado" className="w-full h-full object-contain drop-shadow-xl" />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center">
                          <span className="text-4xl sm:text-6xl mb-2 animate-bounce">📻</span>
                          <span className="text-xs font-black uppercase tracking-wider text-[var(--color-brand-accent)]">ON AIR</span>
                        </div>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 uppercase tracking-widest drop-shadow-lg text-center px-4">
                      {isRadioBuffering ? "Conectando señal..." : isRadioPlaying ? (radioName || "Radio en Vivo") : "Transmisión Pausada"}
                    </h3>

                    {isRadioPlaying && !isRadioBuffering && (
                      <div className="flex items-end gap-1.5 h-6 opacity-80 mb-4">
                        <span className="w-1.5 sm:w-2 bg-[#cf9e6e] animate-[pulse_1s_ease-in-out_infinite]" style={{ height: '30%' }}></span>
                        <span className="w-1.5 sm:w-2 bg-[#e8be92] animate-[pulse_1.2s_ease-in-out_infinite]" style={{ height: '80%' }}></span>
                        <span className="w-1.5 sm:w-2 bg-[#ffdca8] animate-[pulse_0.8s_ease-in-out_infinite]" style={{ height: '50%' }}></span>
                        <span className="w-1.5 sm:w-2 bg-[#e8be92] animate-[pulse_1.1s_ease-in-out_infinite]" style={{ height: '100%' }}></span>
                        <span className="w-1.5 sm:w-2 bg-[#cf9e6e] animate-[pulse_0.9s_ease-in-out_infinite]" style={{ height: '60%' }}></span>
                      </div>
                    )}

                    <button
                      onClick={toggleRadioPlay}
                      className="mt-2 bg-[#cf9e6e] hover:bg-[#ffdca8] text-black rounded-full w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shadow-[0_0_20px_rgba(207,158,110,0.4)] hover:shadow-[0_0_30px_rgba(255,220,168,0.6)] transition-all transform hover:scale-105"
                      disabled={isRadioBuffering}
                    >
                      {isRadioBuffering ? (
                        <svg className="animate-spin w-6 h-6 sm:w-8 sm:h-8 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                      ) : isRadioPlaying ? (
                        <svg className="w-6 h-6 sm:w-8 sm:h-8" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                      ) : (
                        <svg className="w-6 h-6 sm:w-8 sm:h-8 ml-1" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50 bg-gray-900">
                  <span className="text-4xl mb-3">{mode === "tv" ? "📺" : "📻"}</span>
                  <p>{mode === "tv" ? "Formato de video no soportado" : "Radio no disponible"}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={`flex flex-col items-center justify-center p-2 sm:p-3 bg-black/80 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md transition-all duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] ${isFloating ? 'fixed bottom-20 left-4 sm:bottom-6 sm:left-6 w-auto z-[60]' : 'w-full max-w-2xl mx-auto'}`}>
          <p className="text-gray-400 text-[10px] mb-1.5 hidden md:block">Transmisión minimizada</p>
          <button
            onClick={() => setShowVideo(true)}
            className="bg-[var(--color-brand-accent)] text-black text-xs sm:text-sm font-bold px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg shadow-lg hover:scale-105 transition-transform flex items-center gap-1.5 sm:gap-2"
          >
            ▶ En Vivo
          </button>
        </div>
      )}
    </div>
  );
}
