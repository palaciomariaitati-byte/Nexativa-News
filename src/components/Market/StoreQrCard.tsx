"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, QrCode, Share2 } from "lucide-react";

interface StoreQrCardProps {
  storeUrl: string;
  storeName: string;
  slug: string;
  initialQrDataUrl?: string | null;
}

export default function StoreQrCard({
  storeUrl,
  storeName,
  slug,
  initialQrDataUrl,
}: StoreQrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>(initialQrDataUrl || "");
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!initialQrDataUrl && storeUrl) {
      QRCode.toDataURL(storeUrl, {
        width: 512,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#0B0F19",
          light: "#FFFFFF",
        },
      })
        .then((url) => {
          if (active) setQrDataUrl(url);
        })
        .catch((err) => console.warn("[StoreQrCard QR Error]:", err));
    }
    return () => {
      active = false;
    };
  }, [initialQrDataUrl, storeUrl]);

  const handleDownloadPng = async () => {
    try {
      setDownloading(true);
      const hiResUrl = await QRCode.toDataURL(storeUrl, {
        width: 1024,
        margin: 3,
        errorCorrectionLevel: "H",
        color: {
          dark: "#0B0F19",
          light: "#FFFFFF",
        },
      });
      const link = document.createElement("a");
      link.href = hiResUrl;
      link.download = `qr-tienda-${slug}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("[QR Download Error]:", err);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${storeName} — Nora Market Ituzaingó`,
          text: `Visitá el catálogo oficial de ${storeName} en Nexativa News`,
          url: storeUrl,
        });
        return;
      } catch {}
    }
    await handleCopy();
  };

  return (
    <div className="rounded-2xl border border-amber-500/25 bg-[#0b1018]/90 p-5 flex flex-col items-center text-center shadow-xl">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#e5b242] mb-3">
        <QrCode className="w-3.5 h-3.5" />
        <span>QR Oficial de Tienda</span>
      </div>

      <div className="bg-white p-3 rounded-2xl shadow-lg border border-amber-500/20 mb-3">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`Código QR de ${storeName}`}
            className="w-40 h-40 sm:w-44 sm:h-44 object-contain"
          />
        ) : (
          <div className="w-40 h-40 sm:w-44 sm:h-44 bg-slate-100 rounded-xl animate-pulse flex items-center justify-center text-xs text-slate-400">
            Generando QR...
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400 leading-snug mb-3 max-w-[230px]">
        Escaneá para abrir o compartir la vidriera de{" "}
        <span className="text-slate-200 font-semibold">{storeName}</span>.
      </p>

      <div className="w-full space-y-2">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!qrDataUrl || downloading}
          className="w-full py-2.5 px-3 rounded-xl bg-[#e5b242] hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{downloading ? "Generando PNG..." : "Descargar QR (PNG)"}</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-amber-400" />
                <span>Copiar URL</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-cyan-400" />
            <span>Compartir</span>
          </button>
        </div>
      </div>
    </div>
  );
}
