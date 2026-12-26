'use client';

/** Opção arredondada de uma fila de escolhas (dia da semana, filtro da lista). */
export function FilterChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-[40px] rounded-full px-3.5 text-[13px] font-bold transition active:scale-95 ${
        active ? 'bg-brand text-white shadow-sm' : 'bg-chip text-muted hover:text-ink'
      }`}
    >
      {label}
    </button>
  );
}
