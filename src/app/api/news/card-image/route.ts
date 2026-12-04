import { NextRequest } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/securityHardening";

export const dynamic = "force-dynamic";

function sanitizePlainText(value: string, maxLen: number): string {
  return String(value || "")
    .replace(/[\u0000-\u001F\u007F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function escapeXml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars = 36, maxLines = 4): string[] {
  const words = String(text || "Cobertura Nexativa News").trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
  }
  return lines.length > 0 ? lines : ["Actualidad • Nexativa News"];
}

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`card-image:${getClientIp(req)}`, 150, 60_000);
  if (!rl.allowed) {
    return new Response("Too Many Requests", {
      status: 429,
      headers: { "Retry-After": String(rl.retryAfterSec) },
    });
  }

  const rawTitle = sanitizePlainText(
    req.nextUrl.searchParams.get("title") || "Actualidad • Ituzaingó & Litoral",
    140
  );
  const rawCat = sanitizePlainText(req.nextUrl.searchParams.get("cat") || "NOTICIAS", 32);
  const rawSource = sanitizePlainText(req.nextUrl.searchParams.get("source") || "", 48);

  const category = rawCat.toUpperCase().slice(0, 26) || "NOTICIAS";
  const lines = wrapLines(rawTitle, 34, 3);
  const sourceLabel = rawSource
    ? `Fuente: ${rawSource.slice(0, 32)} • Vía Nexativa News`
    : "Ituzaingó • Corrientes • Argentina";

  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="86" y="${265 + idx * 62}" font-family="Georgia, Times New Roman, serif" font-size="48" font-weight="800" fill="#ffffff">${escapeXml(
          line
        )}</text>`
    )
    .join("\n  ");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#071018"/>
      <stop offset="55%" stop-color="#10212e"/>
      <stop offset="100%" stop-color="#081119"/>
    </linearGradient>
    <radialGradient id="g1" cx="18%" cy="20%" r="55%">
      <stop offset="0%" stop-color="#e5b242" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#e5b242" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="85%" cy="85%" r="50%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#g1)"/>
  <rect width="1200" height="630" fill="url(#g2)"/>
  <rect x="42" y="42" width="1116" height="546" rx="26" fill="none" stroke="#e5b242" stroke-opacity="0.32" stroke-width="2"/>
  <rect x="86" y="106" width="290" height="44" rx="22" fill="#e5b242" fill-opacity="0.18" stroke="#e5b242" stroke-opacity="0.55"/>
  <text x="231" y="135" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="900" fill="#f7d581" text-anchor="middle" letter-spacing="2.5">${escapeXml(
    category
  )}</text>
  <text x="1110" y="135" font-family="Georgia, Times New Roman, serif" font-size="24" font-weight="900" fill="#e5b242" text-anchor="end" letter-spacing="3">NEXATIVA NEWS</text>
  ${titleSvg}
  <rect x="86" y="465" width="150" height="5" rx="2.5" fill="#e5b242"/>
  <text x="86" y="518" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="600" fill="#cbd5e1">${escapeXml(
    sourceLabel
  )}</text>
  <text x="1110" y="518" font-family="Consolas, monospace" font-size="20" font-weight="700" fill="#38bdf8" text-anchor="end">www.nexativanews.com.ar</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
