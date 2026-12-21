"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Share2,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Plus,
  CheckCircle2,
  MessageCircle,
  Store,
} from "lucide-react";
import { WHATSAPP_CHANNEL_URL } from "@/lib/holidayTheme";

const CANVAS_W = 1080;
const CANVAS_H = 1920;

interface TemplateDef {
  id: string;
  name: string;
  tagline: string;
  bgStops: [string, string, string];
  accent: string;
  badgeBg: string;
  badgeText: string;
  defaultHeadline: string;
  defaultSubline: string;
  defaultFooter: string;
}

const TEMPLATES: TemplateDef[] = [
  {
    id: "vidriera-local",
    name: "Vidriera Local",
    tagline: "Ideal para comercios y emprendedores",
    bgStops: ["#4a0d16", "#162c22", "#090f14"],
    accent: "#facc15",
    badgeBg: "#991b1b",
    badgeText: "HORARIOS Y PROMOS NAVIDEÑAS",
    defaultHeadline: "¡Felices Fiestas!",
    defaultSubline: "Te esperamos con promos especiales y regalos pensados para vos.",
    defaultFooter: "Tu Comercio · Ituzaingó, Corrientes",
  },
  {
    id: "brindis-ituzaingo",
    name: "Brindis Ituzaingó",
    tagline: "Cálido, elegante y costero",
    bgStops: ["#0d2238", "#10302a", "#1f1509"],
    accent: "#fde047",
    badgeBg: "#065f46",
    badgeText: "NAVIDAD EN ITUZAINGÓ",
    defaultHeadline: "Brindemos Juntos",
    defaultSubline: "Que la paz, la salud y la alegría iluminen cada hogar de nuestra ciudad.",
    defaultFooter: "Con cariño · Familia / Equipo",
  },
  {
    id: "promo-express",
    name: "Promo Express",
    tagline: "Alto impacto para ofertas 24hs",
    bgStops: ["#7f1d1d", "#450a0a", "#170b0b"],
    accent: "#fef08a",
    badgeBg: "#d97706",
    badgeText: "OFERTA ESPECIAL FIESTAS",
    defaultHeadline: "20% OFF NAVIDAD",
    defaultSubline: "Encargá hoy por WhatsApp y asegurá tu regalo antes del brindis.",
    defaultFooter: "WhatsApp: 3786-000000 · Envíos en el día",
  },
  {
    id: "saludo-clasico",
    name: "Saludo Clásico",
    tagline: "Atardecer dorado y pino nocturno",
    bgStops: ["#1a1408", "#10261d", "#070b0f"],
    accent: "#e6b84c",
    badgeBg: "#78350f",
    badgeText: "FELIZ NAVIDAD 2026",
    defaultHeadline: "Paz y Prosperidad",
    defaultSubline: "Gracias por acompañarnos durante todo el año. ¡Felices Fiestas!",
    defaultFooter: "Nexativa News · Comunidad Ituzaingó",
  },
];

interface StickerDef {
  id: string;
  label: string;
  emoji: string;
}

const STICKER_PALETTE: StickerDef[] = [
  { id: "tree", label: "Árbol", emoji: "🎄" },
  { id: "star", label: "Estrella", emoji: "🌟" },
  { id: "gift", label: "Regalo", emoji: "🎁" },
  { id: "toast", label: "Brindis", emoji: "🥂" },
  { id: "santa", label: "Papá Noel", emoji: "🎅" },
  { id: "bell", label: "Campana", emoji: "🔔" },
  { id: "snow", label: "Copo", emoji: "❄️" },
  { id: "ribbon", label: "Moño", emoji: "🎀" },
  { id: "spark", label: "Destello", emoji: "✨" },
  { id: "firework", label: "Festejo", emoji: "🎆" },
];

