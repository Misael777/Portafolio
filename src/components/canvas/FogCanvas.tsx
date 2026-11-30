"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { FogCloud } from "@/lib/fog-cloud";

/**
 * Canvas de la portada. Con prefers-reduced-motion dibuja un único frame estático.
 * Arranca cuando el navegador queda libre tras la carga (el fondo CSS de la portada cubre ese instante),
 * para no competir con la hidratación en móviles lentos.
 */
export function FogCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let fog: FogCloud | null = null;
    const start = () => {
      try {
        fog = new FogCloud(canvas, { static: !!reduce });
        canvas.dataset.ready = "1";
      } catch {
        /* sin Canvas2D: el fondo CSS de la portada basta */
      }
    };
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 200);
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
      fog?.destroy();
    };
  }, [reduce]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
