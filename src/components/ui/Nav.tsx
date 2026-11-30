"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/profile";

type NavProps = {
  locale: Locale;
  sections: { id: string; label: string }[];
  brand: { initials: string; first: string; last: string };
  languages: { locale: Locale; href: string; name: string }[];
  labels: { main: string; open: string; close: string; language: string };
};

/** Cambia de idioma conservando la sección actual (#hash). */
function keepHash(e: React.MouseEvent<HTMLAnchorElement>) {
  if (location.hash) e.currentTarget.href = e.currentTarget.href.split("#")[0] + location.hash;
}

// Recibe solo textos ya resueltos (no importa profile.json → zod y el perfil no viajan al navegador).
export function Nav({ locale, sections, brand, languages, labels }: NavProps) {
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let raf = 0;
    // Sección activa = la última cuyo borde superior ya pasó el 35 % de la pantalla.
    // (Más robusto que una franja de IntersectionObserver con secciones cortas.)
    const update = () => {
      raf = 0;
      setScrolled(window.scrollY > 40);
      const line = window.innerHeight * 0.35;
      let current: string | null = null;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) current = s.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`site-nav ${scrolled ? "is-scrolled" : ""}`}>
      <nav aria-label={labels.main} className="mx-auto flex max-w-[1180px] items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5 font-mono font-bold tracking-wide text-fg">
          <span className="logo-mark" aria-hidden="true">
            {brand.initials}
          </span>
          <span>
            {brand.first}
            <span className="text-accent">.</span>
            {brand.last}
          </span>
        </a>

        <ul className="lang-switch md:order-last" aria-label={labels.language}>
          {languages.map((l) => (
            <li key={l.locale}>
              <a href={l.href} hrefLang={l.locale} lang={l.locale} aria-current={l.locale === locale ? "true" : undefined} onClick={keepHash}>
                <span aria-hidden="true">{l.locale.toUpperCase()}</span>
                <span className="sr-only">{l.name}</span>
              </a>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="nav-toggle md:hidden"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">{open ? labels.close : labels.open}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>

        <ul id="nav-links" className={`nav-links ${open ? "is-open" : ""}`}>
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={active === s.id ? "location" : undefined}
                onClick={() => setOpen(false)}
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
