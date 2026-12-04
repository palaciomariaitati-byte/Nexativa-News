"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  MessageCircle,
  Newspaper,
  QrCode,
  Radio,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Store,
  Tv,
  Users,
  X,
} from "lucide-react";
import type { MarketStore } from "@/lib/market/types";
import { getStoreOriginInfo } from "@/lib/market/types";
import StoreQrCard from "@/components/Market/StoreQrCard";
import NexoraInstitutionalFooter from "@/components/Footer/NexoraInstitutionalFooter";

type AdminPanelId = "market" | "oficios" | "alquileres" | "editorial" | "whatsapp";

interface VerticalRecord {
  id: string;
  vertical: string;
  title: string;
  contact_name: string;
  whatsapp: string;
  zone: string;
  price?: string | null;
  description?: string | null;
  status?: string;
}

interface GroupSlot {
  jid: string;
  inviteUrl: string;
  label: string;
}

export default function UnifiedAdminCopilotDashboard({ role }: { role: string }) {
  const [activePanel, setActivePanel] = useState<AdminPanelId>("market");
  const [copilotQuery, setCopilotQuery] = useState("");
  const [copilotReply, setCopilotReply] = useState(
    "¡Hola! Soy Nora Copiloto. Elegí uno de los 5 paneles operativos o escribime qué querés gestionar hoy."
  );

  // Panel 1: Tiendas y Nora Market
  const [stores, setStores] = useState<MarketStore[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [qrStore, setQrStore] = useState<MarketStore | null>(null);

  // Panel 2 & 3: Verticales (Oficios y Alquileres)
  const [oficios, setOficios] = useState<VerticalRecord[]>([]);
  const [alquileres, setAlquileres] = useState<VerticalRecord[]>([]);
  const [counts, setCounts] = useState({ jobProfiles: 0, directoryBusinesses: 0, properties: 0 });
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Panel 4: Videos En Vivo (YouTube / Twitch / Stream) y Radio FM Cadena 4
  const [liveVideos, setLiveVideos] = useState<Array<{ id: string; title: string; video_url: string; type: string; status: string }>>([]);
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [publishingVideo, setPublishingVideo] = useState(false);
  const [radioStreamUrl, setRadioStreamUrl] = useState("https://ohradio.cc/cp/widgets/player/dj/?p=9402");
  const [radioStationName, setRadioStationName] = useState("Cadena 4 • FM En Vivo");
  const [savingRadio, setSavingRadio] = useState(false);
  const [syncingCadena4, setSyncingCadena4] = useState(false);
  const [cadena4SyncMsg, setCadena4SyncMsg] = useState<string | null>(null);

  // Panel 5: Worker WA y Grupos
  const workerUrl = (process.env.NEXT_PUBLIC_NORA_WORKER_URL || "").replace(/\/+$/, "");
  const [workerStatus, setWorkerStatus] = useState<"unknown" | "online" | "offline">("unknown");
  const [workerInfo, setWorkerInfo] = useState<string>("Sin verificar");
  const [groupsConfig, setGroupsConfig] = useState<Record<string, GroupSlot>>({
    market: { jid: "", inviteUrl: "", label: "Nora Market Ituzaingó" },
    oficios: { jid: "", inviteUrl: "", label: "Oficios y Empleos Ituzaingó" },
    alquileres: { jid: "", inviteUrl: "", label: "Alquileres Verificados Ituzaingó" },
  });
  const [savingGroups, setSavingGroups] = useState(false);

  const handleSyncCadena4 = async () => {
    setSyncingCadena4(true);
    setCadena4SyncMsg(null);
    try {
      const res = await fetch("/api/news/sync-cadena4", { method: "POST" });
      const data = await res.json();
      if (data?.ok) {
        const msg = `✅ ${data.message}`;
        setCadena4SyncMsg(msg);
        setCopilotReply(msg);
      } else {
        const msg = `⚠️ ${data?.message || "No se pudo sincronizar Cadena 4 en este momento."}`;
        setCadena4SyncMsg(msg);
        setCopilotReply(msg);
      }
    } catch {
      setCadena4SyncMsg("⚠️ Error de conexión al intentar sincronizar www.cadena4.com.ar.");
    } finally {
      setSyncingCadena4(false);
    }
  };

  const loadStores = async () => {
    setLoadingStores(true);
    try {
      const res = await fetch("/api/admin/market-stores", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.stores)) setStores(data.stores);
      }
    } catch {}
    setLoadingStores(false);
  };

  const loadVerticales = async () => {
    try {
      const res = await fetch("/api/admin/verticales", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.ok) {
          setOficios(data.oficios || []);
          setAlquileres(data.alquileres || []);
          if (data.counts) setCounts(data.counts);
          if (data.groupsConfig) setGroupsConfig(data.groupsConfig);
        }
      }
    } catch {}
  };

  const checkWorkerStatus = async () => {
    if (!workerUrl) {
      setWorkerStatus("offline");
      setWorkerInfo("Configurá NEXT_PUBLIC_NORA_WORKER_URL para ver el estado en vivo.");
      return;
    }
    try {
      const res = await fetch(`${workerUrl}/health`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        setWorkerStatus("online");
        setWorkerInfo(data.status ? `Conectado (${data.status})` : "Worker WA en línea");
      } else {
        setWorkerStatus("offline");
        setWorkerInfo(`Respuesta HTTP ${res.status}`);
      }
    } catch {
      setWorkerStatus("offline");
      setWorkerInfo("No se pudo conectar al worker-wa");
    }
  };

  const loadLiveVideos = async () => {
    try {
      const res = await fetch("/api/admin/streaming", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.videos)) setLiveVideos(data.videos);
        if (data.radioUrl) setRadioStreamUrl(data.radioUrl);
        if (data.radioName) setRadioStationName(data.radioName);
      }
    } catch {}
  };

  const handleSaveRadioSignal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRadio(true);
    try {
      const res = await fetch("/api/admin/streaming", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_radio",
          radioUrl: radioStreamUrl.trim(),
          radioName: radioStationName.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setCopilotReply("✅ Señal oficial de Radio FM Cadena 4 guardada en la base de datos.");
      } else {
        setCopilotReply(`⚠️ ${data.error || "No se pudo guardar la señal de radio."}`);
      }
    } catch {}
    setSavingRadio(false);
  };

  const handlePublishLiveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoTitle.trim() || !videoUrl.trim()) return;
    setPublishingVideo(true);
    try {
      const res = await fetch("/api/admin/streaming", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish_live",
          title: videoTitle.trim(),
          video_url: videoUrl.trim(),
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setVideoTitle("");
        setVideoUrl("");
        setCopilotReply("✅ Video publicado en vivo en la portada (YouTube / Twitch / Stream).");
        await loadLiveVideos();
      } else {
        setCopilotReply(`⚠️ ${data.error || "No se pudo publicar el video."}`);
      }
    } catch {}
    setPublishingVideo(false);
  };

  const handleVideoAction = async (action: "set_playing" | "delete", id: string) => {
    await fetch("/api/admin/streaming", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, id }),
    });
    await loadLiveVideos();
  };

  useEffect(() => {
    loadStores();
    loadVerticales();
    loadLiveVideos();
  }, []);

  useEffect(() => {
    if (activePanel === "whatsapp") {
      checkWorkerStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePanel]);

  const handleCopilotCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const q = copilotQuery.trim().toLowerCase();
    if (!q) return;

    if (/(tienda|market|qr|vendedor|secundaria|catalogo|catálogo|shop)/.test(q)) {
      setActivePanel("market");
      setCopilotReply(
        "Listo, te abrí el panel de Tiendas y Nora Market. Desde acá podés descargar el QR en PNG, revisar tiendas WA/Portal o entrar al gestor completo."
      );
    } else if (/(oficio|empleo|trabajo|guia|guía|prestador|cv)/.test(q)) {
      setActivePanel("oficios");
      setCopilotReply(
        "Te abrí Oficios y Empleos. Podés sincronizar registros entrantes de WhatsApp directo a /guia y /empleos."
      );
    } else if (/(alquiler|inmueble|cabana|cabaña|propiedad|temporario)/.test(q)) {
      setActivePanel("alquileres");
      setCopilotReply(
        "Te abrí Alquileres Temporarios y Permanentes para aprobar y sincronizar propiedades hacia /guia/inmuebles."
      );
    } else if (/(noticia|radio|tv|streaming|sponsor|auspiciante|banner|publicidad|flash)/.test(q)) {
      setActivePanel("editorial");
      setCopilotReply(
        "Te abrí Noticias, Radio & Auspiciantes con accesos directos a redacción, flashes, streaming y banners."
      );
    } else if (/(whatsapp|grupo|worker|salida|difusion|difusión)/.test(q)) {
      setActivePanel("whatsapp");
      setCopilotReply(
        "Te abrí Salidas y Grupos WhatsApp para revisar el estado de worker-wa y asignar los grupos de market, oficios y alquileres."
      );
    } else {
      setCopilotReply(
        "Elegí cualquiera de los 5 atajos operativos de abajo para abrir únicamente el módulo que necesitás sin sobrecargar la pantalla."
      );
    }
    setCopilotQuery("");
  };

  const handleSyncVertical = async (action: "sync_oficio" | "sync_alquiler", item: VerticalRecord) => {
    setSyncingId(item.id);
    try {
      const res = await fetch("/api/admin/verticales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, item }),
      });
      const data = await res.json();
      if (data.ok) {
        setCopilotReply(`✅ ${data.message}`);
        await loadVerticales();
      }
    } catch {}
    setSyncingId(null);
  };

  const handleSaveGroups = async () => {
    setSavingGroups(true);
    try {
      const res = await fetch("/api/admin/verticales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save_groups", groupsConfig }),
      });
      const data = await res.json();
      if (data.ok) {
        setCopilotReply("✅ Asignación de grupos WhatsApp guardada correctamente.");
      }
    } catch {}
    setSavingGroups(false);
  };

  const NAV_SHORTCUTS: Array<{
    id: AdminPanelId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "market",
      label: "Tiendas y Nora Market",
      subtitle: `${stores.length} activas • QR PNG`,
      icon: <Store className="w-4 h-4" />,
    },
    {
      id: "oficios",
      label: "Oficios y Empleos",
      subtitle: `${counts.directoryBusinesses + counts.jobProfiles} en portal`,
      icon: <Briefcase className="w-4 h-4" />,
    },
    {
      id: "alquileres",
      label: "Alquileres",
      subtitle: `${counts.properties} propiedades`,
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: "editorial",
      label: "Noticias, Radio & Sponsors",
      subtitle: "Redacción y En Vivo",
      icon: <Newspaper className="w-4 h-4" />,
    },
    {
      id: "whatsapp",
      label: "Salidas y Grupos WA",
      subtitle: "worker-wa y difusión",
      icon: <MessageCircle className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabecera Guiada por Nora Copiloto */}
      <section className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#0f1722] via-[#0c131d] to-[#0a0f16] p-5 sm:p-7 shadow-2xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-[#e5b242] to-cyan-400 shrink-0">
              <img
                src="/avatarNora.png?v=3"
                alt="Nora Copiloto"
                className="w-full h-full object-cover object-top rounded-full border-2 border-[#0c131d]"
              />
              <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-[#0c131d]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#e5b242]">
                  Nora Copiloto • Consola Unificada
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300 uppercase">
                  {role}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-white mt-0.5">
                Centro de Comando Nexativa News
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">{copilotReply}</p>
            </div>
          </div>
        </div>

        {/* Barra de Comando Natural */}
        <form onSubmit={handleCopilotCommand} className="relative">
          <Sparkles className="w-4 h-4 text-[#e5b242] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={copilotQuery}
            onChange={(e) => setCopilotQuery(e.target.value)}
            placeholder="Pedile a Nora qué panel abrir (ej: tiendas, alquileres, oficios, radio, grupos whatsapp)..."
            className="w-full rounded-2xl bg-black/45 border border-white/15 pl-11 pr-12 py-3 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-[#e5b242]"
          />
          <button
            type="submit"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 transition cursor-pointer"
            aria-label="Ejecutar comando"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        {/* 5 Atajos Operativos Limpios (muestran 1 solo panel a la vez) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {NAV_SHORTCUTS.map((tab) => {
            const active = activePanel === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivePanel(tab.id)}
                className={`p-3.5 rounded-2xl border text-left transition flex items-center sm:flex-col sm:items-start gap-2.5 cursor-pointer ${
                  active
                    ? "bg-[#e5b242] text-slate-950 border-[#e5b242] shadow-lg shadow-amber-500/20"
                    : "bg-white/5 hover:bg-white/10 text-slate-200 border-white/10"
                }`}
              >
                <div className={active ? "text-slate-950" : "text-[#e5b242]"}>{tab.icon}</div>
                <div className="min-w-0">
                  <span className="font-bold text-xs block truncate">{tab.label}</span>
                  <span className={`text-[10px] block truncate ${active ? "text-slate-900/80" : "text-slate-400"}`}>
                    {tab.subtitle}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* PANEL 1: TIENDAS Y NORA MARKET */}
      {activePanel === "market" && (
        <section className="rounded-2xl border border-white/10 bg-[#0d131c] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">
                Tiendas y Nora Market (Portal + WhatsApp)
              </h2>
              <p className="text-xs text-slate-400">
                Gestión unificada sin requisito de CUIT/CUIL, QR descargable en PNG y tiendas secundarias por WhatsApp.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadStores}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingStores ? "animate-spin" : ""}`} />
                <span>Actualizar</span>
              </button>
              <Link
                href="/admin/store"
                className="px-4 py-2 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition"
              >
                <span>Abrir Gestor Completo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {stores.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No hay tiendas cargadas todavía. Creá la primera desde el Gestor Completo o sincronizá desde Nora Market.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stores.slice(0, 9).map((st) => {
                const origin = getStoreOriginInfo(st.source_origin);
                return (
                  <div
                    key={st.id}
                    className="rounded-xl border border-white/10 bg-black/30 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            origin.isPortal
                              ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                              : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                          }`}
                        >
                          {origin.label}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {st.listings?.length || st.approved_count} ítems
                        </span>
                      </div>
                      <h3 className="font-bold text-white text-sm truncate">{st.name}</h3>
                      <p className="text-[11px] font-mono text-slate-400 truncate">/tienda/{st.slug}</p>
                      {st.phone_normalized && (
                        <p className="text-[11px] text-emerald-400 font-mono mt-1">
                          WA: {st.phone_normalized}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setQrStore(st)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 hover:text-black text-amber-300 border border-amber-500/40 text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR PNG</span>
                      </button>
                      <Link
                        href={`/tienda/${st.slug}`}
                        target="_blank"
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold text-center transition"
                      >
                        Ver Tienda
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* PANEL 2: OFICIOS Y EMPLEOS */}
      {activePanel === "oficios" && (
        <section className="rounded-2xl border border-white/10 bg-[#0d131c] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">
                Oficios y Empleos (Sincronización WhatsApp → /guia y /empleos)
              </h2>
              <p className="text-xs text-slate-400">
                Activos hoy en portal: {counts.directoryBusinesses} comercios en Guía y {counts.jobProfiles} prestadores en Empleos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/jobs"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider transition"
              >
                Panel Empleos
              </Link>
              <Link
                href="/guia"
                target="_blank"
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Ver /guia
              </Link>
            </div>
          </div>

          {oficios.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-black/25 p-6 text-center text-xs text-slate-400">
              No hay nuevos registros pendientes en <span className="font-mono text-slate-300">verticales_registros</span> para Oficios. Cuando entren por WhatsApp aparecerán aquí para publicar en 1 clic.
            </div>
          ) : (
            <div className="space-y-3">
              {oficios.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-black/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="font-bold text-sm text-white">
                      {item.contact_name} — <span className="text-emerald-400">{item.title}</span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      {item.zone} • WA: {item.whatsapp || "Sin teléfono"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={syncingId === item.id}
                    onClick={() => handleSyncVertical("sync_oficio", item)}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase cursor-pointer shrink-0"
                  >
                    {syncingId === item.id ? "Sincronizando..." : "Publicar en /guia"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PANEL 3: ALQUILERES TEMPORARIOS Y PERMANENTES */}
      {activePanel === "alquileres" && (
        <section className="rounded-2xl border border-white/10 bg-[#0d131c] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">
                Alquileres Temporarios y Permanentes (WhatsApp → /guia/inmuebles)
              </h2>
              <p className="text-xs text-slate-400">
                Propiedades actualmente activas en el portal: {counts.properties}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/admin/inmuebles"
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-black text-xs uppercase tracking-wider transition"
              >
                Panel Inmuebles
              </Link>
              <Link
                href="/guia/inmuebles"
                target="_blank"
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition"
              >
                Ver /guia/inmuebles
              </Link>
            </div>
          </div>

          {alquileres.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-black/25 p-6 text-center text-xs text-slate-400">
              No hay propiedades nuevas pendientes en <span className="font-mono text-slate-300">verticales_registros</span>.
            </div>
          ) : (
            <div className="space-y-3">
              {alquileres.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-black/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <h3 className="font-bold text-sm text-white">{item.title}</h3>
                    <p className="text-xs text-slate-400">
                      {item.contact_name} • {item.zone} {item.price ? `• ${item.price}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={syncingId === item.id}
                    onClick={() => handleSyncVertical("sync_alquiler", item)}
                    className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-slate-950 font-bold text-xs uppercase cursor-pointer shrink-0"
                  >
                    {syncingId === item.id ? "Sincronizando..." : "Publicar en /guia/inmuebles"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* PANEL 4: NOTICIAS, RADIO & AUSPICIANTES */}
      {activePanel === "editorial" && (
        <section className="rounded-2xl border border-white/10 bg-[#0d131c] p-5 sm:p-6 space-y-6">
          <div className="border-b border-white/10 pb-4">
            <h2 className="text-lg font-serif font-bold text-white">
              Noticias, Radio FM, Videos TV & Auspiciantes
            </h2>
            <p className="text-xs text-slate-400">
              Publicá enlaces de YouTube, Twitch o streams en vivo al instante y accedé a redacción, flashes y sponsors.
            </p>
          </div>

          {/* Sincronización de Noticias de Cadena 4 */}
          <div className="rounded-2xl border border-red-500/35 bg-black/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-black uppercase tracking-wider">
                  CADENA 4
                </span>
                <h3 className="font-bold text-sm text-white">
                  Sincronizar Noticias desde www.cadena4.com.ar
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                Importa automáticamente las últimas notas locales de Cadena 4 evitando duplicados.
              </p>
              {cadena4SyncMsg && (
                <p className="text-xs font-semibold text-amber-300 pt-1">{cadena4SyncMsg}</p>
              )}
            </div>
            <button
              type="button"
              onClick={handleSyncCadena4}
              disabled={syncingCadena4}
              className="shrink-0 min-h-[44px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider transition cursor-pointer shadow"
            >
              {syncingCadena4 ? "Sincronizando..." : "Sincronizar Cadena 4 ahora"}
            </button>
          </div>

          {/* Configuración Rápida de Señal Radio FM Cadena 4 */}
          <div className="rounded-2xl border border-amber-500/30 bg-black/35 p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#e5b242]" />
              <h3 className="font-bold text-sm text-white">
                Señal Oficial Radio FM Cadena 4 (Editable)
              </h3>
            </div>
            <form onSubmit={handleSaveRadioSignal} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={radioStationName}
                onChange={(e) => setRadioStationName(e.target.value)}
                placeholder="Nombre de la emisora"
                className="md:col-span-4 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#e5b242]"
              />
              <input
                type="url"
                required
                value={radioStreamUrl}
                onChange={(e) => setRadioStreamUrl(e.target.value)}
                placeholder="https://ohradio.cc/cp/widgets/player/dj/?p=9402"
                className="md:col-span-5 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#e5b242]"
              />
              <button
                type="submit"
                disabled={savingRadio}
                className="md:col-span-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider py-2.5 px-4 transition cursor-pointer"
              >
                {savingRadio ? "Guardando..." : "Guardar Señal FM"}
              </button>
            </form>
          </div>

          {/* Publicador Rápido de Videos YouTube / Twitch / Streams */}
          <div className="rounded-2xl border border-cyan-500/30 bg-black/35 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tv className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-sm text-white">
                  Publicar Video En Vivo (YouTube, Twitch o Stream)
                </h3>
              </div>
              <Link
                href="/admin/streaming"
                className="text-[11px] font-bold text-cyan-400 hover:underline"
              >
                Gestor Avanzado & Pautas →
              </Link>
            </div>

            <form onSubmit={handlePublishLiveVideo} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Título (ej: Cadena 4 En Vivo • Programa Especial)"
                className="md:col-span-4 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#e5b242]"
              />
              <input
                type="url"
                required
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... o https://www.twitch.tv/..."
                className="md:col-span-5 rounded-xl bg-black/50 border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#e5b242]"
              />
              <button
                type="submit"
                disabled={publishingVideo}
                className="md:col-span-3 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider py-2.5 px-4 transition cursor-pointer"
              >
                {publishingVideo ? "Publicando..." : "Publicar En Vivo"}
              </button>
            </form>

            {liveVideos.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                {liveVideos.slice(0, 5).map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 text-xs bg-white/5 rounded-xl px-3 py-2 border border-white/10"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                          v.status === "playing"
                            ? "bg-red-500/20 text-red-300 border border-red-500/40"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {v.status === "playing" ? "● AL AIRE" : v.type}
                      </span>
                      <span className="font-bold text-white truncate max-w-[220px] sm:max-w-xs">
                        {v.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {v.status !== "playing" && (
                        <button
                          type="button"
                          onClick={() => handleVideoAction("set_playing", v.id)}
                          className="text-emerald-400 hover:text-emerald-300 font-bold uppercase text-[10px] cursor-pointer"
                        >
                          Poner al Aire
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleVideoAction("delete", v.id)}
                        className="text-red-400 hover:text-red-300 font-bold uppercase text-[10px] cursor-pointer"
                      >
                        Borrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Link
              href="/admin/news/editor"
              className="p-4 rounded-xl border border-white/10 bg-black/30 hover:border-[#e5b242] transition space-y-1.5"
            >
              <Newspaper className="w-5 h-5 text-[#e5b242]" />
              <h3 className="font-bold text-sm text-white">Publicar Noticia</h3>
              <p className="text-xs text-slate-400">Editor rápido de notas y portada.</p>
            </Link>

            <Link
              href="/admin/news/flashes"
              className="p-4 rounded-xl border border-white/10 bg-black/30 hover:border-red-400 transition space-y-1.5"
            >
              <Radio className="w-5 h-5 text-red-400" />
              <h3 className="font-bold text-sm text-white">Flashes Última Hora</h3>
              <p className="text-xs text-slate-400">Cinta informativa en portada.</p>
            </Link>

            <Link
              href="/admin/streaming"
              className="p-4 rounded-xl border border-white/10 bg-black/30 hover:border-cyan-400 transition space-y-1.5"
            >
              <Tv className="w-5 h-5 text-cyan-400" />
              <h3 className="font-bold text-sm text-white">Streaming TV & Radio</h3>
              <p className="text-xs text-slate-400">Cola de videos y Cadena 4 en vivo.</p>
            </Link>

            <Link
              href="/admin/sponsors"
              className="p-4 rounded-xl border border-white/10 bg-black/30 hover:border-amber-400 transition space-y-1.5"
            >
              <Megaphone className="w-5 h-5 text-amber-400" />
              <h3 className="font-bold text-sm text-white">Auspiciantes & Banners</h3>
              <p className="text-xs text-slate-400">Gestión de patrocinadores locales.</p>
            </Link>

            <Link
              href="/admin/settings"
              className="p-4 rounded-xl border border-white/10 bg-black/30 hover:border-emerald-400 transition space-y-1.5"
            >
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-sm text-white">Configuración Radio FM</h3>
              <p className="text-xs text-slate-400">URL de stream, nombre y logo FM.</p>
            </Link>
          </div>
        </section>
      )}

      {/* PANEL 5: SALIDAS Y GRUPOS WHATSAPP */}
      {activePanel === "whatsapp" && (
        <section className="rounded-2xl border border-white/10 bg-[#0d131c] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="text-lg font-serif font-bold text-white">
                Salidas y Grupos WhatsApp (`worker-wa`)
              </h2>
              <p className="text-xs text-slate-400">
                Estado en vivo del worker y asignación de grupos para market, oficios y alquileres.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border ${
                  workerStatus === "online"
                    ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                    : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                }`}
              >
                {workerStatus === "online" ? "● Worker Online" : "○ " + workerInfo}
              </span>
              <button
                type="button"
                onClick={checkWorkerStatus}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 cursor-pointer"
                title="Reverificar worker-wa"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(["market", "oficios", "alquileres"] as const).map((key) => {
              const slot = groupsConfig[key] || { jid: "", inviteUrl: "", label: key };
              return (
                <div key={key} className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <h3 className="font-bold text-sm text-white uppercase tracking-wider">{key}</h3>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                      Nombre del Grupo
                    </label>
                    <input
                      type="text"
                      value={slot.label}
                      onChange={(e) =>
                        setGroupsConfig({
                          ...groupsConfig,
                          [key]: { ...slot, label: e.target.value },
                        })
                      }
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#e5b242]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                      JID del Grupo (@g.us)
                    </label>
                    <input
                      type="text"
                      value={slot.jid}
                      onChange={(e) =>
                        setGroupsConfig({
                          ...groupsConfig,
                          [key]: { ...slot, jid: e.target.value },
                        })
                      }
                      placeholder="120363...@g.us"
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#e5b242]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                      Enlace de Invitación / Difusión
                    </label>
                    <input
                      type="url"
                      value={slot.inviteUrl}
                      onChange={(e) =>
                        setGroupsConfig({
                          ...groupsConfig,
                          [key]: { ...slot, inviteUrl: e.target.value },
                        })
                      }
                      placeholder="https://chat.whatsapp.com/..."
                      className="w-full rounded-lg bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#e5b242]"
                    />
                  </div>

                  <div className="pt-1 flex gap-2">
                    <a
                      href={
                        slot.inviteUrl ||
                        `https://wa.me/5493786611250?text=${encodeURIComponent(`Difusión ${slot.label}`)}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-xs font-bold text-center transition"
                    >
                      Abrir / Difundir
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={savingGroups}
              onClick={handleSaveGroups}
              className="px-5 py-2.5 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingGroups ? "Guardando..." : "Guardar Grupos WhatsApp"}</span>
            </button>
          </div>
        </section>
      )}

      {/* Modal QR PNG */}
      {qrStore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-sm w-full bg-[#0f141b] border border-amber-500/30 rounded-3xl p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setQrStore(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
            <StoreQrCard
              storeUrl={qrStore.store_url}
              storeName={qrStore.name}
              slug={qrStore.slug}
              initialQrDataUrl={qrStore.qr_data_url}
            />
          </div>
        </div>
      )}

      <NexoraInstitutionalFooter compact />
    </div>
  );
}
