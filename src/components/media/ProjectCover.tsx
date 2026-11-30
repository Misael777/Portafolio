/* eslint-disable @next/next/no-img-element -- la media ya viene optimizada (WebP + srcset) por scripts/optimize-media.mjs;
   usar next/image consumiría la cuota de Image Optimization del plan gratuito de Vercel sin ganancia. */
import { srcSetOf, type MediaItem } from "@/lib/media";
import type { Locale, Project } from "@/lib/profile";

const ACCENTS = ["56,189,248", "129,140,248", "244,114,182", "52,211,153", "251,191,36"];

/** Portada de la tarjeta: primera imagen o póster (video / modelo 3D) del proyecto, o una portada generada si aún no hay media. */
export function ProjectCover({ project, locale, media, index, sizes }: { project: Project; locale: Locale; media: MediaItem[]; index: number; sizes: string }) {
  const first = media[0];

  if (first?.type === "image" || first?.type === "model") {
    const img = (
      <img
        src={first.srcSet[0].src}
        srcSet={srcSetOf(first)}
        sizes={sizes}
        width={first.width}
        height={first.height}
        alt={first.alt[locale]}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover"
      />
    );
    if (first.type === "image") return img;
    return (
      <div className="relative h-full w-full bg-[radial-gradient(ellipse_at_70%_30%,rgba(56,189,248,0.16),transparent_65%)]">
        {img}
        <span className="badge-3d" aria-hidden="true">
          3D
        </span>
      </div>
    );
  }
  if (first?.type === "video") {
    return (
      <div className="relative h-full w-full">
        <img src={first.poster} width={first.width} height={first.height} alt={first.alt[locale]} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        <span className="play-badge" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
    );
  }

  // Portada generada: gradiente con el color del proyecto + categoría. Decorativa.
  const rgb = ACCENTS[index % ACCENTS.length];
  return (
    <div className="generated-cover" style={{ "--rgb": rgb } as React.CSSProperties} aria-hidden="true">
      <span className="generated-cover-grid" />
      <span className="generated-cover-label">{project.category[locale]}</span>
      <span className="generated-cover-title">{project.title[locale].split(" — ")[0]}</span>
    </div>
  );
}
