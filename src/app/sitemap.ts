import type { MetadataRoute } from "next";
import { allReleases } from "@/content";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/about", "/music", "/videos", ...allReleases.map((r) => `/music/${r.slug}`)].map((p) => ({ url: `${SITE_URL}${p}` }));
}
