/** Placeholder de las secciones que se construyen en los Sprints 2–3 (permite probar nav y scroll). */
export function SectionStub({ id, title, sprint }: { id: string; title: string; sprint: number }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-line py-28">
      <div className="container-x">
        <p className="section-label">{title}</p>
        <h2 id={`${id}-title`} className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">
          {title}
        </h2>
        <p className="mt-4 font-mono text-sm text-muted">Coming in Sprint {sprint}.</p>
      </div>
    </section>
  );
}
