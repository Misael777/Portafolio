import { ProjectCover } from "@/components/media/ProjectCover";
import { ProjectDialog, type DialogProject } from "@/components/media/ProjectDialog";
import { COPY, translator } from "@/lib/copy";
import { mediaFor } from "@/lib/media";
import { profile, type Locale, type Project } from "@/lib/profile";
import { SectionHeader } from "./SectionHeader";

type Props = { project: Project; locale: Locale };

function Badges({ project, locale }: Props) {
  const t = translator(locale);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="chip chip-accent">{project.category[locale]}</span>
      {project.nda && <span className="chip chip-warn">{t(COPY.nda)}</span>}
      {project.confidential && <span className="chip chip-warn">{t(COPY.confidential)}</span>}
    </div>
  );
}

function OpenButton({ project, locale, label, className }: Props & { label: string; className: string }) {
  return (
    <button type="button" data-open-project={project.id} aria-haspopup="dialog" className={className}>
      {label}
      <span className="sr-only">: {project.title[locale]}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
        <path d="M5 12h14M13 5l7 7-7 7" />
      </svg>
    </button>
  );
}

function FeaturedCard({ project, locale, index }: Props & { index: number }) {
  const t = translator(locale);
  const media = mediaFor(project);
  const model = media.find((m) => m.type === "model");
  return (
    <article id={`project-${project.id}`} data-project={project.id} aria-labelledby={`project-${project.id}-title`} className="card spotlight reveal project-card !p-0">
      <div className="project-cover">
        <ProjectCover project={project} locale={locale} media={media} index={index} sizes="(min-width: 1024px) 560px, 100vw" />
        {media.length > 1 && (
          <span className="media-count">
            {media.length} · {t(COPY.gallery)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <Badges project={project} locale={locale} />
        <h3 id={`project-${project.id}-title`} className="mt-4 text-xl font-semibold leading-snug text-fg sm:text-2xl">
          {project.title[locale]}
        </h3>
        <p className="mt-1 text-sm text-accent">
          {project.org[locale]} · <span className="text-muted">{project.period[locale]}</span>
        </p>

        <dl className="mt-5 space-y-3 text-[0.95rem] leading-relaxed">
          <div>
            <dt className="ps-label">{t(COPY.problem)}</dt>
            <dd className="text-muted">{project.problem[locale]}</dd>
          </div>
          <div>
            <dt className="ps-label">{t(COPY.solution)}</dt>
            <dd className="line-clamp-4 text-[#b7c3d4]">{project.solution[locale]}</dd>
          </div>
        </dl>

        {project.results.length > 0 && (
          <ul className="mt-5 space-y-2" aria-label={t(COPY.results)}>
            {project.results.slice(0, 2).map((r) => (
              <li key={r.text.en} className="result-line">
                {r.text[locale]}
              </li>
            ))}
          </ul>
        )}
        {project.note && <p className="mt-5 text-sm italic text-muted">{project.note[locale]}</p>}

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
          <OpenButton project={project} locale={locale} label={t(COPY.openCase)} className="btn btn-primary !px-5 !py-2.5 text-sm" />
          {model && (
            <button type="button" data-open-project={project.id} data-media={model.id} aria-haspopup="dialog" className="btn btn-ghost !px-5 !py-2.5 text-sm">
              {t(COPY.explore3d)}
              <span className="sr-only">: {project.title[locale]}</span>
            </button>
          )}
          {project.repo && (
            <a href={project.repo} target="_blank" rel="noopener noreferrer" className="link-arrow text-sm">
              GitHub ↗<span className="sr-only">{t(COPY.newTab)}</span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

function CompactCard({ project, locale }: Props) {
  const t = translator(locale);
  return (
    <article id={`project-${project.id}`} data-project={project.id} aria-labelledby={`project-${project.id}-title`} className="card spotlight reveal flex flex-col">
      <Badges project={project} locale={locale} />
      <h3 id={`project-${project.id}-title`} className="mt-3 text-lg font-semibold leading-snug text-fg">
        {project.title[locale]}
      </h3>
      <p className="mt-1 text-xs text-muted">
        {project.org[locale]} · {project.period[locale]}
      </p>
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#b7c3d4]">{project.problem[locale]}</p>
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={t(COPY.stack)}>
        {project.stack.slice(0, 4).map((s) => (
          <li key={s} className="chip !text-[0.7rem]">
            {s}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-5">
        <OpenButton project={project} locale={locale} label={t(COPY.details)} className="link-arrow inline-flex items-center gap-2 text-sm" />
      </div>
    </article>
  );
}

export function Projects({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const featured = profile.projects.filter((p) => p.featured);
  const more = profile.projects.filter((p) => !p.featured);
  const dialogData: DialogProject[] = profile.projects.map((p) => ({ project: p, media: mediaFor(p) }));

  return (
    <section id="projects" aria-labelledby="projects-title" className="section">
      <div className="container-x">
        <SectionHeader id="projects" label={t(COPY.projectsLabel)} title={t(COPY.projectsTitle)} intro={t(COPY.projectsIntro)} />
        <div className="grid gap-6 lg:grid-cols-2">
          {featured.map((p, i) => (
            <FeaturedCard key={p.id} project={p} locale={locale} index={i} />
          ))}
        </div>

        <h3 className="reveal mt-20 mb-6 font-mono text-xs tracking-[0.2em] text-muted uppercase">{t(COPY.moreProjects)}</h3>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {more.map((p) => (
            <CompactCard key={p.id} project={p} locale={locale} />
          ))}
        </div>
      </div>
      <ProjectDialog
        items={dialogData}
        locale={locale}
        labels={{
          close: t(COPY.close),
          problem: t(COPY.problem),
          solution: t(COPY.solution),
          results: t(COPY.results),
          stack: t(COPY.stack),
          gallery: t(COPY.gallery),
          previous: t(COPY.previous),
          next: t(COPY.next),
          video: t(COPY.video),
          model: t(COPY.model3d),
          viewer: {
            hint: t(COPY.viewerHint),
            exploded: t(COPY.exploded),
            torso: t(COPY.showTorso),
            reset: t(COPY.resetView),
            parts: t(COPY.parts),
            loading: t(COPY.loading3d),
            error: t(COPY.error3d),
          },
          nda: t(COPY.nda),
          confidential: t(COPY.confidential),
          newTab: t(COPY.newTab),
        }}
      />
    </section>
  );
}
