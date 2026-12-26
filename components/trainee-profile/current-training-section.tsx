'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { CurrentProgram, Reschedule, UserSummary, Workout } from '@/lib/types';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import {
  newWorkoutHref,
  programsForTraineeHref,
  workoutHref,
} from '@/lib/navigation/dashboard-links';
import { describeExerciseCount, longWeekdayLabel } from '@/lib/trainee/workout-history';
import { describeMove } from '@/lib/trainee/schedule';
import { WorkoutPreviewById } from '@/components/dashboard/workout-preview-modal';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { AsyncContent } from '@/components/ui/async-content';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState, ErrorState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

/** O que o aluno tem para treinar agora: programa em andamento e treinos enviados. */
export function CurrentTrainingSection({
  id,
  trainee,
  workouts,
  currentProgram,
  reschedules,
}: {
  id: string;
  trainee: UserSummary;
  workouts: AsyncResource<Workout[]>;
  currentProgram: CurrentProgram | null;
  /** Treinos que o aluno mudou de dia por conta própria. */
  reschedules: AsyncResource<Reschedule[]>;
}) {
  const [previewedWorkoutId, setPreviewedWorkoutId] = useState<string | null>(null);
  const firstName = trainee.name.split(' ')[0];
  const hasWorkouts = Boolean(workouts.data?.length);

  return (
    <ProfileSection
      id={id}
      title="Treino atual"
      action={
        hasWorkouts && (
          <Link
            href={newWorkoutHref(trainee.id)}
            className="inline-flex min-h-[40px] items-center rounded-xl bg-brand px-4 text-sm font-extrabold text-white"
          >
            Novo treino
          </Link>
        )
      }
    >
      {currentProgram && <CurrentProgramCard currentProgram={currentProgram} />}

      <AsyncContent resource={workouts} errorTitle="Não deu para carregar os treinos" isInline>
        {(assignedWorkouts) =>
          assignedWorkouts.length === 0 ? (
            <EmptyState
              title={`${firstName} ainda não tem treino`}
              action={{ label: 'Montar treino', href: newWorkoutHref(trainee.id) }}
              secondaryAction={{
                label: 'Usar um programa',
                href: programsForTraineeHref(trainee.id),
              }}
              isInline
            >
              Copie um treino parecido, monte do zero ou coloque {firstName} em um programa.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {assignedWorkouts.map((workout) => (
                <li key={workout.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                  <div className="min-w-[150px] flex-1">
                    <p className="break-words text-sm font-extrabold">{workout.name}</p>
                    <p className="text-[13px] font-semibold text-muted">
                      {[
                        describeExerciseCount(workout),
                        workout.dayOfWeek === null
                          ? 'sem dia marcado'
                          : longWeekdayLabel(workout.dayOfWeek),
                        workout.active ? '' : 'inativo, o aluno não vê',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    {reschedules.data
                      ?.filter(({ workoutId }) => workoutId === workout.id)
                      .map((reschedule) => (
                        <p
                          key={reschedule.id}
                          className="mt-1 flex items-start gap-1.5 text-[13px] font-bold text-ink"
                        >
                          <NavIcon name="history" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          Remarcado {describeMove(reschedule)}
                        </p>
                      ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewedWorkoutId(workout.id)}
                      className="min-h-[40px] rounded-xl bg-chip px-3.5 text-[13px] font-extrabold text-ink"
                    >
                      Prévia
                    </button>
                    <Link
                      href={workoutHref(workout.id)}
                      className="inline-flex min-h-[40px] items-center rounded-xl bg-chip px-3.5 text-[13px] font-extrabold text-ink"
                    >
                      Editar
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </AsyncContent>

      {hasWorkouts && reschedules.hasFailed && (
        <ErrorState
          title="Não deu para ver os treinos remarcados"
          onRetry={() => void reschedules.reload()}
          isInline
        />
      )}

      {previewedWorkoutId && (
        <WorkoutPreviewById
          workoutId={previewedWorkoutId}
          onClose={() => setPreviewedWorkoutId(null)}
        />
      )}
    </ProfileSection>
  );
}

function CurrentProgramCard({ currentProgram }: { currentProgram: CurrentProgram }) {
  const { program, progress } = currentProgram;
  return (
    <Link
      href={`/dashboard/programas?programa=${program.id}`}
      className="mb-2 block rounded-xl bg-gold-bg px-3.5 py-3"
    >
      <span className="block text-sm font-extrabold text-ink">
        <ProgramTypeIcon programType={program.type} />
        {program.name}
      </span>
      {progress && (
        <>
          <span className="mt-0.5 block text-[13px] font-semibold text-muted">
            Dia {progress.currentDayNumber} de {progress.totalDays}
          </span>
          <span className="mt-2 block h-2 overflow-hidden rounded-full bg-chip">
            <span
              className="block h-full rounded-full bg-gold"
              style={{ width: `${progress.progressPercentage}%` }}
            />
          </span>
        </>
      )}
    </Link>
  );
}
