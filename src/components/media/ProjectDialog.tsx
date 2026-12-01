"use client";
/* eslint-disable @next/next/no-img-element -- media pre-optimizada (ver ProjectCover.tsx) */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { MediaItem, ModelItem } from "@/lib/media";
import { srcSetOf } from "@/lib/srcset";
import type { Locale, Project } from "@/lib/profile";
import type { ModelLabels } from "./ModelViewer";

// three.js + el visor van en un chunk aparte: solo se descargan al mostrar un modelo 3D.
const ModelViewer = lazy(() => import("./ModelViewer"));

export type DialogProject = { project: Project; media: MediaItem[] };
type Labels = Record<"close" | "problem" | "solution" | "results" | "stack" | "gallery" | "previous" | "next" | "video" | "model" | "nda" | "confidential" | "newTab", string> & {
  viewer: ModelLabels;
};

/** Evento para abrir un proyecto desde fuera (lo usará el agente en el Sprint 6). */
export const OPEN_PROJECT_EVENT = "portfolio:open-project";
export type OpenProjectDetail = { id: string; mediaId?: string };

/**
 * Un único <dialog> nativo para todos los proyectos: foco atrapado, Escape y devolución del
 * foco al botón que lo abrió los da el navegador. Se abre por clic en [data-open-project] o por evento.
 */
