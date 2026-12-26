'use client';

import Link from 'next/link';
import type { TrainingProgram } from '@/lib/types';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { TraineeAvatar } from './trainee-avatar';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { traineeProfileHref } from '@/lib/navigation/dashboard-links';

/** Desafios e mesociclos em andamento, com o "Dia X de Y" de cada aluno. */
export function ProgramsInProgressPanel({
  programs,
}: {
  programs: AsyncResource<TrainingProgram[]>;
}) {

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-extrabold">Programas em andamento</h2>
        <Link href="/dashboard/programas" className="inline-flex min-h-[44px] items-center text-[13px] font-extrabold text-brand-ink">
          Ver todos
        </Link>
      </div>
      <AsyncContent resource={programs} errorTitle="Não deu para carregar os programas" isInline>
        {(loadedPrograms) => <Participations programs={loadedPrograms} />}
      </AsyncContent>
    </div>
  );
}

function Participations({ programs }: { programs: TrainingProgram[] }) {
  const participations = programs.flatMap((program) =>
    program.assignments
      .filter((assignment) => assignment.status === 'ACTIVE' && assignment.progress)
      .map((assignment) => ({ program, assignment })),
  );
  if (participations.length === 0) {
    return (
      <EmptyState
        title="Nenhum programa em andamento"
        action={{ label: 'Escolher um programa', href: '/dashboard/programas' }}
        isInline
      >
        Coloque alunos em um desafio ou mesociclo para acompanhar o dia a dia aqui.
      </EmptyState>
    );
  }

  return (
      <div className="divide-y divide-line">
        {participations.map(({ program, assignment }) => (
          <div key={assignment.id} className="flex items-center gap-3 py-2.5">
            <TraineeAvatar name={assignment.user.name} />
            <div className="min-w-0 flex-1">
              <Link
                href={traineeProfileHref(assignment.userId)}
                className="block truncate text-sm font-extrabold"
              >
                {assignment.user.name.split(' ')[0]}, {program.name}
              </Link>
              <p className="text-xs font-bold text-muted2">
                <ProgramTypeIcon programType={program.type} />
                Dia {assignment.progress!.currentDayNumber} de{' '}
                {assignment.progress!.totalDays}
              </p>
            </div>
            <div className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-chip">
              <div
                className="h-full rounded-full bg-gold"
                style={{ width: `${assignment.progress!.progressPercentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>
  );
}
