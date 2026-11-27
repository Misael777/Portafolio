export function SectionHeader({ id, label, title, intro }: { id: string; label: string; title: string; intro?: string }) {
  return (
    <header className="reveal mb-14 max-w-2xl">
      <p className="section-label">{label}</p>
      <h2 id={`${id}-title`} className="section-title">
        {title}
      </h2>
      {intro && <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>}
    </header>
  );
}
