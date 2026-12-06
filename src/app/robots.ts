import type { MetadataRoute } from "next";
import { tenantConfig } from "@/lib/tenantConfig";

export default function robots(): MetadataRoute.Robots {
  const domain = tenantConfig.domain.replace(/\/+$/, "");

  return {
    rules: [
      {
        userAgent: [
          "*",
          "Googlebot",
          "Bingbot",
          "GPTBot",
          "ClaudeBot",
          "PerplexityBot",
        ],
        allow: ["/", "/llms.txt", "/sitemap.xml"],
        disallow: ["/api/admin/", "/admin/"],
      },
    ],
    sitemap: `${domain}/sitemap.xml`,
    host: domain,
  };
}
