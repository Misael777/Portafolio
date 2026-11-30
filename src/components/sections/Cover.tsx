"use client";

import { useEffect, useRef, useState } from "react";
import { FogCanvas } from "@/components/canvas/FogCanvas";
import { useEntry } from "@/components/ui/EntryProvider";
import { useReducedMotion } from "@/lib/use-reduced-motion";

export type CoverText = { first: string; last: string; tagline: string; enter: string; hintMove: string; hintMoveText: string; hintEnterText: string };

const EXIT_MS = 1100; // = transición de .cover.is-leaving en globals.css

/**
 * Portada con niebla. Animaciones en CSS (sin librería): entrada escalonada con .cover-appear y
 * salida con .cover.is-leaving; al terminar la salida se desmonta. Recibe los textos ya resueltos
 * en el servidor (no importa profile.json en el navegador).
 */
export function Cover({ text }: { text: CoverText }) {
  const { entered, restored, enter } = useEntry();
  const reduce = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [gone, setGone] = useState(false);

  // Mientras el cover está abierto: sin scroll, foco en ENTER, y Enter/Escape entran.
  useEffect(() => {
    const root = document.documentElement;
    // En la hidratación de una recarga el cover se monta un instante (valor del servidor) aunque
    // ya esté oculto por CSS: no bloquear scroll ni robar el foco en ese caso.
    if (entered || root.dataset.entered === "1") return;
    root.style.overflow = "hidden";
    buttonRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (root.dataset.entered === "1") return;
      if (e.key === "Escape" || (e.key === "Enter" && e.target === document.body)) enter();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [entered, enter]);

  // Salida: espera la transición CSS y desmonta; luego scroll arriba y foco en el título del hero.
  useEffect(() => {
    if (!entered || restored) return;
    const timer = window.setTimeout(
      () => {
        setGone(true);
        window.scrollTo({ top: 0, behavior: "instant" });
        document.getElementById("hero-title")?.focus({ preventScroll: true });
      },
      reduce ? 30 : EXIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [entered, restored, reduce]);

  // Recarga con la entrada ya hecha: fuera del árbol sin animación de salida.
  if (restored || gone) return null;

  const appear = (d: number, cls = "") => ({ className: `cover-appear ${cls}`, style: { "--d": `${d}s` } as React.CSSProperties });

  return (
    <div
      data-cover
      role="dialog"
      aria-modal="true"
      aria-labelledby="cover-title"
      aria-describedby="cover-subtitle"
      className={`cover fixed inset-0 z-[9000] flex items-center justify-center overflow-hidden ${entered ? "is-leaving" : ""}`}
    >
      <FogCanvas className="absolute inset-0 z-[1] block h-full w-full" />
      <div className="cover-grid" aria-hidden="true" />
      <div className="cover-scan" aria-hidden="true" />
      <div className="cover-vignette" aria-hidden="true" />

      <div className="pointer-events-none relative z-[4] max-w-[900px] p-8 text-center">
        <p {...appear(0, "cover-badge")}>
          <span className="pulse-dot" aria-hidden="true" />
          NEURAL CORE · ONLINE
        </p>

        <h1 {...appear(0.1, "cover-title")} id="cover-title">
          <span className="outline-text">{text.first}</span>
          <span className="gradient-shimmer">{text.last}</span>
        </h1>

        <p {...appear(0.2, "cover-subtitle")} id="cover-subtitle">
          {text.tagline}
        </p>

        <div {...appear(0.35)}>
          <button ref={buttonRef} type="button" onClick={enter} className="enter-btn pointer-events-auto">
            <span>{text.enter}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <p {...appear(0.5, "cover-hint")} aria-hidden="true">
          <span className="kbd">{text.hintMove}</span> {text.hintMoveText} · <span className="kbd">enter</span> {text.hintEnterText}
        </p>
      </div>
    </div>
  );
}
