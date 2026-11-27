"use client";

import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEntry } from "@/components/ui/EntryProvider";

type Props = { value: number; prefix?: string; suffix?: string };

/**
 * El HTML del servidor ya trae el valor final (SEO / sin JS / lectores de pantalla).
 * En el cliente, al pasar la portada y estar en pantalla, cuenta de 0 al valor una sola vez.
 */
export function StatCounter({ value, prefix = "", suffix = "" }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const { entered } = useEntry();
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || done.current) return;
    if (!entered || !inView) {
      el.textContent = `${prefix}0${suffix}`; // listo para contar cuando se revele
      return;
    }
    done.current = true;
    const controls = animate(0, value, {
      duration: 1.4,
      ease: [0.33, 1, 0.68, 1],
      onUpdate: (v) => (el.textContent = `${prefix}${Math.round(v)}${suffix}`),
    });
    return () => controls.stop();
  }, [entered, inView, reduce, value, prefix, suffix]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {value}
      {suffix}
    </span>
  );
}
