import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";
import { SectionHeader } from "./SectionHeader";

export function Education({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section id="education" aria-labelledby="education-title" className="section">
      <div className="container-x">
        <SectionHeader id="education" label={t(COPY.educationLabel)} title={t(COPY.educationTitle)} />
        <div className="grid gap-5 lg:grid-cols-3">
          {profile.education.map((e, i) => (
            <article
              key={e.id}
              id={`edu-${e.id}`}
              className={`card spotlight reveal flex flex-col ${e.kind === "thesis" ? "card-featured" : ""}`}
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <p className="font-mono text-[0.7rem] tracking-[0.2em] text-accent-3 uppercase">{t(COPY.kind[e.kind])}</p>
              <h3 className="mt-2 text-lg font-semibold leading-snug text-fg">{e.title[locale]}</h3>
              <p className="mt-1 text-sm text-accent">{e.org[locale]}</p>
              <p className="mt-1 font-mono text-xs text-muted">{e.period[locale]}</p>
              {e.highlights.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {e.highlights.map((h) => (
                    <li key={h.en} className="bullet text-sm">
                      {h[locale]}
                    </li>
                  ))}
                </ul>
              )}
              {e.link && (
                <a href={e.link} target="_blank" rel="noopener noreferrer" className="link-arrow mt-auto pt-5">
                  {t(COPY.viewRepo)} ↗<span className="sr-only">{t(COPY.newTab)}</span>
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
