"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Maximize2, QrCode, Smartphone, X } from "lucide-react";

const PORTAL_URL = "https://www.nexativanews.com.ar";

export default function PortalQrInstallCard() {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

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

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      active = false;
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDownloadPng = async () => {
    try {
      setDownloading(true);
      const hiRes = await QRCode.toDataURL(PORTAL_URL, {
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
      link.download = "QR_Nexativa_News.png";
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
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setInstalled(true);
      }
      setInstallPrompt(null);
    } catch {}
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
                onClick={() => setIsModalOpen(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Maximize2 className="w-4 h-4 text-[#e5b242]" />
                <span>Ampliar QR</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!qrDataUrl || downloading}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? "Guardando..." : "Guardar QR (PNG)"}</span>
              </button>

              {installPrompt && !installed && (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Instalar App</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modal limpio de QR ampliado para comercios o pantallas */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Código QR ampliado de Nexativa News"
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

            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-[#e5b242]">
                Nexativa News • Ituzaingó
              </span>
              <h3 className="text-xl font-serif font-bold text-white">
                Llevá Nexativa en tu Celu
              </h3>
            </div>

            <div className="bg-white p-4 rounded-2xl inline-block shadow-xl">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Código QR ampliado de Nexativa News"
                  className="w-60 h-60 sm:w-64 sm:h-64 object-contain"
                />
              )}
            </div>

            <p className="text-xs font-mono text-amber-200 break-all">{PORTAL_URL}</p>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={!qrDataUrl || downloading}
              className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-[#e5b242] hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? "Generando PNG..." : "Guardar QR (PNG Alta Resolución)"}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
