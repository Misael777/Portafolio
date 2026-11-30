import type { MetadataRoute } from "next";
import { LOCALES, localePath } from "@/lib/profile";
import { SITE_URL } from "@/lib/site";

/** Una entrada por idioma, cada una con su alternativa (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}${localePath(l)}`]));
  return LOCALES.map((l) => ({
    url: `${SITE_URL}${localePath(l)}`,
    changeFrequency: "monthly",
    priority: l === "en" ? 1 : 0.9,
    alternates: { languages },
  }));
}
