"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { FogCloud } from "@/lib/fog-cloud";

/** Canvas de la portada. Con prefers-reduced-motion dibuja un único frame estático. */
export function FogCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!ref.current) return;
    let fog: FogCloud | null = null;
    try {
      fog = new FogCloud(ref.current, { static: !!reduce });
    } catch {
      return; // sin Canvas2D: el fondo CSS de la portada basta
    }
    return () => fog?.destroy();
  }, [reduce]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
