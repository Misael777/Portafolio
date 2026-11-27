import { Contact, Footer } from "@/components/sections/Contact";
import { Cover } from "@/components/sections/Cover";
import { Education } from "@/components/sections/Education";
import { Experience } from "@/components/sections/Experience";
import { Hero } from "@/components/sections/Hero";
import { SectionStub } from "@/components/sections/SectionStub";
import { Skills } from "@/components/sections/Skills";
import { Cursor } from "@/components/ui/Cursor";
import { Effects } from "@/components/ui/Effects";
import { EntryProvider, SiteShell } from "@/components/ui/EntryProvider";
import { Nav } from "@/components/ui/Nav";
import { ScrollProgress } from "@/components/ui/ScrollProgress";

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
          <Skills />
          <Experience />
          <SectionStub id="projects" title="Projects" sprint={3} />
          <Education />
          <Contact />
        </main>
        <Footer />
      </SiteShell>
      <Cursor />
      <Effects />
    </EntryProvider>
  );
}
