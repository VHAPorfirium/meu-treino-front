'use client';

/** Leva a uma parte da mesma tela. Só para telas longas. */
export function scrollToSection(sectionId: string, behavior: ScrollBehavior = 'smooth') {
  document.getElementById(sectionId)?.scrollIntoView({ behavior, block: 'start' });
}

export function SectionShortcuts({
  label,
  sections,
}: {
  label: string;
  sections: { id: string; label: string }[];
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5">
      {sections.map((section) => (
        <button
          key={section.id}
          type="button"
          onClick={() => scrollToSection(section.id)}
          className="min-h-[40px] rounded-full bg-card px-3.5 text-[13px] font-bold text-ink"
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}
