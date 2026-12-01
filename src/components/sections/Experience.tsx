import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";
import { SectionHeader } from "./SectionHeader";

export function Experience({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section id="experience" aria-labelledby="experience-title" className="section">
      <div className="container-x">
        <SectionHeader id="experience" label={t(COPY.experienceLabel)} title={t(COPY.experienceTitle)} />
        <ol className="timeline">
          {profile.experience.map((job, i) => (
            <li key={job.id} id={`exp-${job.id}`} className="timeline-item reveal">
              <span className={`timeline-dot ${i === 0 ? "is-current" : ""}`} aria-hidden="true" />
              <article className="card spotlight">
                <header className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div>
                    <h3 className="text-xl font-semibold text-fg">{job.role[locale]}</h3>
                    <p className="mt-1 font-medium text-accent">{job.org[locale]}</p>
                  </div>
                  <p className="shrink-0 font-mono text-xs tracking-wider text-muted uppercase sm:pt-1.5">
                    <time dateTime={job.start}>{job.period[locale]}</time> · {job.location[locale]}
                  </p>
                </header>
                <ul className="mt-5 space-y-2.5">
                  {job.highlights.map((h) => (
                    <li key={h.en} className="bullet">
                      {h[locale]}
                    </li>
                  ))}
                </ul>
                {job.tags.length > 0 && (
                  <ul className="mt-5 flex flex-wrap gap-2" aria-label={t(COPY.technologies)}>
                    {job.tags.map((tag) => (
                      <li key={tag} className="chip chip-accent">
                        {tag}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
