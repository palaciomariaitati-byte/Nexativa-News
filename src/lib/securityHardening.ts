import dns from "node:dns/promises";
import net from "node:net";
import { NextResponse } from "next/server";

const rateBuckets = new Map<string, number[]>();

export function isPrivateOrReservedIp(ip: string): boolean {
  const cleaned = String(ip || "").trim().toLowerCase();
  if (!cleaned) return true;
  if (cleaned.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(cleaned.slice(7));
  }

  const ver = net.isIP(cleaned);
  if (ver === 4) {
    const parts = cleaned.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (ver === 6) {
    if (cleaned === "::" || cleaned === "::1") return true;
    if (cleaned.startsWith("fc") || cleaned.startsWith("fd")) return true;
    if (/^fe[89ab]/i.test(cleaned)) return true;
    return false;
  }

  return true;
}

export async function assertSafePublicHttpUrl(rawUrl: string): Promise<
  | { safe: true; url: string }
  | { safe: false; reason: string }
> {
  const raw = String(rawUrl || "").trim();
  if (!raw || raw.length > 2048) {
    return { safe: false, reason: "URL vacía o demasiado extensa" };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { safe: false, reason: "URL malformada" };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { safe: false, reason: "Solo se permite protocolo HTTP/HTTPS público" };
  }
  if (parsed.username || parsed.password) {
    return { safe: false, reason: "Credenciales embebidas bloqueadas" };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa")
  ) {
    return { safe: false, reason: "Host interno bloqueado (anti-SSRF)" };
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return { safe: false, reason: "IP privada o loopback bloqueada (anti-SSRF)" };
    }
    return { safe: true, url: parsed.toString() };
  }

  try {
    const resolved = await dns.lookup(host, { all: true, verbatim: true });
    if (!Array.isArray(resolved) || resolved.length === 0) {
      return { safe: false, reason: "DNS sin registros" };
    }
    for (const rec of resolved) {
      if (isPrivateOrReservedIp(rec.address)) {
        return { safe: false, reason: "DNS resuelve a rango privado (anti-SSRF)" };
      }
    }
  } catch {
    return { safe: false, reason: "No se pudo resolver DNS del host" };
  }

  return { safe: true, url: parsed.toString() };
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip") || "local";
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests = 100,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const active = (rateBuckets.get(bucketKey) || []).filter((t) => t > cutoff);

  if (active.length >= maxRequests) {
    rateBuckets.set(bucketKey, active);
    const oldest = active[0] || now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }

  active.push(now);
  rateBuckets.set(bucketKey, active);
  if (rateBuckets.size > 800) {
    for (const [k, list] of rateBuckets.entries()) {
      const f = list.filter((t) => t > cutoff);
      if (f.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, f);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

export async function assertAdminOrInternalAuth(req: Request): Promise<NextResponse | null> {
  const validSecrets = [
    process.env.INTERNAL_API_SECRET,
    process.env.ADMIN_TOKEN,
    process.env.ADMIN_SECRET,
    process.env.CRON_SECRET,
    process.env.NEXORA_SYNC_SECRET,
    process.env.WORKER_API_SECRET,
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  const authHeader = String(req.headers.get("authorization") || "").trim();
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const provided = String(
    req.headers.get("x-internal-secret") ||
      req.headers.get("x-admin-token") ||
      req.headers.get("x-nexora-secret") ||
      req.headers.get("x-worker-secret") ||
      bearer ||
      ""
  ).trim();

  if (provided && validSecrets.includes(provided)) {
    return null;
  }

  const { getStaffRole } = await import("@/app/admin/actions");
  const staffRole = await getStaffRole().catch(() => null);
  if (staffRole === "admin" || staffRole === "editor" || staffRole === "staff") {
    return null;
  }

  return NextResponse.json(
    { ok: false, error: "No autorizado: se requiere sesión administrativa o token interno válido." },
    { status: 401 }
  );
}

const DOMAIN_SOURCE_LABELS: Record<string, string> = {
  "lanacion.com.ar": "La Nación",
  "infobae.com": "Infobae",
  "clarin.com": "Clarín",
  "cadena4.com.ar": "Cadena 4",
  "ellitoral.com.ar": "El Litoral",
  "diarioepoca.com": "Diario Época",
  "economis.com.ar": "Economis",
  "misionesonline.net": "MisionesOnline",
  "radiodos.com.ar": "Radio Dos",
  "radionord.com.ar": "Radio Nord",
  "elterritorio.com.ar": "El Territorio",
  "tn.com.ar": "TN",
  "ambito.com": "Ámbito",
  "perfil.com": "Perfil",
  "argentina.gob.ar": "Argentina.gob.ar",
};

export function extractLey11723Meta(
  rawTitle: string,
  rawExcerpt?: string | null,
  externalUrl?: string | null
) {
  const titleClean = String(rawTitle || "Noticia Nexativa News")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  let cleanTitle = titleClean;
  let sourceFromTitle = "";
  const m = titleClean.match(/^(.{12,}?)\s+[-–—|]\s+([^|\-–—]{2,48})$/);
  if (m) {
    const candidate = m[2].trim();
    if (/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(candidate) && !/^\d+$/.test(candidate)) {
      cleanTitle = m[1].trim();
      sourceFromTitle = candidate;
    }
  }

  let sourceFromUrl = "";
  if (externalUrl && /^https?:\/\//i.test(externalUrl)) {
    try {
      const host = new URL(externalUrl).hostname.toLowerCase().replace(/^www\./, "");
      if (host && host !== "news.google.com" && !host.endsWith("nexativanews.com.ar")) {
        for (const [dom, label] of Object.entries(DOMAIN_SOURCE_LABELS)) {
          if (host === dom || host.endsWith(`.${dom}`)) {
            sourceFromUrl = label;
            break;
          }
        }
        if (!sourceFromUrl) sourceFromUrl = host;
      }
    } catch {
      // ignore invalid external url
    }
  }

  const fuente = sourceFromTitle || sourceFromUrl || "Redacción Nexativa News";
  const excerptClean = String(rawExcerpt || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const shortSummary =
    excerptClean.length > 180 ? `${excerptClean.slice(0, 179).trim()}…` : excerptClean;

  return {
    cleanTitle,
    fuente,
    attribution: `Fuente: ${fuente} • Vía Nexativa News`,
    shortSummary,
  };
}
