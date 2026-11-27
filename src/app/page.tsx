import { Cover } from "@/components/sections/Cover";
import { Hero } from "@/components/sections/Hero";
import { SectionStub } from "@/components/sections/SectionStub";
import { Cursor } from "@/components/ui/Cursor";
import { EntryProvider, SiteShell } from "@/components/ui/EntryProvider";
import { Nav } from "@/components/ui/Nav";
import { ScrollProgress } from "@/components/ui/ScrollProgress";
import { locale, profile } from "@/lib/profile";

const SPRINT_FOR: Record<string, number> = { skills: 2, experience: 2, projects: 3, education: 2, contact: 2 };

export default function Home() {
  return (
    <EntryProvider>
      <Cover />
      <SiteShell>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <ScrollProgress />
        <Nav />
        <main id="main">
          <Hero />
          {profile.sections.map((s) => (
            <SectionStub key={s.id} id={s.id} title={s.label[locale]} sprint={SPRINT_FOR[s.id] ?? 2} />
          ))}
        </main>
      </SiteShell>
      <Cursor />
    </EntryProvider>
  );
}