interface PlacedSticker {
  uid: string;
  emoji: string;
  x: number; // 0..1080
  y: number; // 0..1920
  scale: number; // 0.5..2.4
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

export default function MotivosNavidadStudio() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [templateId, setTemplateId] = useState<string>(TEMPLATES[0].id);
  const [headline, setHeadline] = useState<string>(TEMPLATES[0].defaultHeadline);
  const [subline, setSubline] = useState<string>(TEMPLATES[0].defaultSubline);
  const [footerText, setFooterText] = useState<string>(TEMPLATES[0].defaultFooter);
  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { uid: "init-1", emoji: "🎄", x: 540, y: 470, scale: 1.55 },
    { uid: "init-2", emoji: "✨", x: 250, y: 390, scale: 1.0 },
    { uid: "init-3", emoji: "✨", x: 830, y: 390, scale: 1.0 },
  ]);
  const [selectedUid, setSelectedUid] = useState<string | null>("init-1");
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const activeTemplate = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];

  const handleSelectTemplate = (tpl: TemplateDef) => {
    setTemplateId(tpl.id);
    setHeadline(tpl.defaultHeadline);
    setSubline(tpl.defaultSubline);
    setFooterText(tpl.defaultFooter);
  };

  const addSticker = (emoji: string) => {
    const uid = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offset = (stickers.length % 5) * 35;
    const newSticker: PlacedSticker = {
      uid,
      emoji,
      x: 540 + (stickers.length % 2 === 0 ? offset : -offset),
      y: 1260 + (stickers.length % 3) * 45,
      scale: 1.25,
    };
    setStickers((prev) => [...prev, newSticker]);
    setSelectedUid(uid);
  };

  const updateSelectedScale = (delta: number) => {
    if (!selectedUid) return;
    setStickers((prev) =>
      prev.map((s) =>
        s.uid === selectedUid
          ? { ...s, scale: Math.max(0.55, Math.min(2.4, Number((s.scale + delta).toFixed(2)))) }
          : s
      )
    );
  };

  const removeSelectedSticker = () => {
    if (!selectedUid) return;
    setStickers((prev) => prev.filter((s) => s.uid !== selectedUid));
    setSelectedUid(null);
  };

  const resetCanvas = () => {
    setHeadline(activeTemplate.defaultHeadline);
    setSubline(activeTemplate.defaultSubline);
    setFooterText(activeTemplate.defaultFooter);
    setStickers([
      { uid: "init-1", emoji: "🎄", x: 540, y: 470, scale: 1.55 },
      { uid: "init-2", emoji: "✨", x: 250, y: 390, scale: 1.0 },
      { uid: "init-3", emoji: "✨", x: 830, y: 390, scale: 1.0 },
    ]);
    setSelectedUid("init-1");
  };

  const drawCanvas = useCallback(
    (includeSelectionRing: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Fondo degradado 9:16
      const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
      grad.addColorStop(0, activeTemplate.bgStops[0]);
      grad.addColorStop(0.52, activeTemplate.bgStops[1]);
      grad.addColorStop(1, activeTemplate.bgStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // 2. Destellos suaves de fondo (estrellas/luces bokeh)
      ctx.save();
      const bokehPoints = [
        [160, 220, 120],
        [920, 310, 150],
        [200, 1480, 140],
        [890, 1540, 130],
        [540, 820, 240],
      ];
      for (const [bx, by, br] of bokehPoints) {
        const rg = ctx.createRadialGradient(bx, by, 8, bx, by, br);
        rg.addColorStop(0, "rgba(250, 204, 21, 0.16)");
        rg.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Marco dorado elegante
      ctx.save();
      ctx.strokeStyle = activeTemplate.accent;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.8;
      ctx.strokeRect(48, 48, CANVAS_W - 96, CANVAS_H - 96);
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.4;
      ctx.strokeRect(68, 68, CANVAS_W - 136, CANVAS_H - 136);
      ctx.restore();

      // 4. Insignia superior
      ctx.save();
      const pillW = 660;
      const pillH = 68;
      const pillX = (CANVAS_W - pillW) / 2;
      const pillY = 140;
      ctx.fillStyle = activeTemplate.badgeBg;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 34);
      ctx.fill();
      ctx.strokeStyle = activeTemplate.accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#fef3c7";
      ctx.font = "700 28px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(activeTemplate.badgeText, CANVAS_W / 2, pillY + pillH / 2 + 1);
      ctx.restore();

      // 5. Titular principal
      ctx.save();
      ctx.fillStyle = activeTemplate.accent;
      ctx.font = "700 94px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 18;
      const headLines = wrapText(ctx, headline || "¡Felices Fiestas!", 880).slice(0, 3);
      let yCursor = 670;
      for (const line of headLines) {
        ctx.fillText(line, CANVAS_W / 2, yCursor);
        yCursor += 110;
      }
      ctx.restore();

      // 6. Subtítulo / mensaje
      ctx.save();
      ctx.fillStyle = "#f8fafc";
      ctx.font = "500 44px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const subLines = wrapText(ctx, subline || "", 860).slice(0, 4);
      let subY = Math.max(yCursor + 36, 930);
      for (const line of subLines) {
        ctx.fillText(line, CANVAS_W / 2, subY);
        subY += 62;
      }
      ctx.restore();

      // 7. Tarjeta de pie (Comercio / Firma)
      ctx.save();
      const footW = 860;
      const footH = 112;
      const footX = (CANVAS_W - footW) / 2;
      const footY = 1580;
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.roundRect(footX, footY, footW, footH, 28);
      ctx.fill();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#fef3c7";
      ctx.font = "700 36px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(footerText || "Nexativa News · Ituzaingó", CANVAS_W / 2, footY + footH / 2);
      ctx.restore();

      // 8. Marca discreta Nexativa News
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "600 24px Inter, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Creado en www.nexativanews.com.ar · Especial Navidad", CANVAS_W / 2, 1775);
      ctx.restore();

      // 9. Stickers arrastrables
      for (const stk of stickers) {
        const fontSize = Math.round(132 * stk.scale);
        ctx.save();
        ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(stk.emoji, stk.x, stk.y);

        if (includeSelectionRing && stk.uid === selectedUid) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 4;
          ctx.setLineDash([12, 10]);
          ctx.beginPath();
          ctx.arc(stk.x, stk.y, fontSize * 0.62, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
    [activeTemplate, headline, subline, footerText, stickers, selectedUid]
  );

  useEffect(() => {
    drawCanvas(true);
  }, [drawCanvas]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toCanvasCoords(e);
    // Buscar sticker de arriba hacia abajo
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      const hitR = 75 * s.scale;
      if (Math.hypot(x - s.x, y - s.y) <= hitR) {
        setSelectedUid(s.uid);
        setDraggingUid(s.uid);
        dragOffsetRef.current = { dx: x - s.x, dy: y - s.y };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    setSelectedUid(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingUid) return;
    const { x, y } = toCanvasCoords(e);
    const nx = Math.max(80, Math.min(CANVAS_W - 80, x - dragOffsetRef.current.dx));
    const ny = Math.max(80, Math.min(CANVAS_H - 80, y - dragOffsetRef.current.dy));
    setStickers((prev) => prev.map((s) => (s.uid === draggingUid ? { ...s, x: nx, y: ny } : s)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingUid) {
      setDraggingUid(null);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  const exportPng = async (mode: "download" | "share") => {
    // Redibujar sin anillo de selección antes de exportar
    drawCanvas(false);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 0.96)
    );
    // Restaurar anillo de selección en pantalla
    drawCanvas(true);

    if (!blob) return;
    const filename = `motivo-navidad-nexativa-${templateId}.png`;

    if (mode === "share" && typeof navigator !== "undefined" && navigator.share) {
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "Mi Motivo Navideño — Nexativa News",
            text: "¡Felices Fiestas! Creá el tuyo gratis en www.nexativanews.com.ar/especiales/motivos-navidad",
            files: [file],
          });
          setExportMessage("¡Compartido con éxito!");
          return;
        }
      } catch {
        // Si el usuario cancela o no soporta share con archivos, hacer descarga directa
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportMessage("¡PNG 1080×1920 descargado! Listo para subir a tu Estado de WhatsApp.");
    setTimeout(() => setExportMessage(null), 5000);
  };

  // Nivel festivo (mini-gamificación)
  const festiveScore = Math.min(
    100,
    30 + stickers.length * 14 + (headline.trim().length > 4 ? 15 : 0) + (footerText.trim().length > 4 ? 15 : 0)
  );

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 lg:py-8">
      {/* Cabecera */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Estudio Interactivo 9:16 · 1080×1920
          </div>
          <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-4xl">
            Creador de Motivos Navideños
          </h1>
          <p className="mt-1 text-sm text-amber-100/80">
            Personalizá tu placa vertical para Estados de WhatsApp, Historias y Vidrieras Locales. Arrastrá y escalá stickers directamente sobre el lienzo.
          </p>
        </div>

        <a
          href={WHATSAPP_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900/70 sm:self-auto"
        >
          <MessageCircle className="h-4 w-4 text-emerald-400" />
          Sumate al Canal de WhatsApp
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] xl:grid-cols-[400px_1fr]">
        {/* Columna izquierda: Vista previa Canvas 9:16 */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-full max-w-[340px] overflow-hidden rounded-2xl border-2 border-amber-400/40 bg-black shadow-2xl shadow-black/70">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="block aspect-[9/16] w-full touch-none cursor-grab active:cursor-grabbing"
              aria-label="Lienzo interactivo 9:16 para diseñar tu motivo navideño"
            />
          </div>

          {/* Controles rápidos del sticker seleccionado */}
          <div className="flex w-full max-w-[340px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/80 p-2.5 text-xs">
            <span className="text-slate-300">
              {selectedUid ? "Sticker seleccionado:" : "Tocá un sticker para mover o escalar"}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateSelectedScale(-0.15)}
                disabled={!selectedUid}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                title="Achicar sticker"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateSelectedScale(0.15)}
                disabled={!selectedUid}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                title="Agrandar sticker"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={removeSelectedSticker}
                disabled={!selectedUid}
                className="rounded-lg border border-rose-500/30 bg-rose-950/50 p-1.5 text-rose-300 hover:bg-rose-900/60 disabled:opacity-35 cursor-pointer"
                title="Eliminar sticker"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetCanvas}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 cursor-pointer"
                title="Reiniciar diseño"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Botones de exportación */}
          <div className="grid w-full max-w-[340px] grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => exportPng("download")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={() => exportPng("share")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-600/25 px-4 py-3 text-sm font-bold text-emerald-200 transition hover:bg-emerald-600/40 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              Compartir
            </button>
          </div>

          {exportMessage && (
            <div className="flex w-full max-w-[340px] items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{exportMessage}</span>
            </div>
          )}
        </div>

        {/* Columna derecha: Controles de plantillas, textos y stickers */}
        <div className="space-y-5">
          {/* Medidor de Espíritu Navideño */}
          <div className="rounded-2xl border border-amber-400/25 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-amber-200">
              <span>✨ Nivel de Espíritu Navideño</span>
              <span>{festiveScore}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${festiveScore}%` }}
              />
            </div>
          </div>

          {/* 1. Selector de 4 Plantillas 9:16 */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
              <Store className="h-4 w-4" />
              1. Elegí tu plantilla vertical (9:16)
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TEMPLATES.map((tpl) => {
                const active = tpl.id === templateId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? "border-amber-400 bg-amber-500/15 shadow-md shadow-amber-500/10"
                        : "border-white/10 bg-white/5 hover:border-white/25"
                    }`}
                  >
                    <div
                      className="mb-2 h-7 w-full rounded-lg border border-white/15"
                      style={{
                        background: `linear-gradient(135deg, ${tpl.bgStops[0]}, ${tpl.bgStops[1]}, ${tpl.bgStops[2]})`,
                      }}
                    />
                    <div className="text-xs font-bold text-white">{tpl.name}</div>
                    <div className="mt-0.5 text-[10px] text-slate-400">{tpl.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Textos personalizables */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-amber-300">
              2. Personalizá tu mensaje o promo
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Titular principal</label>
              <input
                type="text"
                maxLength={42}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                placeholder="Ej: ¡Felices Fiestas! o 20% OFF Navidad"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Mensaje / Descripción</label>
              <textarea
                rows={2}
                maxLength={140}
                value={subline}
                onChange={(e) => setSubline(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                placeholder="Escribí tu saludo navideño o detalle de promoción..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Nombre de tu comercio, familia o WhatsApp
              </label>
              <input
                type="text"
                maxLength={56}
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                placeholder="Ej: Panadería del Sol · WhatsApp 3786-..."
              />
            </div>
          </div>

          {/* 3. Paleta de Stickers Navideños */}
          <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
              <Plus className="h-4 w-4" />
              3. Agregá stickers navideños (arrastrables en el lienzo)
            </h2>
            <div className="grid grid-cols-5 gap-2">
              {STICKER_PALETTE.map((stk) => (
                <button
                  key={stk.id}
                  type="button"
                  onClick={() => addSticker(stk.emoji)}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 py-2.5 transition hover:border-amber-400/50 hover:bg-amber-500/10 cursor-pointer"
                >
                  <span className="text-2xl leading-none">{stk.emoji}</span>
                  <span className="text-[10px] font-medium text-slate-300">{stk.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
