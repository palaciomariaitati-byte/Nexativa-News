"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "nexativa_pwa_prompt_dismissed";

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Registrar Service Worker oficial para habilitar instalación PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/noraitu-sw.js").catch(() => { });
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    setIsStandalone(standalone);

    if (standalone) return;

    const wasDismissed = sessionStorage.getItem(DISMISS_KEY) === "1";
    setDismissed(wasDismissed);

    const ua = window.navigator.userAgent || "";
    const isIos = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua) || window.innerWidth < 768;

    setIsIosSafari(isIos && isSafari);
    setIsMobileDevice(isMobile);

    const existing = (window as any).__nexativaDeferredPwaPrompt;
    if (existing) {
      setDeferredPrompt(existing);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      (window as any).__nexativaDeferredPwaPrompt = e;
      setDeferredPrompt(e);
      window.dispatchEvent(new CustomEvent("nexativa-pwa-prompt-ready"));
    };

    const handleAppInstalled = () => {
      (window as any).__nexativaDeferredPwaPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
      setShowGuideModal(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch { }
  };

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (window as any).__nexativaDeferredPwaPrompt;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === "accepted") {
          setIsStandalone(true);
        }
        (window as any).__nexativaDeferredPwaPrompt = null;
        setDeferredPrompt(null);
        return;
      } catch { }
    }
    setShowGuideModal(true);
  };

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari && !isMobileDevice) return null;

  return (
    <>
      <div
        role="region"
        aria-label="Instalar aplicación Nexativa News"
        className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-xl"
      >
        <div
          className="rounded-2xl border border-amber-400/35 px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-3 text-white"
          style={{
            backgroundColor: "rgba(11, 20, 22, 0.92)",
            backdropFilter: "blur(14px)",
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e5b242]/20 border border-[#e5b242]/40 flex items-center justify-center text-[#e5b242] shrink-0">
              {isIosSafari && !deferredPrompt ? (
                <Share className="w-4 h-4" />
              ) : (
                <Smartphone className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white leading-tight truncate">
                Llevá Nexativa News en tu celu
              </p>
              <p className="text-[11px] text-slate-300 leading-snug truncate">
                App web oficial gratis, liviana y sin ocupar espacio.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar App</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Cerrar aviso de instalación"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal visual claro de 2 pasos para Android Chrome / iPhone Safari */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar Nexativa News en tu celular"
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-3xl border border-amber-400/40 bg-[#0b1416] p-6 space-y-4 shadow-2xl text-white"
          >
            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              aria-label="Cerrar guía de instalación"
              className="absolute top-3 right-3 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#e5b242]">
                Instalación en 2 pasos
              </span>
              <h3 className="text-lg font-serif font-bold text-white">
                Instalá Nexativa News en tu Celu
              </h3>
            </div>

            <div className="space-y-3 text-xs text-slate-200">
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5 space-y-1">
                <p className="font-black text-emerald-300 uppercase tracking-wider text-[11px]">
                  🤖 En Android (Chrome / Edge)
                </p>
                <p className="leading-relaxed">
                  1. Tocá el menú de tres puntos <strong>(⋮)</strong> arriba a la derecha.
                </p>
                <p className="leading-relaxed">
                  2. Elegí <strong>&ldquo;Instalar aplicación&rdquo;</strong> o{" "}
                  <strong>&ldquo;Agregar a pantalla principal&rdquo;</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-sky-400/30 bg-sky-500/10 p-3.5 space-y-1">
                <p className="font-black text-sky-300 uppercase tracking-wider text-[11px]">
                  🍎 En iPhone / iPad (Safari)
                </p>
                <p className="leading-relaxed">
                  1. Tocá el botón <strong>Compartir ⬆️</strong> en la barra inferior.
                </p>
                <p className="leading-relaxed">
                  2. Elegí <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider transition cursor-pointer"
            >
              ¡Entendido!
            </button>
          </div>
        </div>
      )}
    </>
  );
}
