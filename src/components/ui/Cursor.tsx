"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

const INTERACTIVE = "a, button, [role='button'], input, textarea, select, summary, [data-cursor]";

/**
 * Cursor custom (punto + anillo con inercia). Solo con mouse real (hover + pointer fino)
 * y sin reduced-motion; en táctiles y con reduced-motion se usa el cursor del sistema.
 */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const d = dot.current, r = ring.current;
    if (!d || !r) return;

    const root = document.documentElement;
    root.classList.add("custom-cursor");
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mx = e.clientX;
      my = e.clientY;
      d.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      d.style.opacity = r.style.opacity = "1";
    };
    const onOver = (e: PointerEvent) => {
      const hit = (e.target as Element | null)?.closest?.(INTERACTIVE);
      r.classList.toggle("is-hover", !!hit);
    };
    const onLeave = () => (d.style.opacity = r.style.opacity = "0");
    const loop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      r.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = requestAnimationFrame(loop);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("custom-cursor");
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce]);

  // Siempre el mismo marcado (invisible hasta el primer movimiento de mouse) para no romper la hidratación.
  return (
    <>
      <div ref={dot} className="cursor-dot" aria-hidden="true" />
      <div ref={ring} className="cursor-ring" aria-hidden="true" />
    </>
  );
}
