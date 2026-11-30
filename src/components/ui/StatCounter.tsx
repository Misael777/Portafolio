"use client";

import { useEffect, useRef, useState } from "react";
import { useEntry } from "@/components/ui/EntryProvider";
import { useReducedMotion } from "@/lib/use-reduced-motion";

type Props = { value: number; prefix?: string; suffix?: string };

const DURATION = 1400;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * El HTML del servidor ya trae el valor final (SEO / sin JS / lectores de pantalla).
 * En el cliente, al pasar la portada y estar en pantalla, cuenta de 0 al valor una sola vez.
 */
export function StatCounter({ value, prefix = "", suffix = "" }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const { entered } = useEntry();
  const reduce = useReducedMotion();
  const [inView, setInView] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView]);

  useEffect(() => {
    const el = ref.current;
    if (!el || done.current) return;
    if (reduce) {
      el.textContent = `${prefix}${value}${suffix}`; // sin animación: valor final
      return;
    }
    if (!entered || !inView) {
      el.textContent = `${prefix}0${suffix}`; // listo para contar cuando se revele
      return;
    }
    done.current = true;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION);
      el.textContent = `${prefix}${Math.round(easeOut(t) * value)}${suffix}`;
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = `${prefix}${value}${suffix}`;
    };
  }, [entered, inView, reduce, value, prefix, suffix]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {value}
      {suffix}
    </span>
  );
}
