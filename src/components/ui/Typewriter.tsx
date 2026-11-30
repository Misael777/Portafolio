"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/**
 * Escribe y borra `text` en bucle. El texto completo siempre está disponible
 * para lectores de pantalla (sr-only); la animación es solo visual (aria-hidden).
 */
export function Typewriter({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    let i = 0;
    let timer = 0;
    const tick = () => {
      if (i <= text.length) {
        el.textContent = text.slice(0, i++);
        timer = window.setTimeout(tick, 55);
      } else {
        timer = window.setTimeout(() => {
          i = 0;
          tick();
        }, 2600);
      }
    };
    tick();
    return () => {
      window.clearTimeout(timer);
      el.textContent = text;
    };
  }, [text, reduce]);

  return (
    <span className={`tw ${className ?? ""}`}>
      <span className="sr-only">{text}</span>
      <span className="tw-ghost" aria-hidden="true">
        {text}
        <span className="caret" />
      </span>
      <span className="tw-live" aria-hidden="true">
        <span ref={ref}>{text}</span>
        <span className="caret" />
      </span>
    </span>
  );
}
