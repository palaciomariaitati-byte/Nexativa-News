"use client";

import React, { useEffect, useRef, useState } from "react";

type SafeNewsImageProps = {
  src?: string | null;
  alt: string;
  category?: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
};

export function sanitizeNewsImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const decoded = url
    .trim()
    .replace(/&amp;/gi, "&")
    .replace(/&#38;/g, "&");
  if (!decoded || decoded.length < 5) return null;
  if (/1x1|spacer|pixel\.gif|blank\.gif|about:blank|data:image\/gif/i.test(decoded)) {
    return null;
  }
  if (decoded.startsWith("/")) return decoded;
  try {
    const parsed = new URL(decoded);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export default function SafeNewsImage({
  src,
  alt,
  category,
  className = "w-full h-full",
  imgClassName = "w-full h-full object-cover",
  compact = false,
}: SafeNewsImageProps) {
  const cleanPrimary = sanitizeNewsImageUrl(src);
  const categoryLabel = (category || "NOTICIAS").toUpperCase().slice(0, 22);
  const dynamicFallback = `/api/news/card-image?title=${encodeURIComponent(
    (alt || "Nexativa News").slice(0, 120)
  )}&cat=${encodeURIComponent(categoryLabel)}`;

  const [stage, setStage] = useState<"primary" | "card" | "inline">(
    cleanPrimary ? "primary" : "card"
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setStage(cleanPrimary ? "primary" : "card");
  }, [cleanPrimary]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setStage((prev) => (prev === "primary" ? "card" : "inline"));
    }
  }, [stage, cleanPrimary]);

  if (stage === "inline") {
    return (
      <div
        role="img"
        aria-label={alt || "Nexativa News"}
        className={`relative overflow-hidden bg-gradient-to-br from-[#07111a] via-[#0f2332] to-[#071018] flex flex-col justify-between border border-amber-400/20 ${
          compact ? "p-2.5" : "p-4 sm:p-5"
        } ${className}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            background:
              "radial-gradient(circle at 18% 20%, rgba(229,178,66,0.35), transparent 55%), radial-gradient(circle at 85% 85%, rgba(34,211,238,0.25), transparent 50%)",
          }}
        />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="inline-block rounded-full border border-amber-400/45 bg-amber-400/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-200 truncate">
            {categoryLabel}
          </span>
          {!compact && (
            <span className="text-[9px] font-serif font-bold tracking-wider text-amber-300/80 shrink-0">
              NEXATIVA NEWS
            </span>
          )}
        </div>
        <div className="relative z-10 space-y-1">
          <p
            className={`font-serif font-bold text-white/95 leading-snug ${
              compact ? "text-[10px] line-clamp-2" : "text-xs sm:text-sm line-clamp-3"
            }`}
          >
            {alt || "Actualidad • Ituzaingó & Litoral"}
          </p>
          {!compact && (
            <span className="block text-[9px] font-mono text-cyan-300/80">
              nexativanews.com.ar
            </span>
          )}
        </div>
      </div>
    );
  }

  const activeSrc = stage === "primary" && cleanPrimary ? cleanPrimary : dynamicFallback;

  return (
    <div className={`relative overflow-hidden bg-[#0b151e] ${className}`}>
      <img
        ref={imgRef}
        src={activeSrc}
        alt=""
        aria-label={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          setStage((prev) => (prev === "primary" ? "card" : "inline"));
        }}
        className={`object-cover ${imgClassName}`}
      />
    </div>
  );
}
