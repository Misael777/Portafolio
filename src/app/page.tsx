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
          <Projects />
          <Education />
          <Contact />
        </main>
        <Footer />
        <Chat />
      </SiteShell>
      <Cursor />
      <Effects />
    </EntryProvider>
  );
}
