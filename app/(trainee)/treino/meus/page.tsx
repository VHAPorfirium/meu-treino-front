'use client';

import Link from 'next/link';
import type { CurrentProgram, HistoryEntry, Reschedule, Workout } from '@/lib/types';
import { programsApi, reschedulesApi, workoutLogsApi, workoutsApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import {
  describeExerciseCount,
  findLastCompletionByWorkoutId,
  shortWeekdayLabel,
  workoutLetter,
} from '@/lib/trainee/workout-history';
import { describeWorkoutDay, listOpenReschedules } from '@/lib/trainee/schedule';
import { findOngoingWorkout } from '@/lib/trainee/ongoing-workout';
import { AppHeader } from '@/components/layout/app-header';
import { OngoingWorkoutCard } from '@/components/trainee/ongoing-workout-card';
import { SectionTitle } from '@/components/trainee/section-title';
import { Pill, WorkoutListItem } from '@/components/trainee/workout-list-item';
import { AsyncContent } from '@/components/ui/async-content';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState } from '@/components/ui/screen-states';

const MILLISECONDS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

interface AssignedWorkouts {
  workouts: Workout[];
  historyEntries: HistoryEntry[];
  currentProgram: CurrentProgram | null;
  reschedules: Reschedule[];
}

/** Tudo de uma vez: a lista não se reorganiza quando o programa ou o histórico chega depois. */
async function loadAssignedWorkouts(): Promise<AssignedWorkouts> {
  const [workouts, historyEntries, currentProgram, reschedules] = await Promise.all([
    workoutsApi.mine(),
    workoutLogsApi.myHistory().catch(() => []),
    programsApi.current().catch(() => null),
    reschedulesApi.mine().catch(() => []),
  ]);
  return { workouts, historyEntries, currentProgram, reschedules };
}

/** Aba "Treinos": os do programa (com o progresso no topo) e os avulsos separados. */
export default function TreinosDoAlunoPage() {
  const assignedWorkouts = useAsyncData(loadAssignedWorkouts);

  return (
    <>
      <AppHeader title="Treinos" />
      <div className="space-y-4 p-4 pb-28">
        <AsyncContent resource={assignedWorkouts} errorTitle="Não deu para carregar seus treinos">
          {(loadedWorkouts) => <WorkoutSections {...loadedWorkouts} />}
        </AsyncContent>

        <Link
          href="/treino/historico"
          className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 transition active:scale-[.99]"
        >
          <NavIcon name="history" className="h-5 w-5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-extrabold text-ink">Seu histórico</span>
            <span className="block text-[13px] font-semibold text-muted">
              Calendário do mês e todas as sessões
            </span>
          </span>
          <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted" />
        </Link>
      </div>
    </>
  );
}

function WorkoutSections({
  workouts,
  historyEntries,
  currentProgram,
  reschedules,
}: AssignedWorkouts) {
  if (workouts.length === 0) {
    return (
      <EmptyState icon="workouts" title="Você ainda não tem treino">
        Quando seu personal enviar um treino, ele aparece aqui.
      </EmptyState>
    );
  }

  const lastCompletionByWorkoutId = findLastCompletionByWorkoutId(historyEntries);
  const ongoingWorkout = findOngoingWorkout(historyEntries, workouts);
  const openReschedules = listOpenReschedules(reschedules, historyEntries);
  const programWorkoutIds = new Set(currentProgram?.program.workouts.map((workout) => workout.id) ?? []);
  const programWorkouts = workouts.filter((workout) => programWorkoutIds.has(workout.id));
  const otherWorkouts = workouts.filter((workout) => !programWorkoutIds.has(workout.id));
  const isOutsideDeadlineProgram = Boolean(currentProgram?.hasDeadline) && programWorkouts.length > 0;

  function describeWorkoutBadge(workout: Workout) {
    if (workout._count?.exercises === 0) return <Pill tone="skip">Sem exercícios</Pill>;
    if (!workout.active) return <Pill>Inativo</Pill>;
    if (workout.id === ongoingWorkout?.id) return <Pill tone="gold">Em andamento</Pill>;
    const isRescheduled = openReschedules.some(({ workoutId }) => workoutId === workout.id);
    if (isRescheduled) return <Pill>{describeWorkoutDay(workout, openReschedules)}</Pill>;
    const lastCompletion = lastCompletionByWorkoutId.get(workout.id);
    if (lastCompletion && Date.now() - lastCompletion.getTime() < MILLISECONDS_PER_WEEK) {
      return <Pill tone="done">Feito {shortWeekdayLabel(lastCompletion.getDay()).toLowerCase()}</Pill>;
    }
    return <Pill>{describeWorkoutDay(workout, openReschedules) ?? 'Livre'}</Pill>;
  }

  function renderWorkoutList(listedWorkouts: Workout[], firstLetterIndex: number) {
    return (
      <div className="space-y-2">
        {listedWorkouts.map((workout, workoutIndex) => (
          <WorkoutListItem
            key={workout.id}
            href={`/treino/sessao/${workout.id}`}
            letter={workoutLetter(firstLetterIndex + workoutIndex)}
            title={workout.name}
            subtitle={describeExerciseCount(workout)}
            badge={describeWorkoutBadge(workout)}
          />
        ))}
      </div>
    );
  }

  return (
    <>
      {ongoingWorkout && <OngoingWorkoutCard ongoingWorkout={ongoingWorkout} />}

      {currentProgram && programWorkouts.length > 0 && (
        <section>
          <SectionTitle
            action={
              currentProgram.progress && (
                <span className="shrink-0 text-sm font-extrabold text-gold">
                  Dia {currentProgram.progress.currentDayNumber} de {currentProgram.progress.totalDays}
                </span>
              )
            }
          >
            {currentProgram.program.name}
          </SectionTitle>
          {renderWorkoutList(programWorkouts, 0)}
        </section>
      )}

      {otherWorkouts.length > 0 && (
        <section>
          <SectionTitle
            action={
              isOutsideDeadlineProgram &&
              currentProgram && (
                <span className="shrink-0 text-[13px] font-semibold text-muted">
                  Não contam no {PROGRAM_TYPE_RULES[currentProgram.program.type].label.toLowerCase()}
                </span>
              )
            }
          >
            {programWorkouts.length > 0 ? 'Outros treinos' : 'Seus treinos'}
          </SectionTitle>
          {renderWorkoutList(otherWorkouts, programWorkouts.length)}
        </section>
      )}
    </>
  );
}
