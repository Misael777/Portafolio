import { Icon } from "@/components/ui/Icon";
import { COPY, translator } from "@/lib/copy";
import { profile, type Locale } from "@/lib/profile";
import { SectionHeader } from "./SectionHeader";

export function Skills({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <section id="skills" aria-labelledby="skills-title" className="section">
      <div className="container-x">
        <SectionHeader id="skills" label={t(COPY.skillsLabel)} title={t(COPY.skillsTitle)} intro={t(COPY.skillsIntro)} />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {profile.skills.map((g, i, all) => (
            <li
              key={g.id}
              id={`skill-${g.id}`}
              data-skill={g.id}
              // si sobra una tarjeta en la última fila (7 = 3+3+1), ocupa todo el ancho en vez de quedar huérfana
              className={`card spotlight reveal ${all.length % 3 === 1 && i === all.length - 1 ? "lg:col-span-3" : ""}`}
              style={{ transitionDelay: `${(i % 3) * 80}ms` }}
            >
              <div className="skill-icon">
                <Icon name={g.icon} className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-semibold text-fg">{g.title[locale]}</h3>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label={g.title[locale]}>
                {g.items.map((item) => (
                  <li key={item} className="chip">
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
