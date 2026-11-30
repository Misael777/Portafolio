import { NeuralCanvas } from "@/components/canvas/NeuralCanvas";
import { StatCounter } from "@/components/ui/StatCounter";
import { Typewriter } from "@/components/ui/Typewriter";
import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";

export function Hero({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section id="top" aria-labelledby="hero-title" className="hero relative flex min-h-svh items-center overflow-hidden pt-28 pb-16">
      <NeuralCanvas className="absolute inset-0 z-0 h-full w-full opacity-85" />
      <div className="hero-glow" aria-hidden="true" />

      <div className="container-x relative z-[2]">
        <p className="badge">
          <span className="pulse-dot" aria-hidden="true" />
          {profile.availability[locale]}
        </p>

        <h1 id="hero-title" tabIndex={-1} className="hero-title outline-none">
          <span className="gradient-text">{profile.shortName.first}</span>
          <br />
          {profile.shortName.last}
        </h1>

        <p className="role-line">
          <span className="text-accent-2" aria-hidden="true">
            ~/
          </span>{" "}
          <Typewriter text={profile.tagline} />
        </p>

        <p className="mt-6 max-w-[640px] text-lg leading-relaxed text-muted">{profile.heroSummary[locale]}</p>

        <div className="mt-9 flex flex-wrap gap-3.5">
          <a href="#projects" className="btn btn-primary">
            {t(COPY.exploreProjects)}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </a>
          <a href="#contact" className="btn btn-ghost">
            {t(COPY.getInTouch)}
          </a>
          <a href={profile.contact.github} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 .5C5.6.5.5 5.6.5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.4-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.2 1.7 1.2 1 1.7 2.7 1.2 3.4.9.1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.3 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2.9-.3 1.9-.4 2.9-.4s2 .1 2.9.4c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.9 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6 4.6-1.5 7.9-5.8 7.9-10.9C23.5 5.6 18.4.5 12 .5z" />
            </svg>
            GitHub<span className="sr-only">{t(COPY.newTab)}</span>
          </a>
        </div>

        <dl className="hero-stats">
          {profile.stats.map((s) => (
            <div key={s.id} className="flex flex-col">
              <dt className="stat-label">{s.label[locale]}</dt>
              <dd className="stat-num">
                <StatCounter value={s.value} prefix={s.prefix} suffix={s.suffix} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
