"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import { FogCanvas } from "@/components/canvas/FogCanvas";
import { useEntry } from "@/components/ui/EntryProvider";
import { profile } from "@/lib/profile";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Cover() {
  const { entered, restored, enter } = useEntry();
  const reduce = useReducedMotion();
  const buttonRef = useRef<HTMLButtonElement>(null);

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

  // Recarga con la entrada ya hecha: fuera del árbol sin animación de salida (y sin onExitComplete).
  if (restored) return null;

  const handleExitComplete = () => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("hero-title")?.focus({ preventScroll: true });
  };

  // El marcado NO depende de `reduce` (el servidor no lo conoce → hydration mismatch).
  // MotionConfig reducedMotion="user" anula los transforms; aquí solo acortamos duraciones.
  const appear = (delay: number) => ({
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0.01 : 0.9, ease: EASE, delay: reduce ? 0 : 0.35 + delay },
  });

  return (
    <MotionConfig reducedMotion="user">
    <AnimatePresence onExitComplete={handleExitComplete}>
      {!entered && (
        <motion.div
          key="cover"
          data-cover
          role="dialog"
          aria-modal="true"
          aria-labelledby="cover-title"
          aria-describedby="cover-subtitle"
          className="cover fixed inset-0 z-[9000] flex items-center justify-center overflow-hidden"
          exit={{ opacity: 0, scale: 1.12 }}
          transition={{ duration: reduce ? 0.01 : 1.1, ease: EASE }}
        >
          <FogCanvas className="absolute inset-0 z-[1] block h-full w-full" />
          <div className="cover-grid" aria-hidden="true" />
          <div className="cover-scan" aria-hidden="true" />
          <div className="cover-vignette" aria-hidden="true" />

          <div className="pointer-events-none relative z-[4] max-w-[900px] p-8 text-center">
            <motion.p {...appear(0)} className="cover-badge">
              <span className="pulse-dot" aria-hidden="true" />
              NEURAL CORE · ONLINE
            </motion.p>

            <motion.h1 {...appear(0.1)} id="cover-title" className="cover-title">
              <span className="outline-text">{profile.shortName.first.toUpperCase()}</span>
              <span className="gradient-shimmer">{profile.shortName.last.split(" ")[0].toUpperCase()}</span>
            </motion.h1>

            <motion.p {...appear(0.2)} id="cover-subtitle" className="cover-subtitle">
              {profile.tagline}
            </motion.p>

            <motion.div {...appear(0.35)}>
              <button ref={buttonRef} type="button" onClick={enter} className="enter-btn pointer-events-auto">
                <span>Enter portfolio</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </button>
            </motion.div>

            <motion.p {...appear(0.5)} className="cover-hint" aria-hidden="true">
              <span className="kbd">move</span> to disturb the fog · <span className="kbd">enter</span> to begin
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
    </MotionConfig>
  );
}
