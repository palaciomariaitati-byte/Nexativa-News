"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, Smartphone, X } from "lucide-react";

const DISMISS_KEY = "nexativa_pwa_prompt_dismissed";

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIosSafari, setIsIosSafari] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Registrar Service Worker oficial para habilitar instalación PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/noraitu-sw.js").catch(() => {});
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
    if (isIos && isSafari) {
      setIsIosSafari(true);
    }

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
    } catch {}
  };

  const handleInstall = async () => {
    const promptEvent = deferredPrompt || (window as any).__nexativaDeferredPwaPrompt;
    if (!promptEvent) return;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === "accepted") {
        setIsStandalone(true);
      }
      (window as any).__nexativaDeferredPwaPrompt = null;
      setDeferredPrompt(null);
    } catch {}
  };

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIosSafari) return null;

  return (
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
            {deferredPrompt ? (
              <p className="text-[11px] text-slate-300 leading-snug truncate">
                Instalá la app web gratis, liviana y sin ocupar espacio.
              </p>
            ) : (
              <p className="text-[11px] text-amber-200/95 leading-snug">
                En iPhone: tocá <strong>Compartir ⬆️</strong> y luego{" "}
                <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer shadow"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar App</span>
            </button>
          )}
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
  );
}
