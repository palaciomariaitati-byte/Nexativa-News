import type { MetadataRoute } from "next";
import { tenantConfig } from "@/lib/tenantConfig";

export default function sitemap(): MetadataRoute.Sitemap {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const now = new Date();

  return [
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
}
