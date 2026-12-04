import type { MetadataRoute } from "next";
import { SEO_PAGES } from "@/lib/seo-pages";
import { SITE_CONFIG } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticLastModified = new Date("2026-12-04T00:00:00.000Z");

  return [
    {
      url: SITE_CONFIG.url,
      lastModified: staticLastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...Object.keys(SEO_PAGES).map((slug) => ({
      url: `${SITE_CONFIG.url}/${slug}`,
      lastModified: staticLastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
