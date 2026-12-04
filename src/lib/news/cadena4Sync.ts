import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface Cadena4ArticleItem {
  title: string;
  excerpt: string;
  link: string;
  imageUrl: string | null;
  pubDate: string;
}

export interface Cadena4SyncResult {
  ok: boolean;
  sourceEndpoint: string | null;
  fetched: number;
  inserted: number;
  skipped: number;
  message: string;
  error?: string;
}

const REQUEST_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "application/json, application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
};

function notifyNoraChannelPublisher(article: {
  id: string;
  title: string;
  excerpt?: string | null;
  image_url?: string | null;
  category?: string | null;
  created_at?: string | null;
}) {
  const workerBase = String(process.env.NORA_WORKER_URL || "").trim().replace(/\/+$/, "");
  if (!workerBase || !article?.id) return;

  const secret = String(process.env.NEXORA_SYNC_SECRET || "").trim();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (secret) headers["x-nexora-secret"] = secret;

  void fetch(`${workerBase}/api/wa/channel/publish`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      article,
      force: false,
      triggerSource: "cadena4_sync",
    }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {
    // No bloquear la sincronización editorial si worker-wa no está accesible
  });
}

function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  return input
    .replace(/<!\[CDATA\[/g, "")
    .replace(/\]\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;|&apos;/g, "'")
    .replace(/&#8211;|&#8212;/g, "—")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#8216;|&#8217;/g, "'")
    .replace(/&#8230;/g, "...")
    .replace(/&nbsp;/g, " ");
}

function stripHtml(input: string, maxLen = 220): string {
  const clean = decodeHtmlEntities(input)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return "Nota oficial de Cadena 4 (Ituzaingó, Corrientes).";
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trim()}…` : clean;
}

function extractImageFromHtml(html: string): string | null {
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] || null;
}

function parseRssItems(xml: string): Cadena4ArticleItem[] {
  const items: Cadena4ArticleItem[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const titleRaw = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "";
    const linkRaw = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i)?.[1] || "";
    const descRaw =
      block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] ||
      block.match(/<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i)?.[1] ||
      "";
    const pubDateRaw = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] || "";

    const mediaUrl =
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
      block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
      block.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ||
      extractImageFromHtml(decodeHtmlEntities(descRaw));

    const title = stripHtml(titleRaw, 180);
    const link = decodeHtmlEntities(linkRaw).trim();
    if (!title || !link) continue;

    let isoDate = new Date().toISOString();
    if (pubDateRaw) {
      const parsed = new Date(decodeHtmlEntities(pubDateRaw).trim());
      if (!Number.isNaN(parsed.getTime())) {
        isoDate = parsed.toISOString();
      }
    }

    items.push({
      title,
      excerpt: stripHtml(descRaw, 220),
      link,
      imageUrl: mediaUrl && mediaUrl.startsWith("http") ? mediaUrl : null,
      pubDate: isoDate,
    });

    if (items.length >= 12) break;
  }

  return items;
}

async function fetchWithTimeout(url: string, timeoutMs = 10000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      headers: REQUEST_HEADERS,
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCadena4Articles(): Promise<{
  endpoint: string | null;
  items: Cadena4ArticleItem[];
}> {
  // 1. Intentar WordPress REST API oficial
  const wpEndpoint = "https://www.cadena4.com.ar/wp-json/wp/v2/posts?_embed&per_page=12";
  try {
    const res = await fetchWithTimeout(wpEndpoint);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const items: Cadena4ArticleItem[] = data
          .map((post: any) => {
            const title = stripHtml(post?.title?.rendered || "", 180);
            const excerpt = stripHtml(post?.excerpt?.rendered || post?.content?.rendered || "", 220);
            const link = String(post?.link || "").trim();
            const featured =
              post?._embedded?.["wp:featuredmedia"]?.[0]?.source_url ||
              post?.jetpack_featured_media_url ||
              extractImageFromHtml(post?.content?.rendered || "") ||
              null;
            const parsedDate = post?.date_gmt || post?.date;
            const pubDate = parsedDate && !Number.isNaN(new Date(parsedDate).getTime())
              ? new Date(parsedDate).toISOString()
              : new Date().toISOString();

            return {
              title,
              excerpt,
              link,
              imageUrl: typeof featured === "string" && featured.startsWith("http") ? featured : null,
              pubDate,
            };
          })
          .filter((item) => item.title && item.link);

        if (items.length > 0) {
          return { endpoint: wpEndpoint, items };
        }
      }
    }
  } catch {
    // Continuar con feeds RSS
  }

  // 2. Intentar feeds RSS estándar de Cadena 4
  const rssEndpoints = [
    "https://www.cadena4.com.ar/feed/",
    "https://www.cadena4.com.ar/rss",
  ];

  for (const endpoint of rssEndpoints) {
    try {
      const res = await fetchWithTimeout(endpoint);
      if (!res.ok) continue;
      const xml = await res.text();
      if (!xml || (!xml.includes("<item") && !xml.includes("<rss"))) continue;
      const items = parseRssItems(xml);
      if (items.length > 0) {
        return { endpoint, items };
      }
    } catch {
      // Probar siguiente endpoint
    }
  }

  return { endpoint: null, items: [] };
}

export async function syncCadena4News(): Promise<Cadena4SyncResult> {
  try {
    const { endpoint, items } = await fetchCadena4Articles();

    if (!endpoint || items.length === 0) {
      return {
        ok: false,
        sourceEndpoint: endpoint,
        fetched: 0,
        inserted: 0,
        skipped: 0,
        message: "No se pudieron obtener notas nuevas desde www.cadena4.com.ar en este momento.",
      };
    }

    const supabase = await createServerSupabaseClient();

    // Cargar URLs y títulos recientes para evitar duplicados
    const { data: existingRows } = await supabase
      .from("articles")
      .select("title, external_url")
      .order("created_at", { ascending: false })
      .limit(1000);

    const existingUrls = new Set<string>(
      (existingRows || [])
        .map((r: any) => String(r.external_url || "").trim().toLowerCase())
        .filter(Boolean)
    );
    const existingTitles = new Set<string>(
      (existingRows || [])
        .map((r: any) => String(r.title || "").trim().toLowerCase())
        .filter(Boolean)
    );

    let inserted = 0;
    let skipped = 0;

    for (const item of items) {
      const normUrl = item.link.trim().toLowerCase();
      const normTitle = item.title.trim().toLowerCase();

      if (existingUrls.has(normUrl) || existingTitles.has(normTitle)) {
        skipped++;
        continue;
      }

      const payload = {
        title: item.title,
        excerpt: item.excerpt,
        content: `<p>${item.excerpt}</p>\n\n<p><strong>Fuente oficial: Cadena 4</strong> — <a href="${item.link}" target="_blank" rel="noopener noreferrer">Leer nota completa en www.cadena4.com.ar</a></p>`,
        image_url: item.imageUrl,
        external_url: item.link,
        category: "local",
        status: "published",
        created_at: item.pubDate,
      };

      const { data: insertedRow, error: insertError } = await supabase
        .from("articles")
        .insert([payload])
        .select("id, title, excerpt, image_url, category, created_at")
        .single();
      if (!insertError) {
        inserted++;
        existingUrls.add(normUrl);
        existingTitles.add(normTitle);
        if (insertedRow?.id) {
          notifyNoraChannelPublisher(insertedRow);
        }
      } else {
        skipped++;
      }
    }

    return {
      ok: true,
      sourceEndpoint: endpoint,
      fetched: items.length,
      inserted,
      skipped,
      message:
        inserted > 0
          ? `Se importaron ${inserted} notas nuevas de Cadena 4 (${skipped} ya existentes).`
          : `Cadena 4 al día: se revisaron ${items.length} notas y todas ya estaban sincronizadas.`,
    };
  } catch (err: any) {
    console.error("[syncCadena4News] Error:", err);
    return {
      ok: false,
      sourceEndpoint: null,
      fetched: 0,
      inserted: 0,
      skipped: 0,
      message: "Ocurrió un error al sincronizar Cadena 4.",
      error: err?.message || "Unknown error",
    };
  }
}
