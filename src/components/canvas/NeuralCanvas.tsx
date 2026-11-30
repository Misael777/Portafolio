"use client";

import { useEffect, useRef } from "react";
import { useEntry } from "@/components/ui/EntryProvider";
import { useReducedMotion } from "@/lib/use-reduced-motion";

type Node = { x: number; y: number; vx: number; vy: number; r: number };

/**
 * Red de nodos del fondo del hero (portada del prototipo).
 * Solo anima mientras el hero está en pantalla y la pestaña visible; estático con reduced-motion.
 * No arranca hasta pasar la portada: detrás de ella no se ve y competiría con la niebla por la CPU.
 */
export function NeuralCanvas({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();
  const { entered } = useEntry();

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !entered) return;

    let W = 0, H = 0, raf = 0, visible = true;
    let nodes: Node[] = [];
    const mouse = { x: -9999, y: -9999, active: false };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(80, Math.floor((W * H) / 20000));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.6 + 0.6,
      }));
    };

    const draw = (step: boolean) => {
      ctx.clearRect(0, 0, W, H);
      for (const n of nodes) {
        if (step) {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > W) n.vx *= -1;
          if (n.y < 0 || n.y > H) n.vy *= -1;
        }
        if (mouse.active) {
          const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
          if (d < 160 && d > 8) {
            n.x += (dx / d) * 0.12;
            n.y += (dy / d) * 0.12;
          }
        }
      }
      ctx.lineWidth = 0.6;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d >= 140) continue;
          let boost = 0;
          if (mouse.active) {
            const md = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y);
            if (md < 200) boost = (1 - md / 200) * 0.5;
          }
          ctx.strokeStyle = `rgba(56,189,248,${(1 - d / 140) * 0.14 + boost})`;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      for (const n of nodes) {
        const md = mouse.active ? Math.hypot(n.x - mouse.x, n.y - mouse.y) : 999;
        const glow = md < 140 ? 1 - md / 140 : 0;
        ctx.fillStyle = `rgba(56,189,248,${0.45 + glow * 0.55})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + glow * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = () => {
      draw(true);
      raf = requestAnimationFrame(loop);
    };
    const play = () => {
      cancelAnimationFrame(raf);
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    };
    const onLeave = () => (mouse.active = false);
    const onResize = () => {
      resize();
      draw(false);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });

    resize();
    draw(false);
    io.observe(canvas);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", play);
    if (!reduce) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    play();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", play);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce, entered]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
