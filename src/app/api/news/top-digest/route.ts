import { NextResponse } from "next/server";
import supabaseAdmin from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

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
  try {
    const { searchParams } = new URL(request.url);
    const rawHours = Number.parseInt(searchParams.get("hours") || "24", 10);
    const hours = Number.isFinite(rawHours) ? Math.min(Math.max(rawHours, 1), 72) : 24;
    const rawLimit = Number.parseInt(searchParams.get("limit") || "5", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 5) : 5;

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
      return NextResponse.json(
        { ok: false, error: regionalRes.error.message, articles: [] },
        { status: 500 }
      );
    }

    const poolMap = new Map<string, RawArticle>();
    for (const r of [...(regionalRes.data || []), ...(nationalRes.data || [])]) {
      if (r?.id && !poolMap.has(r.id)) poolMap.set(r.id, r as RawArticle);
    }

    const scored = [...poolMap.values()].map((art) => {
      const scope = classifyScope(art);
      return {
        ...art,
        scope,
        score: scoreArticle(art, scope),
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

    return NextResponse.json({
      ok: true,
      count: selected.length,
      hours,
      articles: selected,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error inesperado";
    return NextResponse.json({ ok: false, error: message, articles: [] }, { status: 500 });
  }
}
