"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Download,
  Share2,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Undo2,
  Plus,
  CheckCircle2,
  MessageCircle,
  Palette,
  Type,
  Smile,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Copy,
  Send,
  QrCode,
  Link2,
} from "lucide-react";
import { WHATSAPP_CHANNEL_URL } from "@/lib/holidayTheme";

function generateShortRefCode(): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  let out = "nx";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function buildTrackableUrl(refCode: string): string {
  const params = new URLSearchParams({
    utm_source: "whatsapp_status",
    utm_medium: "card",
    utm_campaign: "navidad",
    ref: refCode,
  });
  return `https://www.nexativanews.com.ar/?${params.toString()}`;
}

/**
 * URL corta dedicada al QR para reducir la densidad de módulos y garantizar
 * lectura instantánea incluso tras la compresión de Estados de WhatsApp.
 */
function buildShortQrUrl(refCode: string): string {
  return `https://nexativanews.com.ar/?ref=${encodeURIComponent(refCode)}`;
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;

type BgMode = "gradient" | "solid";
type TextAlignMode = "left" | "center" | "right";
type TextBlockKey = "headline" | "subline" | "footer";
type ControlTab = "modelo" | "texto" | "stickers";

interface FontOption {
  id: string;
  label: string;
  cssVar: string;
  fallback: string;
}

const FONT_OPTIONS: FontOption[] = [
  { id: "serif", label: "Elegante (Serif)", cssVar: "--font-holiday-serif", fallback: "Georgia, serif" },
  { id: "modern", label: "Moderna (Montserrat)", cssVar: "--font-holiday-modern", fallback: "Inter, sans-serif" },
  { id: "sans", label: "Limpia (Sans)", cssVar: "--font-holiday-sans", fallback: "Inter, Arial, sans-serif" },
  { id: "script", label: "Manuscrita (Script)", cssVar: "--font-holiday-script", fallback: "cursive, Georgia" },
  { id: "impact", label: "Impacto (Bold)", cssVar: "--font-holiday-impact", fallback: "Impact, Arial Black, sans-serif" },
  { id: "classic", label: "Clásica (Editorial)", cssVar: "--font-holiday-classic", fallback: "Georgia, Times New Roman, serif" },
];

interface PalettePreset {
  id: string;
  name: string;
  stops: [string, string, string];
  solid: string;
  accent: string;
  badgeBg: string;
  textDefault: string;
}

const BG_PALETTES: PalettePreset[] = [
  {
    id: "rojo-navidad",
    name: "Rojo Navidad",
    stops: ["#7f1d1d", "#450a0a", "#170b0b"],
    solid: "#6b121b",
    accent: "#fde047",
    badgeBg: "#991b1b",
    textDefault: "#ffffff",
  },
  {
    id: "verde-pino",
    name: "Verde Pino",
    stops: ["#064e3b", "#0f2922", "#07110e"],
    solid: "#0b3b2c",
    accent: "#facc15",
    badgeBg: "#065f46",
    textDefault: "#f8fafc",
  },
  {
    id: "dorado-champan",
    name: "Dorado Champán",
    stops: ["#5c4314", "#2b2009", "#120d04"],
    solid: "#3d2c0d",
    accent: "#fef08a",
    badgeBg: "#854d0e",
    textDefault: "#fffbeb",
  },
  {
    id: "azul-noche",
    name: "Azul Noche",
    stops: ["#0f2544", "#0c1b33", "#050a14"],
    solid: "#0d1f3a",
    accent: "#fde047",
    badgeBg: "#1e3a8a",
    textDefault: "#f8fafc",
  },
  {
    id: "crema-calido",
    name: "Crema Cálido",
    stops: ["#f5ecd7", "#e8d7b7", "#d6be96"],
    solid: "#efe3c8",
    accent: "#991b1b",
    badgeBg: "#991b1b",
    textDefault: "#1f1712",
  },
  {
    id: "bordo",
    name: "Bordó",
    stops: ["#4a0d16", "#290811", "#0f0508"],
    solid: "#3f0c18",
    accent: "#f5d061",
    badgeBg: "#7f1d1d",
    textDefault: "#fef2f2",
  },
  {
    id: "negro-elegante",
    name: "Negro Elegante",
    stops: ["#1f1f23", "#111114", "#050507"],
    solid: "#0d0d10",
    accent: "#e6b84c",
    badgeBg: "#27272a",
    textDefault: "#f8fafc",
  },
];

const TEXT_COLOR_SWATCHES = [
  "#ffffff",
  "#fde047",
  "#facc15",
  "#fef3c7",
  "#fca5a5",
  "#86efac",
  "#991b1b",
  "#111827",
];

interface TemplateDef {
  id: string;
  name: string;
  tagline: string;
  paletteId: string;
  frameStyle: "double" | "minimal" | "corner" | "postal";
  badgeText: string;
  defaultHeadline: string;
  defaultSubline: string;
  defaultFooter: string;
  headlineFont: string;
  sublineFont: string;
}

const TEMPLATES: TemplateDef[] = [
  {
    id: "vidriera-local",
    name: "Vidriera Local",
    tagline: "Comercios y emprendedores",
    paletteId: "bordo",
    frameStyle: "double",
    badgeText: "HORARIOS Y PROMOS NAVIDEÑAS",
    defaultHeadline: "¡Felices Fiestas!",
    defaultSubline: "Te esperamos con promos especiales y regalos pensados para vos.",
    defaultFooter: "Tu Comercio · Ituzaingó, Corrientes",
    headlineFont: "serif",
    sublineFont: "sans",
  },
  {
    id: "brindis-ituzaingo",
    name: "Brindis Ituzaingó",
    tagline: "Cálido, elegante y costero",
    paletteId: "azul-noche",
    frameStyle: "double",
    badgeText: "NAVIDAD EN ITUZAINGÓ",
    defaultHeadline: "Brindemos Juntos",
    defaultSubline: "Que la paz, la salud y la alegría iluminen cada hogar de nuestra ciudad.",
    defaultFooter: "Con cariño · Familia / Equipo",
    headlineFont: "script",
    sublineFont: "classic",
  },
  {
    id: "promo-express",
    name: "Promo Express",
    tagline: "Alto impacto para ofertas",
    paletteId: "rojo-navidad",
    frameStyle: "corner",
    badgeText: "OFERTA ESPECIAL FIESTAS",
    defaultHeadline: "20% OFF NAVIDAD",
    defaultSubline: "Encargá hoy por WhatsApp y asegurá tu regalo antes del brindis.",
    defaultFooter: "WhatsApp: 3786-000000 · Envíos en el día",
    headlineFont: "impact",
    sublineFont: "modern",
  },
  {
    id: "saludo-clasico",
    name: "Saludo Clásico",
    tagline: "Pino nocturno y oro",
    paletteId: "verde-pino",
    frameStyle: "double",
    badgeText: "FELIZ NAVIDAD 2026",
    defaultHeadline: "Paz y Prosperidad",
    defaultSubline: "Gracias por acompañarnos durante todo el año. ¡Felices Fiestas!",
    defaultFooter: "Nexativa News · Comunidad Ituzaingó",
    headlineFont: "serif",
    sublineFont: "classic",
  },
  {
    id: "minimalista-elegante",
    name: "Minimalista Elegante",
    tagline: "Sobrio, moderno y premium",
    paletteId: "negro-elegante",
    frameStyle: "minimal",
    badgeText: "EDICIÓN ESPECIAL 2026",
    defaultHeadline: "Felices Fiestas",
    defaultSubline: "Brindamos por un nuevo año lleno de proyectos compartidos.",
    defaultFooter: "Tu Marca · Ituzaingó",
    headlineFont: "modern",
    sublineFont: "sans",
  },
  {
    id: "festivo-dorado",
    name: "Festivo Dorado",
    tagline: "Brillo champán y gala",
    paletteId: "dorado-champan",
    frameStyle: "double",
    badgeText: "NOCHEBUENA & AÑO NUEVO",
    defaultHeadline: "¡Salud y Alegría!",
    defaultSubline: "Que esta Navidad nos encuentre unidos celebrando lo mejor.",
    defaultFooter: "Con afecto · Tu Equipo",
    headlineFont: "script",
    sublineFont: "sans",
  },
  {
    id: "noche-de-ofertas",
    name: "Noche de Ofertas",
    tagline: "Liquidación y combos",
    paletteId: "rojo-navidad",
    frameStyle: "corner",
    badgeText: "NOCHE DE COMPRAS NAVIDEÑAS",
    defaultHeadline: "COMBOS REGALO",
    defaultSubline: "Stock limitado hasta el 24/12. Consultanos precios y medios de pago.",
    defaultFooter: "Retiro en local o envío · WhatsApp",
    headlineFont: "impact",
    sublineFont: "sans",
  },
  {
    id: "tarjeta-postal",
    name: "Tarjeta Postal",
    tagline: "Crema cálido tradicional",
    paletteId: "crema-calido",
    frameStyle: "postal",
    badgeText: "POSTAL DE NAVIDAD · ITUZAINGÓ",
    defaultHeadline: "Feliz Navidad",
    defaultSubline: "Un abrazo enorme en estas fiestas. Lo mejor para vos y los tuyos.",
    defaultFooter: "De parte de nuestra familia",
    headlineFont: "classic",
    sublineFont: "classic",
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
  x: number;
  y: number;
  scale: number;
}

interface TextStyleConfig {
  text: string;
  fontId: string;
  color: string;
  size: number;
  bold: boolean;
  align: TextAlignMode;
  shadow: boolean;
}

function resolveCanvasFontFamily(fontId: string): string {
  const opt = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
  if (typeof window !== "undefined") {
    const val = getComputedStyle(document.documentElement).getPropertyValue(opt.cssVar).trim();
    if (val) return `${val}, ${opt.fallback}`;
    // Also check nearest wrapper with the CSS var
    const el = document.querySelector(`[class*="__variable"]`) as HTMLElement | null;
    if (el) {
      const localVal = getComputedStyle(el).getPropertyValue(opt.cssVar).trim();
      if (localVal) return `${localVal}, ${opt.fallback}`;
    }
  }
  return opt.fallback;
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

function getPaletteById(id: string): PalettePreset {
  return BG_PALETTES.find((p) => p.id === id) || BG_PALETTES[0];
}

export default function MotivosNavidadStudio() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTab, setActiveTab] = useState<ControlTab>("modelo");
  const [activeTextBlock, setActiveTextBlock] = useState<TextBlockKey>("headline");

  const [templateId, setTemplateId] = useState<string>(TEMPLATES[0].id);
  const [paletteId, setPaletteId] = useState<string>(TEMPLATES[0].paletteId);
  const [bgMode, setBgMode] = useState<BgMode>("gradient");
  const [customBgColor, setCustomBgColor] = useState<string>("#4a0d16");
  const [useCustomBg, setUseCustomBg] = useState<boolean>(false);
  const [accentColor, setAccentColor] = useState<string>(getPaletteById(TEMPLATES[0].paletteId).accent);

  // Enlace directo rastreable (UTM + código corto único) y opciones de sello/QR en Canvas
  const [refCode, setRefCode] = useState<string>(() => generateShortRefCode());
  const [showDomainBadge, setShowDomainBadge] = useState<boolean>(true);
  const [showQrOnCanvas, setShowQrOnCanvas] = useState<boolean>(true);
  const qrImageRef = useRef<HTMLImageElement | null>(null);
  const [qrReadyVersion, setQrReadyVersion] = useState<number>(0);
  const trackableUrl = buildTrackableUrl(refCode);
  const shortQrUrl = buildShortQrUrl(refCode);

  const [textBlocks, setTextBlocks] = useState<Record<TextBlockKey, TextStyleConfig>>({
    headline: {
      text: TEMPLATES[0].defaultHeadline,
      fontId: TEMPLATES[0].headlineFont,
      color: getPaletteById(TEMPLATES[0].paletteId).accent,
      size: 94,
      bold: true,
      align: "center",
      shadow: true,
    },
    subline: {
      text: TEMPLATES[0].defaultSubline,
      fontId: TEMPLATES[0].sublineFont,
      color: getPaletteById(TEMPLATES[0].paletteId).textDefault,
      size: 44,
      bold: false,
      align: "center",
      shadow: true,
    },
    footer: {
      text: TEMPLATES[0].defaultFooter,
      fontId: "sans",
      color: "#fef3c7",
      size: 36,
      bold: true,
      align: "center",
      shadow: false,
    },
  });

  const [stickers, setStickers] = useState<PlacedSticker[]>([
    { uid: "init-1", emoji: "🎄", x: 540, y: 460, scale: 1.55 },
    { uid: "init-2", emoji: "✨", x: 245, y: 385, scale: 1.0 },
    { uid: "init-3", emoji: "✨", x: 835, y: 385, scale: 1.0 },
  ]);
  const [stickerHistory, setStickerHistory] = useState<PlacedSticker[][]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>("init-1");
  const [draggingUid, setDraggingUid] = useState<string | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const activeTemplate = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
  const activePalette = getPaletteById(paletteId);

  const pushStickerHistory = (current: PlacedSticker[]) => {
    setStickerHistory((prev) => [...prev.slice(-15), current]);
  };

  const handleSelectTemplate = (tpl: TemplateDef) => {
    const pal = getPaletteById(tpl.paletteId);
    setTemplateId(tpl.id);
    setPaletteId(tpl.paletteId);
    setUseCustomBg(false);
    setAccentColor(pal.accent);
    setTextBlocks({
      headline: {
        text: tpl.defaultHeadline,
        fontId: tpl.headlineFont,
        color: pal.accent,
        size: tpl.headlineFont === "script" ? 112 : 92,
        bold: tpl.headlineFont !== "script",
        align: "center",
        shadow: pal.id !== "crema-calido",
      },
      subline: {
        text: tpl.defaultSubline,
        fontId: tpl.sublineFont,
        color: pal.textDefault,
        size: 44,
        bold: false,
        align: "center",
        shadow: pal.id !== "crema-calido",
      },
      footer: {
        text: tpl.defaultFooter,
        fontId: "sans",
        color: pal.id === "crema-calido" ? "#fef3c7" : "#fef3c7",
        size: 36,
        bold: true,
        align: "center",
        shadow: false,
      },
    });
  };

  const handleSelectPalette = (pal: PalettePreset) => {
    setPaletteId(pal.id);
    setUseCustomBg(false);
    setAccentColor(pal.accent);
    setTextBlocks((prev) => ({
      ...prev,
      headline: { ...prev.headline, color: pal.accent, shadow: pal.id !== "crema-calido" },
      subline: { ...prev.subline, color: pal.textDefault, shadow: pal.id !== "crema-calido" },
    }));
  };

  const updateTextBlock = (key: TextBlockKey, patch: Partial<TextStyleConfig>) => {
    setTextBlocks((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const addSticker = (emoji: string) => {
    pushStickerHistory(stickers);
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
    pushStickerHistory(stickers);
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
    pushStickerHistory(stickers);
    setStickers((prev) => prev.filter((s) => s.uid !== selectedUid));
    setSelectedUid(null);
  };

  const handleUndoStickers = () => {
    if (stickerHistory.length === 0) return;
    const previous = stickerHistory[stickerHistory.length - 1];
    setStickerHistory((prev) => prev.slice(0, -1));
    setStickers(previous);
    setSelectedUid(null);
  };

  const resetCanvas = () => {
    handleSelectTemplate(activeTemplate);
    setRefCode(generateShortRefCode());
    pushStickerHistory(stickers);
    setStickers([
      { uid: "init-1", emoji: "🎄", x: 540, y: 460, scale: 1.55 },
      { uid: "init-2", emoji: "✨", x: 245, y: 385, scale: 1.0 },
      { uid: "init-3", emoji: "✨", x: 835, y: 385, scale: 1.0 },
    ]);
    setSelectedUid("init-1");
  };

  // Generar imagen QR nítida en memoria (URL corta + EC nivel M + quiet zone amplia)
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(shortQrUrl, {
      width: 360,
      margin: 3,
      errorCorrectionLevel: "M",
      color: { dark: "#000000", light: "#ffffff" },
    })
      .then((dataUrl) => {
        if (cancelled) return;
        const img = new Image();
        img.onload = () => {
          if (cancelled) return;
          qrImageRef.current = img;
          setQrReadyVersion((v) => v + 1);
        };
        img.src = dataUrl;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [shortQrUrl]);

  const drawCanvas = useCallback(
    (includeSelectionRing: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Fondo (sólido o degradado suave, paleta o color libre)
      if (bgMode === "solid") {
        ctx.fillStyle = useCustomBg ? customBgColor : activePalette.solid;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      } else {
        const grad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
        if (useCustomBg) {
          grad.addColorStop(0, customBgColor);
          grad.addColorStop(0.65, "#111827");
          grad.addColorStop(1, "#05070b");
        } else {
          grad.addColorStop(0, activePalette.stops[0]);
          grad.addColorStop(0.52, activePalette.stops[1]);
          grad.addColorStop(1, activePalette.stops[2]);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // 2. Destellos suaves de fondo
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
        rg.addColorStop(0, "rgba(250, 204, 21, 0.14)");
        rg.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 3. Marco según estilo del modelo
      ctx.save();
      ctx.strokeStyle = accentColor;
      if (activeTemplate.frameStyle === "minimal") {
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.6;
        ctx.strokeRect(56, 56, CANVAS_W - 112, CANVAS_H - 112);
      } else if (activeTemplate.frameStyle === "corner") {
        ctx.lineWidth = 8;
        ctx.globalAlpha = 0.85;
        const m = 48;
        const len = 110;
        const corners = [
          [m, m, m + len, m, m, m + len],
          [CANVAS_W - m, m, CANVAS_W - m - len, m, CANVAS_W - m, m + len],
          [m, CANVAS_H - m, m + len, CANVAS_H - m, m, CANVAS_H - m - len],
          [CANVAS_W - m, CANVAS_H - m, CANVAS_W - m - len, CANVAS_H - m, CANVAS_W - m, CANVAS_H - m - len],
        ];
        for (const [cx, cy, x1, y1, x2, y2] of corners) {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(cx, cy);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (activeTemplate.frameStyle === "postal") {
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([20, 14]);
        ctx.strokeRect(48, 48, CANVAS_W - 96, CANVAS_H - 96);
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.45;
        ctx.strokeRect(70, 70, CANVAS_W - 140, CANVAS_H - 140);
      } else {
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.8;
        ctx.strokeRect(48, 48, CANVAS_W - 96, CANVAS_H - 96);
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.4;
        ctx.strokeRect(68, 68, CANVAS_W - 136, CANVAS_H - 136);
      }
      ctx.restore();

      // 4. Insignia superior
      ctx.save();
      const pillW = 680;
      const pillH = 68;
      const pillX = (CANVAS_W - pillW) / 2;
      const pillY = 135;
      ctx.fillStyle = activePalette.badgeBg;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 34);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#fef3c7";
      ctx.font = `700 26px ${resolveCanvasFontFamily("sans")}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(activeTemplate.badgeText, CANVAS_W / 2, pillY + pillH / 2 + 1);
      ctx.restore();

      // Helper para dibujar texto con alineación, sombra/contorno y tipografía
      const drawStyledBlock = (
        cfg: TextStyleConfig,
        startY: number,
        maxW: number,
        maxLines: number,
        lineHeightRatio: number
      ): number => {
        ctx.save();
        const weight = cfg.bold ? "700" : "400";
        const family = resolveCanvasFontFamily(cfg.fontId);
        ctx.font = `${weight} ${cfg.size}px ${family}`;
        ctx.fillStyle = cfg.color;
        ctx.textAlign = cfg.align;
        ctx.textBaseline = "top";
        if (cfg.shadow) {
          ctx.shadowColor = "rgba(0,0,0,0.62)";
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 4;
        }
        const anchorX =
          cfg.align === "left" ? 110 : cfg.align === "right" ? CANVAS_W - 110 : CANVAS_W / 2;
        const lines = wrapText(ctx, cfg.text, maxW).slice(0, maxLines);
        let y = startY;
        const lh = Math.round(cfg.size * lineHeightRatio);
        for (const line of lines) {
          if (cfg.shadow) {
            ctx.lineWidth = Math.max(2, Math.round(cfg.size * 0.04));
            ctx.strokeStyle = "rgba(0,0,0,0.38)";
            ctx.strokeText(line, anchorX, y);
          }
          ctx.fillText(line, anchorX, y);
          y += lh;
        }
        ctx.restore();
        return y;
      };

      // 5. Titular principal
      const afterHeadY = drawStyledBlock(textBlocks.headline, 665, 860, 3, 1.18);

      // 6. Subtítulo / mensaje o promo
      drawStyledBlock(textBlocks.subline, Math.max(afterHeadY + 34, 925), 860, 4, 1.38);

      // 7. Tarjeta de pie (Comercio / Firma) — se eleva ligeramente si el QR grande está activo
      ctx.save();
      const footW = 860;
      const footH = 112;
      const footX = (CANVAS_W - footW) / 2;
      const footY = showQrOnCanvas ? 1455 : 1575;
      ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
      ctx.beginPath();
      ctx.roundRect(footX, footY, footW, footH, 28);
      ctx.fill();
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      const fCfg = textBlocks.footer;
      ctx.fillStyle = fCfg.color;
      ctx.font = `${fCfg.bold ? "700" : "400"} ${fCfg.size}px ${resolveCanvasFontFamily(fCfg.fontId)}`;
      ctx.textAlign = fCfg.align;
      ctx.textBaseline = "middle";
      if (fCfg.shadow) {
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 10;
      }
      const fAnchorX =
        fCfg.align === "left" ? footX + 40 : fCfg.align === "right" ? footX + footW - 40 : CANVAS_W / 2;
      ctx.fillText(fCfg.text || "Nexativa News · Ituzaingó", fAnchorX, footY + footH / 2, footW - 72);
      ctx.restore();

      // 8. Sello discreto de dominio y/o QR rastreable (QR >= 200x200px con quiet zone blanca y sin suavizado)
      if (showDomainBadge || showQrOnCanvas) {
        const isLightBg = activePalette.id === "crema-calido" && !useCustomBg;
        if (showDomainBadge) {
          ctx.save();
          const badgeW = showQrOnCanvas ? 520 : 620;
          const badgeH = 56;
          const badgeX = showQrOnCanvas ? 116 : (CANVAS_W - badgeW) / 2;
          const badgeY = showQrOnCanvas ? 1688 : 1742;
          ctx.fillStyle = isLightBg ? "rgba(31,23,18,0.12)" : "rgba(0,0,0,0.42)";
          ctx.beginPath();
          ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 28);
          ctx.fill();
          ctx.strokeStyle = isLightBg ? "rgba(153,27,27,0.45)" : "rgba(250,204,21,0.35)";
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = isLightBg ? "#1f1712" : "rgba(255,255,255,0.9)";
          ctx.font = `700 24px ${resolveCanvasFontFamily("sans")}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`nexativanews.com.ar  ·  #${refCode}`, badgeX + badgeW / 2, badgeY + badgeH / 2);
          ctx.restore();
        }

        if (showQrOnCanvas && qrImageRef.current) {
          ctx.save();
          const qrSize = 200;
          const qrPad = 16;
          const boxSize = qrSize + qrPad * 2; // 232x232px con quiet zone limpia
          const boxX = CANVAS_W - 116 - boxSize;
          const boxY = 1600;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxSize, boxSize, 18);
          ctx.fill();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(qrImageRef.current, boxX + qrPad, boxY + qrPad, qrSize, qrSize);
          ctx.restore();
        }
      }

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
    [
      activeTemplate,
      activePalette,
      bgMode,
      useCustomBg,
      customBgColor,
      accentColor,
      textBlocks,
      stickers,
      selectedUid,
      showDomainBadge,
      showQrOnCanvas,
      refCode,
      qrReadyVersion,
    ]
  );

  // Re-render cuando cambian controles o cuando terminan de cargar las fuentes web
  useEffect(() => {
    drawCanvas(true);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => drawCanvas(true)).catch(() => {});
    }
  }, [drawCanvas]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = toCanvasCoords(e);
    for (let i = stickers.length - 1; i >= 0; i--) {
      const s = stickers[i];
      if (Math.hypot(x - s.x, y - s.y) <= 75 * s.scale) {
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

  const buildCaptionText = () =>
    `🎄 ${textBlocks.headline.text}\n${textBlocks.subline.text}\n✨ ${textBlocks.footer.text}\n\n📰 Leé más y creá tu tarjeta navideña en:\n${trackableUrl}`;

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(buildCaptionText());
      setExportMessage(`¡Caption con enlace rastreable (#${refCode}) copiado!`);
      setTimeout(() => setExportMessage(null), 4000);
    } catch {
      setExportMessage("No se pudo copiar automáticamente el caption.");
    }
  };

  const handleProposeToNoraChannel = () => {
    const text = encodeURIComponent(
      `Hola Nora Market! Quiero proponer mi motivo navideño para el Canal:\n\n🎄 ${textBlocks.headline.text}\n📝 ${textBlocks.subline.text}\n🏪 ${textBlocks.footer.text}\n🎨 Plantilla: ${activeTemplate.name}\n🔗 Enlace rastreable (${refCode}): ${trackableUrl}`
    );
    window.open(`https://wa.me/5493786611250?text=${text}`, "_blank", "noopener,noreferrer");
  };

  const exportPng = async (mode: "download" | "share") => {
    drawCanvas(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 0.96)
    );
    drawCanvas(true);
    if (!blob) return;

    const filename = `motivo-navidad-nexativa-${templateId}.png`;
    if (mode === "share" && typeof navigator !== "undefined" && navigator.share) {
      try {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: "Mi Motivo Navideño — Nexativa News",
            text: buildCaptionText(),
            files: [file],
          });
          setExportMessage("¡Compartido con éxito!");
          return;
        }
      } catch {
        // Fallback a descarga directa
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

  const currentBlock = textBlocks[activeTextBlock];

  return (
    <div className="mx-auto max-w-6xl px-3 py-6 sm:px-6 lg:py-8">
      {/* Cabecera */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            Estudio Creativo 9:16 · 1080×1920
          </div>
          <h1 className="mt-2 font-serif text-2xl font-bold text-white sm:text-4xl">
            Creador de Motivos Navideños
          </h1>
          <p className="mt-1 text-sm text-amber-100/80">
            Elegí modelo, paleta, tipografía y stickers arrastrables. Descargá en PNG nítido 1080×1920 para Estados de WhatsApp.
          </p>
        </div>

        <a
          href={WHATSAPP_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 self-start rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-4 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900/70 sm:self-auto"
        >
          <MessageCircle className="h-4 w-4 text-emerald-400" />
          Canal de WhatsApp
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] xl:grid-cols-[390px_1fr]">
        {/* Columna izquierda: Canvas 9:16 + acciones */}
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

          {/* Barra rápida de sticker / deshacer / limpiar */}
          <div className="flex w-full max-w-[340px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/80 p-2.5 text-xs">
            <span className="text-slate-300">
              {selectedUid ? "Sticker activo:" : "Tocá un sticker"}
            </span>
            <div className="flex items-center gap-1">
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
                onClick={handleUndoStickers}
                disabled={stickerHistory.length === 0}
                className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15 disabled:opacity-35 cursor-pointer"
                title="Deshacer cambio de stickers"
              >
                <Undo2 className="h-4 w-4" />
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
          <div className="grid w-full max-w-[340px] grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => exportPng("download")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-2.5 text-xs font-black text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Descargar PNG
            </button>
            <button
              type="button"
              onClick={() => exportPng("share")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-600/25 px-3 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-600/40 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              Compartir
            </button>
            <button
              type="button"
              onClick={() => void handleCopyCaption()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar caption
            </button>
            <button
              type="button"
              onClick={handleProposeToNoraChannel}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Proponer al Canal
            </button>
          </div>

          {exportMessage && (
            <div className="flex w-full max-w-[340px] items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{exportMessage}</span>
            </div>
          )}
        </div>

        {/* Columna derecha: Pestañas compactas mobile-first */}
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-slate-950/80 p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("modelo")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "modelo"
                  ? "bg-amber-400 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <Palette className="h-4 w-4" />
              Modelo & Color
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("texto")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "texto"
                  ? "bg-amber-400 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <Type className="h-4 w-4" />
              Texto
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("stickers")}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition cursor-pointer ${
                activeTab === "stickers"
                  ? "bg-amber-400 text-slate-950 shadow"
                  : "text-slate-300 hover:bg-white/5"
              }`}
            >
              <Smile className="h-4 w-4" />
              Emojis & Stickers
            </button>
          </div>

          {/* TAB 1: MODELO & COLOR */}
          {activeTab === "modelo" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
                <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-300">
                  Modelos / Plantillas 9:16 (8 estilos)
                </h2>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TEMPLATES.map((tpl) => {
                    const pal = getPaletteById(tpl.paletteId);
                    const active = tpl.id === templateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? "border-amber-400 bg-amber-500/15 shadow-md shadow-amber-500/10"
                            : "border-white/10 bg-white/5 hover:border-white/25"
                        }`}
                      >
                        <div
                          className="mb-1.5 h-6 w-full rounded-md border border-white/15"
                          style={{
                            background: `linear-gradient(135deg, ${pal.stops[0]}, ${pal.stops[1]}, ${pal.stops[2]})`,
                          }}
                        />
                        <div className="text-xs font-bold text-white leading-tight">{tpl.name}</div>
                        <div className="mt-0.5 text-[10px] text-slate-400">{tpl.tagline}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Paleta de Fondo y Acentos
                  </h2>
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/40 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setBgMode("gradient")}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        bgMode === "gradient" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                      }`}
                    >
                      Degradado
                    </button>
                    <button
                      type="button"
                      onClick={() => setBgMode("solid")}
                      className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                        bgMode === "solid" ? "bg-amber-400 text-slate-950" : "text-slate-300"
                      }`}
                    >
                      Sólido
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {BG_PALETTES.map((pal) => {
                    const isSelected = !useCustomBg && paletteId === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => handleSelectPalette(pal)}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition cursor-pointer ${
                          isSelected
                            ? "border-amber-400 bg-amber-500/15 text-white"
                            : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25"
                        }`}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-full border border-white/30"
                          style={{ background: pal.solid }}
                        />
                        <span className="truncate font-medium">{pal.name}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Color libre de fondo y acento */}
                <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-3 text-xs text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="color"
                      value={customBgColor}
                      onChange={(e) => {
                        setCustomBgColor(e.target.value);
                        setUseCustomBg(true);
                      }}
                      className="h-8 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <span>Fondo libre</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="color"
                      value={accentColor}
                      onChange={(e) => setAccentColor(e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <span>Color de marco / acento</span>
                  </label>
                </div>

                {/* Enlace directo rastreable + Sello y QR opcionales en el Canvas */}
                <div className="space-y-2.5 border-t border-white/10 pt-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-semibold text-amber-200">
                      <Link2 className="h-3.5 w-3.5" />
                      Enlace rastreable (<code className="text-amber-300">{refCode}</code>)
                    </span>
                    <button
                      type="button"
                      onClick={() => setRefCode(generateShortRefCode())}
                      className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 hover:border-amber-400/40 hover:text-amber-200 cursor-pointer"
                    >
                      Nuevo código ref
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDomainBadge((v) => !v)}
                      aria-pressed={showDomainBadge}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        showDomainBadge
                          ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
                          : "border-white/15 bg-white/5 text-slate-400"
                      }`}
                    >
                      Sello nexativanews.com.ar: {showDomainBadge ? "ON" : "OFF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQrOnCanvas((v) => !v)}
                      aria-pressed={showQrOnCanvas}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        showQrOnCanvas
                          ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                          : "border-white/15 bg-white/5 text-slate-400"
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      QR en placa: {showQrOnCanvas ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EDITOR COMPLETO DE TEXTO */}
          {activeTab === "texto" && (
            <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4 space-y-4">
              {/* Selector de bloque */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/50 p-1 text-xs">
                {(
                  [
                    { key: "headline", label: "Título / Saludo" },
                    { key: "subline", label: "Mensaje / Promo" },
                    { key: "footer", label: "Comercio / Firma" },
                  ] as Array<{ key: TextBlockKey; label: string }>
                ).map((b) => (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setActiveTextBlock(b.key)}
                    className={`rounded-lg py-2 font-bold transition cursor-pointer ${
                      activeTextBlock === b.key
                        ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {/* Contenido del bloque */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Texto del bloque seleccionado
                </label>
                {activeTextBlock === "subline" ? (
                  <textarea
                    rows={2}
                    maxLength={160}
                    value={currentBlock.text}
                    onChange={(e) => updateTextBlock(activeTextBlock, { text: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                ) : (
                  <input
                    type="text"
                    maxLength={60}
                    value={currentBlock.text}
                    onChange={(e) => updateTextBlock(activeTextBlock, { text: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                )}
              </div>

              {/* Tipo de letra */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Tipo de letra (se exporta igual en PNG)
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {FONT_OPTIONS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateTextBlock(activeTextBlock, { fontId: f.id })}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition cursor-pointer ${
                        currentBlock.fontId === f.id
                          ? "border-amber-400 bg-amber-500/15 text-amber-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-white/25"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Color de letra */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">Color de letra</label>
                <div className="flex flex-wrap items-center gap-2">
                  {TEXT_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateTextBlock(activeTextBlock, { color: hex })}
                      className={`h-7 w-7 rounded-full border-2 transition cursor-pointer ${
                        currentBlock.color.toLowerCase() === hex.toLowerCase()
                          ? "border-amber-400 scale-110"
                          : "border-white/25"
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                  <label className="ml-1 flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="color"
                      value={currentBlock.color}
                      onChange={(e) => updateTextBlock(activeTextBlock, { color: e.target.value })}
                      className="h-7 w-7 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <span>Libre</span>
                  </label>
                </div>
              </div>

              {/* Tamaño + Estilo rápido */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span>Tamaño de letra</span>
                    <span className="font-mono text-amber-300">{currentBlock.size}px</span>
                  </div>
                  <input
                    type="range"
                    min={activeTextBlock === "headline" ? 56 : 24}
                    max={activeTextBlock === "headline" ? 136 : 72}
                    value={currentBlock.size}
                    onChange={(e) => updateTextBlock(activeTextBlock, { size: Number(e.target.value) })}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-300">Estilo y alineación</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateTextBlock(activeTextBlock, { bold: !currentBlock.bold })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-black cursor-pointer ${
                        currentBlock.bold
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-white/15 bg-white/5 text-slate-300"
                      }`}
                      title="Negrita"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTextBlock(activeTextBlock, { shadow: !currentBlock.shadow })}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        currentBlock.shadow
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-white/15 bg-white/5 text-slate-300"
                      }`}
                      title="Sombra / contorno suave para mejor lectura"
                    >
                      Sombra
                    </button>
                    <div className="ml-1 flex items-center rounded-lg border border-white/15 bg-black/40 p-0.5">
                      {(
                        [
                          { val: "left", Icon: AlignLeft },
                          { val: "center", Icon: AlignCenter },
                          { val: "right", Icon: AlignRight },
                        ] as const
                      ).map(({ val, Icon }) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateTextBlock(activeTextBlock, { align: val })}
                          className={`rounded p-1 cursor-pointer ${
                            currentBlock.align === val ? "bg-amber-400 text-slate-950" : "text-slate-300"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: EMOJIS & STICKERS */}
          {activeTab === "stickers" && (
            <div className="rounded-2xl border border-white/10 bg-slate-950/70 p-4">
              <h2 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Plus className="h-4 w-4" />
                Tocá para agregar (arrastrá y escalá en el lienzo)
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
          )}
        </div>
      </div>
    </div>
  );
}
