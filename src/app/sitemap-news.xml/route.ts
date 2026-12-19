import { NextResponse } from "next/server";
import { tenantConfig } from "@/lib/tenantConfig";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

  let articles: Array<{ id: string; title: string; created_at: string }> = [];

  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("articles")
      .select("id, title, created_at")
      .eq("status", "published")
      .gte("created_at", twoDaysAgo)
      .order("created_at", { ascending: false })
      .limit(1000);

    if (!error && Array.isArray(data)) {
      articles = data as Array<{ id: string; title: string; created_at: string }>;
    }
  } catch {
    articles = [];
  }

  const urlsXml = articles
    .map((article) => {
      const loc = `${domain}/noticias/${article.id}`;
      const pubDate = new Date(article.created_at).toISOString();
      const title = escapeXml(article.title || "Noticia de Nexativa News");
      return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(tenantConfig.siteName)}</news:name>
        <news:language>es</news:language>
      </news:publication>
      <news:publication_date>${pubDate}</news:publication_date>
      <news:title>${title}</news:title>
    </news:news>
  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urlsXml}
</urlset>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "s-maxage=300, stale-while-revalidate=600",
    },
  });
}
