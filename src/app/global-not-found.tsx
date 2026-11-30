import type { Metadata } from "next";
import Link from "next/link";
import { RootDocument } from "@/components/site/RootDocument";
import { profile } from "@/lib/profile";

/** 404 para cualquier URL que no exista (hay dos layouts raíz, uno por idioma). Bilingüe y con la estética del sitio. */
export const metadata: Metadata = {
  title: `404 — ${profile.name}`,
  description: "Page not found · Página no encontrada",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <RootDocument locale="en">
      <main className="not-found">
        <div className="not-found-grid" aria-hidden="true" />
        <div className="relative z-[1] max-w-xl px-6 text-center">
          <p className="section-label">Error 404</p>
          <h1 className="section-title">
            <span className="gradient-text">Signal lost.</span>
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">This page doesn&apos;t exist — the rest of the portfolio does.</p>
          <p lang="es" className="mt-2 leading-relaxed text-muted">
            Esta página no existe, pero el resto del portafolio sí.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3.5">
            <Link href="/" className="btn btn-primary">
              Back to the portfolio
            </Link>
            <Link href="/es" lang="es" hrefLang="es" className="btn btn-ghost">
              Ir al portafolio en español
            </Link>
          </div>
        </div>
      </main>
    </RootDocument>
  );
}
