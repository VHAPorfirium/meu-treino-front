import type { ExerciseStatus } from '@/lib/types';

const map: Record<ExerciseStatus, { label: string; cls: string; icon: string }> = {
  IN_PROGRESS: { label: 'Em andamento', cls: 'bg-gold-bg text-gold', icon: '◐' },
  DONE: { label: 'Feito', cls: 'bg-done-bg text-done-ink', icon: '✓' },
  SKIPPED: { label: 'Pulado', cls: 'bg-skip-bg text-skip', icon: '✕' },
  REPLACED: { label: 'Trocado', cls: 'bg-replace-bg text-replace', icon: '⇄' },
};

export function StatusBadge({
  status,
  label,
}: {
  status: ExerciseStatus;
  /** Rótulo customizado (ex.: "1/3" enquanto séries ainda estão em andamento). */
  label?: string;
}) {
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${s.cls}`}
    >
      {s.icon} {label ?? s.label}
    </span>
  );
}

// cores de estado p/ uso inline (barra lateral, chip circular) — respeitam tema claro/escuro
export const STATUS_COLOR: Record<ExerciseStatus, { fg: string; bg: string }> = {
  IN_PROGRESS: { fg: 'rgb(var(--color-gold))', bg: 'rgb(var(--color-gold-bg))' },
  DONE: { fg: 'rgb(var(--color-done))', bg: 'rgb(var(--color-done-bg))' },
  SKIPPED: { fg: 'rgb(var(--color-skip))', bg: 'rgb(var(--color-skip-bg))' },
  REPLACED: { fg: 'rgb(var(--color-replace))', bg: 'rgb(var(--color-replace-bg))' },
};

export const STATUS_ICON: Record<ExerciseStatus, string> = {
  IN_PROGRESS: '◐',
  DONE: '✓',
  SKIPPED: '✕',
  REPLACED: '⇄',
};
