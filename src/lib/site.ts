import type { Metadata } from "next";
import { LOCALES, localePath, profile, type Locale } from "@/lib/profile";

/**
 * URL pública del sitio (para OG, canonical, sitemap y JSON-LD).
 * NEXT_PUBLIC_SITE_URL manda si existe; en Vercel se usa el dominio de producción que Vercel
 * expone en el build (VERCEL_PROJECT_PRODUCTION_URL), así los previews también apuntan a producción.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");

export const OG_LOCALE: Record<Locale, string> = { en: "en_US", es: "es_PE" };
export const LANGUAGE_NAME: Record<Locale, string> = { en: "English", es: "Español" };

export const languageAlternates = () => ({
  ...Object.fromEntries(LOCALES.map((l) => [l, localePath(l)])),
  "x-default": localePath("en"),
});

export function siteMetadata(locale: Locale): Metadata {
  const title = `${profile.name} — ${profile.role}`;
  const description = profile.summary[locale];
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    applicationName: `${profile.name} · Portfolio`,
    authors: [{ name: profile.name, url: profile.contact.github }],
    creator: profile.name,
    alternates: { canonical: localePath(locale), languages: languageAlternates() },
    openGraph: {
      type: "profile",
      url: localePath(locale),
      siteName: profile.name,
      title,
      description,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      firstName: profile.shortName.first,
      lastName: profile.shortName.last,
    },
    twitter: { card: "summary_large_image", title, description },
    formatDetection: { telephone: false },
  };
}

/** JSON-LD schema.org/Person con datos que ya están publicados en la página. */
export function personJsonLd(locale: Locale) {
  const p = profile;
  const current = p.experience[0];
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: p.name,
    jobTitle: p.role,
    description: p.summary[locale],
    url: `${SITE_URL}${localePath(locale)}`,
    email: `mailto:${p.contact.email}`,
    sameAs: [p.contact.github, p.contact.linkedin].filter(Boolean),
    address: { "@type": "PostalAddress", addressLocality: "Lima", addressCountry: "PE" },
    // solo la empresa, sin la cuenta/cliente (regla de confidencialidad)
    worksFor: { "@type": "Organization", name: current.org.en.split(" — ")[0] },
    alumniOf: { "@type": "CollegeOrUniversity", name: "Pontificia Universidad Católica del Perú" },
    knowsAbout: p.skills.map((s) => s.title.en),
  };
}
