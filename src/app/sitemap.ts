import { MetadataRoute } from "next";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getMarketDirectoryData } from "@/lib/market/db";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://www.nexativanews.com.ar";
  const supabase = createServerSupabaseClient();

  // Rutas estáticas base
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "always", priority: 1.0 },
    { url: `${baseUrl}/market`, lastModified: new Date(), changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/cultura`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
  ];

  // Obtener tiendas de Nora Market
  let marketStoreRoutes: MetadataRoute.Sitemap = [];
  try {
    const { stores: marketStores } = await getMarketDirectoryData();
    marketStoreRoutes = marketStores.map((ms) => ({
      url: `${baseUrl}/tienda/${ms.slug}`,
      lastModified: new Date(ms.updated_at || new Date()),
      changeFrequency: "daily",
      priority: 0.8,
    }));
  } catch { }

  // Obtener productos
  const { data: products } = await supabase.from("products").select("id, updated_at");
  const productRoutes: MetadataRoute.Sitemap = (products || []).map((p) => ({
    url: `${baseUrl}/product/${p.id}`,
    lastModified: new Date(p.updated_at || new Date()),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Obtener tiendas
  const { data: stores } = await supabase.from("stores").select("id, created_at");
  const storeRoutes: MetadataRoute.Sitemap = (stores || []).map((s) => ({
    url: `${baseUrl}/store/${s.id}`,
    lastModified: new Date(s.created_at || new Date()),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  // Obtener obras culturales (publicadas)
  const { data: cultural } = await supabase.from("cultural_posts").select("id, updated_at").eq("status", "published");
  const culturalRoutes: MetadataRoute.Sitemap = (cultural || []).map((c) => ({
    url: `${baseUrl}/cultura/${c.id}`,
    lastModified: new Date(c.updated_at || new Date()),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Obtener noticias locales (sin external_url o con string vacío)
  const { data: news } = await supabase.from("articles").select("id, updated_at, external_url").eq("status", "published");

  const localNews = (news || []).filter(n => !n.external_url || n.external_url.trim() === "");

  const newsRoutes: MetadataRoute.Sitemap = localNews.map((n) => ({
    url: `${baseUrl}/noticias/${n.id}`,
    lastModified: new Date(n.updated_at || new Date()),
    changeFrequency: "daily",
    priority: 0.9,
  }));

  return [...staticRoutes, ...marketStoreRoutes, ...productRoutes, ...storeRoutes, ...culturalRoutes, ...newsRoutes];
}
