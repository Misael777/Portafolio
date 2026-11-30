import { Chat } from "@/components/agent/Chat";
import { Contact, Footer } from "@/components/sections/Contact";
import { Cover } from "@/components/sections/Cover";
import { Education } from "@/components/sections/Education";
import { Experience } from "@/components/sections/Experience";
import { Hero } from "@/components/sections/Hero";
import { Projects } from "@/components/sections/Projects";
import { Skills } from "@/components/sections/Skills";
import { Cursor } from "@/components/ui/Cursor";
import { Effects } from "@/components/ui/Effects";
import { EntryProvider, SiteShell } from "@/components/ui/EntryProvider";
import { Nav } from "@/components/ui/Nav";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { COPY, translator } from "@/lib/copy";
import { LOCALES, localePath, profile, type Locale } from "@/lib/profile";
import { LANGUAGE_NAME, personJsonLd } from "@/lib/site";

/** La página completa en un idioma. La usan app/(en)/page.tsx ("/") y app/(es)/es/page.tsx ("/es"). */
export function Home({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const p = profile;
  return (
    <EntryProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd(locale)).replace(/</g, "\u003c") }} />
      <Cover
        text={{
          first: p.shortName.first.toUpperCase(),
          last: p.shortName.last.split(" ")[0].toUpperCase(),
          tagline: p.tagline,
          enter: t(COPY.enter),
          hintMove: t(COPY.coverHintMove),
          hintMoveText: t(COPY.coverHintMoveText),
          hintEnterText: t(COPY.coverHintEnterText),
        }}
      />
      <SiteShell>
        <a href="#main" className="skip-link">
          {t(COPY.skipLink)}
        </a>
        <ScrollProgress />
        <Nav
          locale={locale}
          sections={p.sections.map((s) => ({ id: s.id, label: s.label[locale] }))}
          brand={{ initials: p.initials, first: p.shortName.first.toLowerCase(), last: p.shortName.last.split(" ")[0].toLowerCase() }}
          languages={LOCALES.map((l) => ({ locale: l, href: localePath(l), name: LANGUAGE_NAME[l] }))}
          labels={{ main: t(COPY.navMain), open: t(COPY.menuOpen), close: t(COPY.menuClose), language: t(COPY.langSwitch) }}
        />
        <main id="main">
          <Hero locale={locale} />
          <Skills locale={locale} />
          <Experience locale={locale} />
          <Projects locale={locale} />
          <Education locale={locale} />
          <Contact locale={locale} />
        </main>
        <Footer locale={locale} />
        <Chat locale={locale} />
      </SiteShell>
      <Cursor />
      <Effects />
    </EntryProvider>
  );
}
