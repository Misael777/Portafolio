import { CopyButton } from "@/components/ui/CopyButton";
import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";

export function Contact({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { email, github, linkedin, location } = profile.contact;
  const githubHandle = github.replace(/^https?:\/\//, "");

  return (
    <section id="contact" aria-labelledby="contact-title" className="section">
      <div className="container-x">
        <div className="contact-panel reveal">
          <p className="section-label">{t(COPY.contactLabel)}</p>
          <h2 id="contact-title" className="section-title max-w-3xl">
            {t(COPY.contactTitle)}
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{t(COPY.contactIntro)}</p>

          <div className="mt-10 flex flex-wrap items-center gap-3">
            <a href={`mailto:${email}`} className="btn btn-primary text-base">
              {email}
            </a>
            <CopyButton value={email} label={t(COPY.copy)} copiedLabel={t(COPY.copied)} announce={t(COPY.emailCopied)} />
          </div>

          <ul className="mt-10 grid gap-4 border-t border-line pt-8 sm:grid-cols-3">
            <li>
              <p className="contact-k">GitHub</p>
              <a href={github} target="_blank" rel="noopener noreferrer" className="contact-v link-arrow">
                {githubHandle} ↗<span className="sr-only">{t(COPY.newTab)}</span>
              </a>
            </li>
            {linkedin && (
              <li>
                <p className="contact-k">LinkedIn</p>
                <a href={linkedin} target="_blank" rel="noopener noreferrer" className="contact-v link-arrow">
                  LinkedIn ↗<span className="sr-only">{t(COPY.newTab)}</span>
                </a>
              </li>
            )}
            <li>
              <p className="contact-k">{t(COPY.location)}</p>
              <p className="contact-v">{location[locale]}</p>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}

// Next 16 + cacheComponents: `new Date()` no se permite en el prerender salvo dentro de "use cache".
// Así el año queda fijado en cada build (el sitio se redepliega con cada sprint).
async function CopyrightYear() {
  "use cache";
  return <>{new Date().getFullYear()}</>;
}

export function Footer({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <footer className="border-t border-line py-8">
      <div className="container-x flex flex-col gap-2 font-mono text-xs text-muted sm:flex-row sm:justify-between">
        <p>
          © <CopyrightYear /> {profile.name}
        </p>
        <p>{t(COPY.builtWith)}</p>
      </div>
    </footer>
  );
}