export function ProjectDialog({ items, locale, labels }: { items: DialogProject[]; locale: Locale; labels: Labels }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<DialogProject | null>(null);
  const [index, setIndex] = useState(0);

  const open = useCallback(
    (id: string, mediaId?: string) => {
      const item = items.find((i) => i.project.id === id);
      if (!item) return false;
      setCurrent(item);
      setIndex(Math.max(0, mediaId ? item.media.findIndex((m) => m.id === mediaId) : 0));
      if (!ref.current?.open) ref.current?.showModal();
      return true;
    },
    [items],
  );

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest?.<HTMLElement>("[data-open-project]");
      if (btn?.dataset.openProject) open(btn.dataset.openProject, btn.dataset.media);
    };
    const onEvent = (e: Event) => {
      const { id, mediaId } = (e as CustomEvent<OpenProjectDetail>).detail ?? {};
      if (id) open(id, mediaId);
    };
    document.addEventListener("click", onClick);
    window.addEventListener(OPEN_PROJECT_EVENT, onEvent);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(OPEN_PROJECT_EVENT, onEvent);
    };
  }, [open]);

  const close = () => ref.current?.close();
  const media = current?.media ?? [];
  const go = (delta: number) => media.length && setIndex((i) => (i + delta + media.length) % media.length);
  const p = current?.project;

  return (
    <dialog
      ref={ref}
      aria-labelledby="project-dialog-title"
      className="project-dialog"
      onClose={() => setCurrent(null)}
      // clic en el fondo (fuera del panel) cierra
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      {p && (
        <div className="project-dialog-panel">
          <header className="flex items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap gap-2">
                <span className="chip chip-accent">{p.category[locale]}</span>
                {p.nda && <span className="chip chip-warn">{labels.nda}</span>}
                {p.confidential && <span className="chip chip-warn">{labels.confidential}</span>}
              </div>
              <h2 id="project-dialog-title" className="mt-3 text-2xl font-bold leading-tight tracking-tight text-fg sm:text-3xl">
                {p.title[locale]}
              </h2>
              <p className="mt-1 text-sm text-accent">
                {p.org[locale]} · <span className="text-muted">{p.period[locale]}</span> · <span className="text-muted">{p.status[locale]}</span>
              </p>
            </div>
            <button type="button" onClick={close} className="dialog-close" autoFocus>
              <span className="sr-only">{labels.close}</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          {media.length > 0 && (
            <section
              aria-label={labels.gallery}
              className="mt-6"
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") go(1);
                if (e.key === "ArrowLeft") go(-1);
              }}
            >
              <div className={media[index].type === "model" ? "gallery-stage is-model" : "gallery-stage"}>
                <MediaView key={media[index].id} item={media[index]} locale={locale} labels={labels} />
                {media.length > 1 && (
                  <>
                    <button type="button" className="gallery-nav left-3" onClick={() => go(-1)}>
                      <span className="sr-only">{labels.previous}</span>‹
                    </button>
                    <button type="button" className="gallery-nav right-3" onClick={() => go(1)}>
                      <span className="sr-only">{labels.next}</span>›
                    </button>
                  </>
                )}
              </div>
              {/* el visor 3D ya lleva su descripción como etiqueta accesible */}
              <p className={media[index].type === "model" ? "sr-only" : "mt-2 text-sm text-muted"} aria-live="polite">
                {media[index].alt[locale]}
                {media.length > 1 && <span className="font-mono text-xs"> · {index + 1}/{media.length}</span>}
              </p>
              {media.length > 1 && (
                <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {media.map((m, i) => (
                    <li key={m.id} className="shrink-0">
                      <button
                        type="button"
                        aria-pressed={i === index}
                        aria-label={`${m.type === "video" ? labels.video + ": " : m.type === "model" ? labels.model + ": " : ""}${m.alt[locale]}`}
                        onClick={() => setIndex(i)}
                        className="gallery-thumb"
                      >
                        <img src={m.type === "video" ? m.poster : m.srcSet[m.srcSet.length - 1].src} alt="" loading="lazy" className="h-full w-full object-cover" />
                        {m.type === "video" && <span className="thumb-play" aria-hidden="true">▶</span>}
                        {m.type === "model" && <span className="thumb-play font-mono font-bold" aria-hidden="true">3D</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="mt-7 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="ps-label">{labels.problem}</h3>
              <p className="leading-relaxed text-muted">{p.problem[locale]}</p>
            </div>
            <div>
              <h3 className="ps-label">{labels.solution}</h3>
              <p className="leading-relaxed text-[#b7c3d4]">{p.solution[locale]}</p>
            </div>
          </div>

          {p.results.length > 0 && (
            <div className="mt-7">
              <h3 className="ps-label">{labels.results}</h3>
              <ul className="space-y-2">
                {p.results.map((r) => (
                  // `r.source` (de dónde sale la cifra) queda en los datos para el agente; no se muestra.
                  <li key={r.text.en} className="result-line">
                    {r.text[locale]}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.note && <p className="mt-6 rounded-lg border border-amber/25 bg-amber/5 px-4 py-3 text-sm text-amber">{p.note[locale]}</p>}

          <div className="mt-7">
            <h3 className="ps-label">{labels.stack}</h3>
            <ul className="flex flex-wrap gap-2">
              {p.stack.map((s) => (
                <li key={s} className="chip">
                  {s}
                </li>
              ))}
            </ul>
          </div>

          {p.repo && (
            <a href={p.repo} target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-8 text-sm">
              GitHub ↗<span className="sr-only">{labels.newTab}</span>
            </a>
          )}
        </div>
      )}
    </dialog>
  );
}

function ModelPoster({ item }: { item: ModelItem }) {
  return (
    <img
      src={item.srcSet[0].src}
      srcSet={srcSetOf(item)}
      sizes="(min-width: 1024px) 960px, 100vw"
      width={item.width}
      height={item.height}
      alt=""
      decoding="async"
      className="model-poster"
    />
  );
}

function MediaView({ item, locale, labels }: { item: MediaItem; locale: Locale; labels: Labels }) {
  if (item.type === "model") {
    const poster = <ModelPoster item={item} />;
    return (
      <Suspense
        fallback={
          <div className="model-viewer">
            <div className="model-host" data-status="loading" role="img" aria-label={item.alt[locale]}>
              {poster}
              <p className="model-status">{labels.viewer.loading}</p>
            </div>
          </div>
        }
      >
        <ModelViewer item={item} locale={locale} labels={labels.viewer} poster={poster} />
      </Suspense>
    );
  }
  if (item.type === "video") {
    return (
      <video controls playsInline preload="metadata" poster={item.poster} width={item.width} height={item.height} className="h-full w-full bg-black object-contain" aria-label={item.alt[locale]}>
        <source src={item.src} type="video/mp4" />
        {(["en", "es"] as const).map((l) =>
          item.tracks?.[l] ? <track key={l} kind="captions" src={item.tracks[l]} srcLang={l} label={l === "en" ? "English" : "Español"} default={l === locale} /> : null,
        )}
      </video>
    );
  }
  return (
    <img
      src={item.src}
      srcSet={srcSetOf(item)}
      sizes="(min-width: 1024px) 960px, 100vw"
      width={item.width}
      height={item.height}
      alt={item.alt[locale]}
      decoding="async"
      className="h-full w-full object-contain"
    />
  );
}
