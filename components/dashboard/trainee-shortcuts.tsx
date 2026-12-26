import Link from 'next/link';
import type { UserSummary } from '@/lib/types';
import { traineeProfileHref } from '@/lib/navigation/dashboard-links';

/** Atalho do dashboard para a ficha de cada aluno. */
export function TraineeShortcuts({ trainees }: { trainees: UserSummary[] }) {
  return (
    <nav aria-label="Abrir a ficha de um aluno">
      <p className="mb-2 text-sm font-semibold text-muted">Abrir a ficha de</p>
      <div className="flex flex-wrap gap-1.5">
        {trainees.map(({ id, name }) => (
          <Link
            key={id}
            href={traineeProfileHref(id)}
            className="inline-flex min-h-[40px] items-center rounded-full bg-card px-3.5 text-[13px] font-bold text-ink"
          >
            {name.split(' ')[0]}
          </Link>
        ))}
      </div>
    </nav>
  );
}
