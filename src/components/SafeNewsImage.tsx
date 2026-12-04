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
}: SafeNewsImageProps) {
  const cleanPrimary = sanitizeNewsImageUrl(src);
  const dynamicFallback = `/api/news/card-image?title=${encodeURIComponent(
    alt || "Nexativa News"
  )}&cat=${encodeURIComponent(category || "NOTICIAS")}`;
  const staticFallback = "/media/news-fallback.svg";

  const [stage, setStage] = useState<"primary" | "card" | "static">(
    cleanPrimary ? "primary" : "card"
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setStage(cleanPrimary ? "primary" : "card");
  }, [cleanPrimary]);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) {
      setStage((prev) => (prev === "primary" ? "card" : "static"));
    }
  }, [stage, cleanPrimary]);

  const activeSrc =
    stage === "primary" && cleanPrimary
      ? cleanPrimary
      : stage === "card"
        ? dynamicFallback
        : staticFallback;

  return (
    <div className={`relative overflow-hidden bg-[#0b151e] ${className}`}>
      <img
        ref={imgRef}
        src={activeSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => {
          setStage((prev) => {
            if (prev === "primary") return "card";
            if (prev === "card") return "static";
            return prev;
          });
        }}
        className={`object-cover ${imgClassName}`}
      />
    </div>
  );
}
