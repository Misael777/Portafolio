"use client";

import { useEffect, useRef, useState } from "react";
import type { ToolTargets } from "@/lib/agent/tools";
import { clearHighlight, GUIDE_EVENT, runTool, type GuideDetail, type ToolCall } from "./toolbus";

export type TourStop = { title: string; text: string; action: ToolCall; extra?: { label: string; action: ToolCall } };
export type GuideLabels = Record<"showing" | "stop" | "next" | "prev" | "finish" | "tourName" | "region", string>;

/**
 * Barra inferior con el control del usuario sobre lo que hace el agente:
 *  - acción suelta: "El asistente te muestra: X" + Detener (quita el resaltado);
 *  - tour guiado: paradas con texto, Anterior / Siguiente / Detener. Avanza solo cuando el usuario lo pide.
 */
export function GuideBar({ targets, tour, touring, onEndTour, labels }: { targets: ToolTargets; tour: TourStop[]; touring: boolean; onEndTour: () => void; labels: GuideLabels }) {
  const [label, setLabel] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const nextRef = useRef<HTMLButtonElement>(null);

  // acciones sueltas del chat: se anuncian unos segundos
  useEffect(() => {
    const on = (e: Event) => {
      const { label } = (e as CustomEvent<GuideDetail>).detail;
      setLabel(label);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLabel(null), 5000);
    };
    window.addEventListener(GUIDE_EVENT, on);
    return () => {
      window.removeEventListener(GUIDE_EVENT, on);
      window.clearTimeout(timer.current);
    };
  }, []);

  // tour: cada parada ejecuta su acción
  useEffect(() => {
    if (!touring) return;
    runTool(tour[step].action, targets, { showing: labels.showing });
  }, [touring, step, tour, targets, labels.showing]);

  useEffect(() => {
    if (touring) nextRef.current?.focus({ preventScroll: true });
  }, [touring]);

  const stopAll = () => {
    clearHighlight();
    setLabel(null);
    setStep(0);
    if (touring) onEndTour();
  };

  if (touring) {
    const s = tour[step];
    const last = step === tour.length - 1;
    return (
      <section className="guide-bar is-tour" aria-label={labels.tourName} onKeyDown={(e) => e.key === "Escape" && stopAll()}>
        <div className="min-w-0 flex-1" aria-live="polite">
          <p className="font-mono text-[0.7rem] tracking-[0.15em] text-accent uppercase">
            {labels.tourName} · {step + 1}/{tour.length}
          </p>
          <h2 className="mt-1 text-sm font-semibold text-fg">{s.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-[#b7c3d4]">{s.text}</p>
          {s.extra && (
            <button type="button" className="link-arrow mt-2 text-sm" onClick={() => runTool(s.extra!.action, targets, { showing: labels.showing })}>
              {s.extra.label} →
            </button>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button type="button" className="chip model-chip" onClick={() => setStep((i) => i - 1)} disabled={step === 0}>
            {labels.prev}
          </button>
          <button ref={nextRef} type="button" className="chat-send" onClick={() => (last ? stopAll() : setStep((i) => i + 1))}>
            {last ? labels.finish : labels.next}
          </button>
          <button type="button" className="chip model-chip" onClick={stopAll}>
            {labels.stop}
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="guide-live" aria-live="polite">
      {label && (
        <div className="guide-bar">
          <span className="guide-dot" aria-hidden="true" />
          <p className="min-w-0 flex-1 truncate text-sm text-fg">
            <span className="text-muted">{labels.showing}:</span> {label}
          </p>
          <button type="button" className="chip model-chip" onClick={stopAll}>
            {labels.stop}
          </button>
        </div>
      )}
    </div>
  );
}
