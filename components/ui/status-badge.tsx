import type { ExerciseStatus } from '@/lib/types';
import { NavIcon, type NavIconName } from './nav-icons';

const STATUS_APPEARANCE: Record<
  ExerciseStatus,
  { label: string; className: string; icon: NavIconName }
> = {
  IN_PROGRESS: { label: 'Em andamento', className: 'bg-gold-bg text-gold', icon: 'clock' },
  DONE: { label: 'Feito', className: 'bg-done-bg text-done-ink', icon: 'check' },
  SKIPPED: { label: 'Pulado', className: 'bg-skip-bg text-skip', icon: 'close' },
  REPLACED: { label: 'Trocado', className: 'bg-replace-bg text-replace', icon: 'switch' },
};

export function StatusBadge({
  status,
  label,
}: {
  status: ExerciseStatus;
  /** Rótulo customizado (ex.: "1/3" enquanto séries ainda estão em andamento). */
  label?: string;
}) {
  const appearance = STATUS_APPEARANCE[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${appearance.className}`}
    >
      <NavIcon name={appearance.icon} className="h-3 w-3" strokeWidth={3} />
      {label ?? appearance.label}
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
