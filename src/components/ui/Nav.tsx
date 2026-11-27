"use client";

import { useEffect, useState } from "react";
import { locale, profile } from "@/lib/profile";

export function Nav() {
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
      for (const s of profile.sections) {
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
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className={`site-nav ${scrolled ? "is-scrolled" : ""}`}>
      <nav aria-label="Main" className="mx-auto flex max-w-[1180px] items-center justify-between">
        <a href="#top" className="flex items-center gap-2.5 font-mono font-bold tracking-wide text-fg">
          <span className="logo-mark" aria-hidden="true">
            {profile.initials}
          </span>
          <span>
            {profile.shortName.first.toLowerCase()}
            <span className="text-accent">.</span>
            {profile.shortName.last.split(" ")[0].toLowerCase()}
          </span>
        </a>

        <button
          type="button"
          className="nav-toggle md:hidden"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>

        <ul id="nav-links" className={`nav-links ${open ? "is-open" : ""}`}>
          {profile.sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                aria-current={active === s.id ? "location" : undefined}
                onClick={() => setOpen(false)}
              >
                {s.label[locale]}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
