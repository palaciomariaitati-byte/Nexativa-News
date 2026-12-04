import { NextResponse } from "next/server";
import supabaseAdmin from "@/lib/supabase/admin";
import {
  checkRateLimit,
  extractLey11723Meta,
  getClientIp,
} from "@/lib/securityHardening";

export const dynamic = "force-dynamic";

const DIGEST_CACHE_TTL_MS = 15_000;
const digestCache = new Map<string, { ts: number; payload: any }>();
const digestInFlight = new Map<string, Promise<any>>();

type ScopeKey = "LOCAL" | "PROVINCIAL" | "NACIONAL";

interface RawArticle {
  id: string;
  title: string;
  excerpt?: string | null;
  image_url?: string | null;
  category?: string | null;
  created_at: string;
  external_url?: string | null;
}

function classifyScope(article: RawArticle): ScopeKey {
  const cat = String(article.category || "").trim().toLowerCase();
  const hay = `${article.title || ""} ${article.excerpt || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (/\bituzaingo\b|\byacyreta\b/.test(hay)) return "LOCAL";
  if (/\bcorrientes\b|\bparana\b|\blitoral\b|\bmisiones\b|\bgoya\b|\bpaso de los libres\b/.test(hay)) {
    return "PROVINCIAL";
  }
  if (cat === "local") return "LOCAL";
  if (cat === "provincial") return "PROVINCIAL";
  return "NACIONAL";
}

function normalizeTitleTokens(title: string): Set<string> {
  const clean = String(title || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  return new Set(clean);
}

function isSimilarHeadline(a: string, b: string): boolean {
  const ta = normalizeTitleTokens(a);
  const tb = normalizeTitleTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let inter = 0;
  for (const w of ta) {
    if (tb.has(w)) inter += 1;
  }
  const minLen = Math.min(ta.size, tb.size);
  return minLen > 0 && inter / minLen >= 0.55;
}

function scoreArticle(article: RawArticle, scope: ScopeKey): number {
  const hay = `${article.title || ""} ${article.excerpt || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  let score = scope === "LOCAL" ? 300 : scope === "PROVINCIAL" ? 200 : 100;
  if (/\bargentin|\bdolar|\beconomia|\binflacion|\byacyreta|\bituzaingo|\bcorrientes\b/.test(hay)) {
    score += 35;
  }
  if (article.image_url) score += 10;
  const ageHours = Math.max(0, (Date.now() - Date.parse(article.created_at)) / 3_600_000);
  score -= Math.min(30, ageHours);
  return score;
}

export async function GET(request: Request) {
  const rl = checkRateLimit(`top-digest:${getClientIp(request)}`, 150, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Límite de consultas alcanzado.", articles: [] },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawHours = Number.parseInt(searchParams.get("hours") || "24", 10);
    const hours = Number.isFinite(rawHours) ? Math.min(Math.max(rawHours, 1), 72) : 24;
    const rawLimit = Number.parseInt(searchParams.get("limit") || "5", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 5) : 5;

    const cacheKey = `${hours}:${limit}`;
    const cached = digestCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < DIGEST_CACHE_TTL_MS) {
      return NextResponse.json(cached.payload, {
        headers: { "Cache-Control": "public, max-age=15" },
      });
    }

    const existingFlight = digestInFlight.get(cacheKey);
    if (existingFlight) {
      const shared = await existingFlight;
      return NextResponse.json(shared, {
        status: shared.ok ? 200 : 500,
        headers: { "Cache-Control": "public, max-age=15" },
      });
    }

    const job = (async () => {
      const cutoffIso = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    const [regionalRes, nationalRes] = await Promise.all([
      supabaseAdmin
        .from("articles")
        .select("id, title, excerpt, image_url, category, created_at, external_url")
        .eq("status", "published")
        .in("category", ["local", "provincial"])
        .gte("created_at", cutoffIso)
        .order("created_at", { ascending: false })
        .limit(25),
      supabaseAdmin
        .from("articles")
        .select("id, title, excerpt, image_url, category, created_at, external_url")
        .eq("status", "published")
        .in("category", ["nacional", "economia", "deportes", "politica", "tecnologia"])
        .gte("created_at", cutoffIso)
        .order("created_at", { ascending: false })
        .limit(60),
    ]);

    if (regionalRes.error && nationalRes.error) {
      return { ok: false, error: regionalRes.error.message, articles: [] };
    }

    const poolMap = new Map<string, RawArticle>();
    for (const r of [...(regionalRes.data || []), ...(nationalRes.data || [])]) {
      if (r?.id && !poolMap.has(r.id)) poolMap.set(r.id, r as RawArticle);
    }

    const scored = [...poolMap.values()].map((art) => {
      const scope = classifyScope(art);
      const legal = extractLey11723Meta(art.title, art.excerpt, art.external_url);
      return {
        ...art,
        scope,
        score: scoreArticle(art, scope),
        fuente: legal.fuente,
        attribution: legal.attribution,
        ley11723Summary: legal.shortSummary,
        portalUrl: `https://www.nexativanews.com.ar/noticias/${art.id}`,
      };
    });

    const pickByScope = (scopeKey: ScopeKey, maxTake: number, picked: typeof scored) => {
      const candidates = scored
        .filter((a) => a.scope === scopeKey)
        .sort((a, b) => b.score - a.score);
      for (const c of candidates) {
        if (picked.length >= limit || maxTake <= 0) break;
        if (picked.some((p) => p.id === c.id || isSimilarHeadline(p.title, c.title))) continue;
        picked.push(c);
        maxTake -= 1;
      }
    };

    const selected: typeof scored = [];
    pickByScope("LOCAL", 2, selected);
    pickByScope("PROVINCIAL", 2, selected);
    pickByScope("NACIONAL", limit - selected.length, selected);

    if (selected.length < limit) {
      for (const c of scored.sort((a, b) => b.score - a.score)) {
        if (selected.length >= limit) break;
        if (selected.some((p) => p.id === c.id || isSimilarHeadline(p.title, c.title))) continue;
        selected.push(c);
      }
    }

    const payload = {
      ok: true,
      count: selected.length,
      hours,
      articles: selected,
    };
    digestCache.set(cacheKey, { ts: Date.now(), payload });
    return payload;
    })().finally(() => {
      digestInFlight.delete(cacheKey);
    });

    digestInFlight.set(cacheKey, job);
    const result = await job;
    return NextResponse.json(result, {
      status: result.ok ? 200 : 500,
      headers: { "Cache-Control": "public, max-age=15" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return NextResponse.json({ ok: false, error: message, articles: [] }, { status: 500 });
  }
}
