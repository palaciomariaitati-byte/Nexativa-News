"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Download, ExternalLink, Maximize2, MessageCircle, QrCode, Share2, Smartphone, Store, X } from "lucide-react";

const PORTAL_URL = "https://www.nexativanews.com.ar";
const NEXORA_STORE_URL =
  process.env.NEXT_PUBLIC_NEXORA_STORE_URL?.trim() || "https://nexora-store-app.vercel.app/";
const NEXORA_LAB_WA_URL =
  "https://wa.me/5493786414533?text=Hola%20Nexora%20One%2C%20quiero%20conocer%20la%20App%20Store%20de%20Apps%20y%20Agentes.";
const SHARE_TEXT = "Descubrí Nexativa News — Noticias, Nora Market, Radio FM Cadena 4 y Guía de Ituzaingó:";

export default function PortalQrInstallCard() {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [storeQrDataUrl, setStoreQrDataUrl] = useState<string>("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTarget, setModalTarget] = useState<"portal" | "store">("portal");
  const [downloading, setDownloading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [showInstallTip, setShowInstallTip] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(PORTAL_URL, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0B1416",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => console.warn("[PortalQrInstallCard QR Error]:", err));

    QRCode.toDataURL(NEXORA_STORE_URL, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0B1416",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (active) setStoreQrDataUrl(url);
      })
      .catch((err) => console.warn("[Nexora Store QR Error]:", err));

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    if (standalone) setInstalled(true);

    const ua = window.navigator.userAgent || "";
    const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    if (isIos && isSafari) setIsIosSafari(true);

    if ((window as any).__nexativaDeferredPwaPrompt) {
      setInstallPrompt((window as any).__nexativaDeferredPwaPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      (window as any).__nexativaDeferredPwaPrompt = e;
      setInstallPrompt(e);
    };

    const handlePromptReady = () => {
      if ((window as any).__nexativaDeferredPwaPrompt) {
        setInstallPrompt((window as any).__nexativaDeferredPwaPrompt);
      }
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowInstallTip(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("nexativa-pwa-prompt-ready", handlePromptReady);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      active = false;
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("nexativa-pwa-prompt-ready", handlePromptReady);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDownloadPng = async (target: "portal" | "store" = "portal") => {
    try {
      setDownloading(true);
      const urlToEncode = target === "store" ? NEXORA_STORE_URL : PORTAL_URL;
      const hiRes = await QRCode.toDataURL(urlToEncode, {
        width: 1024,
        margin: 3,
        errorCorrectionLevel: "H",
        color: {
          dark: "#0B1416",
          light: "#FFFFFF",
        },
      });
      const link = document.createElement("a");
      link.href = hiRes;
      link.download = target === "store" ? "QR_AppStore_NexoraOne.png" : "QR_Nexativa_News.png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("[PortalQrInstallCard Download Error]:", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleInstallPwa = async () => {
    const promptEvent = installPrompt || (window as any).__nexativaDeferredPwaPrompt;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === "accepted") {
          setInstalled(true);
        }
        (window as any).__nexativaDeferredPwaPrompt = null;
        setInstallPrompt(null);
        return;
      } catch {}
    }
    setShowInstallTip((prev) => !prev);
  };

  const handleShareApp = async () => {
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: "Nexativa News",
          text: SHARE_TEXT,
          url: PORTAL_URL,
        });
        setShareFeedback("¡Compartido!");
        setTimeout(() => setShareFeedback(null), 2500);
        return;
      }
    } catch (err: any) {
      if (err?.name === "AbortError") return;
    }

    // Fallback escritorio: copiar enlace al portapapeles + abrir WhatsApp listo para enviar
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(PORTAL_URL);
      }
    } catch {}
    setShareFeedback("Enlace copiado • Abriendo WhatsApp");
    setTimeout(() => setShareFeedback(null), 3000);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${PORTAL_URL}`)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <>
      <section
        aria-label="Código QR e instalación de Nexativa News"
        className="rounded-3xl border border-white/20 p-5 sm:p-6 shadow-2xl"
        style={{
          backgroundColor: "rgba(11, 20, 22, 0.34)",
          backdropFilter: "blur(14px)",
        }}
      >
        <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
          {/* QR real escaneable */}
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            aria-label="Ampliar código QR de Nexativa News"
            className="bg-white p-2.5 rounded-2xl shadow-xl border-2 border-amber-400/40 shrink-0 hover:scale-[1.02] transition cursor-pointer"
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Código QR oficial de https://www.nexativanews.com.ar"
                className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
              />
            ) : (
              <div className="w-28 h-28 sm:w-32 sm:h-32 bg-slate-100 rounded-xl animate-pulse flex items-center justify-center text-[11px] text-slate-400">
                QR...
              </div>
            )}
          </button>

          {/* Texto + Botones táctiles cómodos */}
          <div className="flex-1 min-w-0 text-center sm:text-left space-y-3 w-full">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[#e5b242]">
                <QrCode className="w-3.5 h-3.5" />
                <span>App Web Oficial • Ituzaingó</span>
              </span>
              <h2 className="text-lg sm:text-xl font-serif font-bold text-white leading-snug">
                Llevá Nexativa en tu Celu
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                Escaneá el QR para abrir e instalar la app web en tu teléfono o imprimilo para tu comercio.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setModalTarget("portal");
                  setIsModalOpen(true);
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 text-[#e5b242]" />
                <span>Ampliar QR</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadPng("portal")}
                disabled={!qrDataUrl || downloading}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? "Guardando..." : "Guardar QR (PNG)"}</span>
              </button>

              {!installed && (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Instalar App</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleShareApp}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {shareFeedback ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Share2 className="w-4 h-4 text-sky-300" />
                )}
                <span>{shareFeedback || "Compartir App"}</span>
              </button>
            </div>

            {showInstallTip && !installed && (
              <div className="text-[11px] text-slate-100 bg-black/55 border border-amber-400/35 rounded-xl p-3 space-y-1.5 text-left">
                <p className="font-bold text-[#e5b242] uppercase tracking-wider text-[10px]">
                  Instalación rápida en 2 pasos:
                </p>
                <p>
                  • <strong>Android (Chrome):</strong> menú <strong>⋮</strong> →{" "}
                  <strong>&ldquo;Instalar aplicación&rdquo;</strong>.
                </p>
                <p>
                  • <strong>iPhone (Safari):</strong> botón <strong>Compartir ⬆️</strong> →{" "}
                  <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Vidriera Oficial: QR Nexora One + App Store de Nexora */}
        <div className="mt-5 pt-5 border-t border-white/15 flex flex-col sm:flex-row items-center gap-5">
          <button
            type="button"
            onClick={() => {
              setModalTarget("store");
              setIsModalOpen(true);
            }}
            aria-label="Ampliar código QR oficial de App Store Nexora One"
            className="bg-white p-2 rounded-2xl shadow-lg border-2 border-cyan-400/50 shrink-0 hover:scale-[1.02] transition cursor-pointer"
          >
            {storeQrDataUrl ? (
              <img
                src={storeQrDataUrl}
                alt={`Código QR App Store Nexora One (${NEXORA_STORE_URL})`}
                className="w-24 h-24 sm:w-28 sm:h-28 object-contain"
              />
            ) : (
              <div className="w-24 h-24 sm:w-28 sm:h-28 bg-slate-100 rounded-xl animate-pulse flex items-center justify-center text-[11px] text-slate-400">
                QR...
              </div>
            )}
          </button>

          <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5 w-full">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-cyan-300">
                <Store className="w-3.5 h-3.5" />
                <span>Vidriera Oficial • Nexora One Engine</span>
              </span>
              <h3 className="text-base sm:text-lg font-serif font-bold text-white leading-snug">
                App Store Nexora One • Explorar Apps y Agentes
              </h3>
              <p className="text-xs text-white/80 leading-relaxed">
                Descubrí soluciones de IA, automatización WhatsApp y apps web desarrolladas por Nexora One en Ituzaingó.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <a
                href={NEXORA_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 transition shadow-md"
              >
                <ExternalLink className="w-4 h-4" />
                <span>App Store Nexora One • Explorar Apps y Agentes</span>
              </a>
              <a
                href={NEXORA_LAB_WA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 transition"
              >
                <MessageCircle className="w-4 h-4 text-emerald-300" />
                <span>Lab +54 9 3786 41-4533</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Modal limpio de QR ampliado para comercios o pantallas */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Código QR ampliado de Nexativa News y Nexora One"
          onClick={() => setIsModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#0b1416] p-6 text-center space-y-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label="Cerrar modal QR"
              className="absolute top-3 right-3 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setModalTarget("portal")}
                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                  modalTarget === "portal"
                    ? "bg-[#e5b242] text-slate-950"
                    : "bg-white/10 text-slate-300 hover:bg-white/20"
                }`}
              >
                Nexativa News
              </button>
              <button
                type="button"
                onClick={() => setModalTarget("store")}
                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                  modalTarget === "store"
                    ? "bg-cyan-400 text-slate-950"
                    : "bg-white/10 text-slate-300 hover:bg-white/20"
                }`}
              >
                App Store Nexora One
              </button>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#e5b242]">
                {modalTarget === "store" ? "Nexora One Engine • Ituzaingó" : "Nexativa News • Ituzaingó"}
              </span>
              <h3 className="text-xl font-serif font-bold text-white">
                {modalTarget === "store" ? "App Store Nexora One" : "Llevá Nexativa en tu Celu"}
              </h3>
            </div>

            <div className="bg-white p-4 rounded-2xl inline-block shadow-xl">
              {(modalTarget === "store" ? storeQrDataUrl : qrDataUrl) && (
                <img
                  src={modalTarget === "store" ? storeQrDataUrl : qrDataUrl}
                  alt={
                    modalTarget === "store"
                      ? "Código QR oficial de App Store Nexora One"
                      : "Código QR ampliado de Nexativa News"
                  }
                  className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                />
              )}
            </div>

            <p className="text-xs font-mono text-amber-200 break-all">
              {modalTarget === "store" ? NEXORA_STORE_URL : PORTAL_URL}
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handleDownloadPng(modalTarget)}
                disabled={!(modalTarget === "store" ? storeQrDataUrl : qrDataUrl) || downloading}
                className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? "Generando PNG..." : "Guardar QR (PNG Alta Resolución)"}</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {!installed && (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>Instalar App</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleShareApp}
                  className={`w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-100 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    installed ? "sm:col-span-2" : ""
                  }`}
                >
                  {shareFeedback ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Share2 className="w-4 h-4 text-sky-300" />
                  )}
                  <span>{shareFeedback || "Compartir App"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
