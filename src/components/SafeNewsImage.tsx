"use client";

import React, { useEffect, useState } from "react";
import { Newspaper } from "lucide-react";

type SafeNewsImageProps = {
  src?: string | null;
  alt: string;
  category?: string;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
};

function isValidImageUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length < 4) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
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
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  const validSrc = isValidImageUrl(src) ? src.trim() : null;

  if (!validSrc || hasError) {
    return (
      <div
        role="img"
        aria-label={alt || "Nexativa News"}
        className={`relative overflow-hidden select-none bg-gradient-to-br from-[#0d1924] via-[#102430] to-[#0a1017] flex flex-col items-center justify-center text-center ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_25%_20%,rgba(229,178,66,0.35),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(56,189,248,0.22),transparent_55%)]"
        />
        <div className="relative z-10 flex flex-col items-center justify-center gap-1.5 px-3">
          <div
            className={`rounded-xl bg-[#e5b242]/15 border border-[#e5b242]/35 flex items-center justify-center text-[#e5b242] shadow-sm ${
              compact ? "w-8 h-8" : "w-11 h-11"
            }`}
          >
            <Newspaper className={compact ? "w-4 h-4" : "w-5 h-5"} />
          </div>
          {!compact && category && (
            <span className="px-2.5 py-0.5 rounded-full bg-black/50 border border-amber-400/30 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              {category}
            </span>
          )}
          <span
            className={`font-serif font-black tracking-[0.18em] text-white/80 uppercase ${
              compact ? "text-[8px]" : "text-[11px]"
            }`}
          >
            NEXATIVA NEWS
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <img
        src={validSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`object-cover ${imgClassName}`}
      />
    </div>
  );
}
