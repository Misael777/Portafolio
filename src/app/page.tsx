import { profile } from "@/lib/profile";

// Sprint 0 — placeholder. Cover, Hero y secciones llegan en los Sprints 1–3.
export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="font-mono text-xs tracking-[0.3em] text-accent uppercase">Sprint 0 · en construcción</p>
      <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{profile.name}</h1>
      <p className="max-w-xl text-lg text-muted">{profile.role}</p>
      <a
        href={profile.contact.github}
        className="rounded-full border border-line-hi px-5 py-2 font-mono text-sm text-fg transition-colors hover:bg-accent/10"
      >
        GitHub ↗
      </a>
    </main>
  );
}
