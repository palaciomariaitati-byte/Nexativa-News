import type { MetadataRoute } from "next";
import { tenantConfig } from "@/lib/tenantConfig";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${domain}/`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1.0,
    },
    {
      url: `${domain}/sumate`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${domain}/llms.txt`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];

  try {
    const supabase = createServerSupabaseClient();
    const { data: articles, error } = await supabase
      .from("articles")
      .select("id, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(1000);

    if (error || !articles) {
      return staticRoutes;
    }

    const articleRoutes: MetadataRoute.Sitemap = articles.map((article) => ({
      url: `${domain}/noticias/${article.id}`,
      lastModified: article.created_at ? new Date(article.created_at) : now,
      changeFrequency: "daily",
      priority: 0.8,
    }));

    return [...staticRoutes, ...articleRoutes];
  } catch {
    return staticRoutes;
  }
}
