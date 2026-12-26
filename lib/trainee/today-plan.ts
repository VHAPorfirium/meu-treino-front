import type { HistoryEntry, TodayResponse, Workout } from '@/lib/types';
import { estimateWorkoutMinutes } from '@/lib/workout/estimate-duration';
import { findOngoingWorkout, type SessionSnapshot } from './ongoing-workout';
import { longWeekdayLabel, toLocalDayKey } from './workout-history';

export interface PlannedWorkout {
  id: string;
  name: string;
  /** `undefined` quando a API não mandou a contagem do treino. */
  exerciseCount: number | undefined;
}

export interface NextWorkout {
  name: string;
  /** "amanhã", "quinta" ou "segunda que vem". */
  dayLabel: string;
}

/** O que a tela Hoje mostra em destaque. Exatamente um estado por vez. */
export type TodayPlan =
  | { state: 'no_workouts' }
  | { state: 'in_progress'; workout: PlannedWorkout; markedExerciseCount: number }
  | {
      state: 'ready';
      workout: PlannedWorkout;
      estimatedMinutes: number | null;
      /** true = os treinos não têm dia fixo; este é só uma sugestão. */
      isSuggestion: boolean;
    }
  | {
      state: 'completed';
      workout: PlannedWorkout;
      doneExerciseCount: number;
      /** false = o treino saiu da lista do aluno e não pode mais ser aberto. */
      canOpen: boolean;
      nextWorkout: NextWorkout | null;
    }
  | { state: 'rest'; nextWorkout: NextWorkout | null };

export interface TodayPlanInput {
  assignedWorkouts: Workout[];
  historyEntries: HistoryEntry[];
  todayResponse: TodayResponse | null;
  /** Treinos do desafio/mesociclo em andamento: têm preferência. Vazio quando não há. */
  priorityWorkoutIds: Set<string>;
  today?: Date;
}

export function resolveTodayPlan({
  assignedWorkouts,
  historyEntries,
  todayResponse,
  priorityWorkoutIds,
  today = new Date(),
}: TodayPlanInput): TodayPlan {
  const activeWorkouts = assignedWorkouts.filter((workout) => workout.active);
  const sessionsOfToday = collectSessionsOfToday(historyEntries, todayResponse, today);

  const ongoingWorkout = findOngoingWorkout(sessionsOfToday, activeWorkouts, today);
  if (ongoingWorkout) {
    const { markedExerciseCount, ...workout } = ongoingWorkout;
    return { state: 'in_progress', workout, markedExerciseCount };
  }

  const priorityWorkouts = activeWorkouts.filter((workout) => priorityWorkoutIds.has(workout.id));
  const scheduledForToday = [
    ...priorityWorkouts,
    ...activeWorkouts.filter((workout) => !priorityWorkoutIds.has(workout.id)),
  ].filter((workout) => workout.dayOfWeek === today.getDay());

  // Treino extra não encerra o dia: se há treino marcado para hoje, é ele que precisa estar feito.
  const completedSession = sessionsOfToday.find(
    (session) =>
      session.completed &&
      (scheduledForToday.length === 0 ||
        scheduledForToday.some((workout) => workout.id === session.workout.id)),
  );
  if (completedSession) return buildCompletedPlan(completedSession, activeWorkouts, today);

  if (activeWorkouts.length === 0) return { state: 'no_workouts' };

  if (scheduledForToday.length > 0) {
    return buildReadyPlan(scheduledForToday[0], todayResponse, false);
  }

  const candidateWorkouts = priorityWorkouts.length > 0 ? priorityWorkouts : activeWorkouts;
  const hasFixedDays = candidateWorkouts.some((workout) => workout.dayOfWeek !== null);
  if (hasFixedDays) return { state: 'rest', nextWorkout: findNextWorkout(activeWorkouts, today) };

  return buildReadyPlan(pickSuggestion(candidateWorkouts, todayResponse), todayResponse, true);
}

/** Próximo treino com dia fixo, a partir de amanhã. */
export function findNextWorkout(workouts: Workout[], today: Date = new Date()): NextWorkout | null {
  const [closest] = workouts
    .flatMap((workout) =>
      workout.dayOfWeek === null
        ? []
        : [{ name: workout.name, dayOfWeek: workout.dayOfWeek, daysAhead: countDaysAhead(workout.dayOfWeek, today) }],
    )
    .sort((first, second) => first.daysAhead - second.daysAhead);
  if (!closest) return null;
  return { name: closest.name, dayLabel: describeDayAhead(closest.dayOfWeek, closest.daysAhead) };
}

function countDaysAhead(dayOfWeek: number, today: Date): number {
  return (dayOfWeek - today.getDay() + 7) % 7 || 7;
}

function describeDayAhead(dayOfWeek: number, daysAhead: number): string {
  if (daysAhead === 1) return 'amanhã';
  const weekdayLabel = longWeekdayLabel(dayOfWeek);
  return daysAhead === 7 ? `${weekdayLabel} que vem` : weekdayLabel;
}

/** Junta o histórico com a sessão do `/today`, que vale mesmo se o histórico não carregou. */
function collectSessionsOfToday(
  historyEntries: HistoryEntry[],
  todayResponse: TodayResponse | null,
  today: Date,
): SessionSnapshot[] {
  const sessions: SessionSnapshot[] = [...historyEntries];
  const todayLog = todayResponse?.workoutLog;
  const todayWorkout = todayResponse?.workout;
  if (todayLog && todayWorkout && !historyEntries.some((entry) => entry.id === todayLog.id)) {
    sessions.push({
      date: todayLog.date,
      completed: todayLog.completed,
      workout: { id: todayWorkout.id, name: todayWorkout.name },
      exerciseLogs: todayLog.exerciseLogs,
    });
  }
  const todayDayKey = toLocalDayKey(today);
  return sessions
    .filter((session) => toLocalDayKey(new Date(session.date)) === todayDayKey)
    .sort((first, second) => second.date.localeCompare(first.date));
}

function buildCompletedPlan(
  session: SessionSnapshot,
  activeWorkouts: Workout[],
  today: Date,
): TodayPlan {
  const activeWorkout = activeWorkouts.find((workout) => workout.id === session.workout.id);
  return {
    state: 'completed',
    workout: { ...session.workout, exerciseCount: activeWorkout?._count?.exercises },
    doneExerciseCount: session.exerciseLogs.filter(
      (exerciseLog) => exerciseLog.status === 'DONE' || exerciseLog.status === 'REPLACED',
    ).length,
    canOpen: Boolean(activeWorkout),
    nextWorkout: findNextWorkout(activeWorkouts, today),
  };
}

function buildReadyPlan(
  workout: Workout,
  todayResponse: TodayResponse | null,
  isSuggestion: boolean,
): TodayPlan {
  // Só o `/today` traz os exercícios, então o tempo estimado depende de ser o mesmo treino.
  const detailedWorkout = todayResponse?.workout?.id === workout.id ? todayResponse.workout : null;
  return {
    state: 'ready',
    workout: {
      id: workout.id,
      name: workout.name,
      exerciseCount: detailedWorkout?.exercises.length ?? workout._count?.exercises,
    },
    estimatedMinutes: detailedWorkout ? estimateWorkoutMinutes(detailedWorkout.exercises) : null,
    isSuggestion,
  };
}

/** Sugestão do servidor quando ela serve; senão, o primeiro treino que já tem exercícios. */
function pickSuggestion(candidateWorkouts: Workout[], todayResponse: TodayResponse | null): Workout {
  return (
    candidateWorkouts.find((workout) => workout.id === todayResponse?.workout?.id) ??
    candidateWorkouts.find((workout) => workout._count?.exercises !== 0) ??
    candidateWorkouts[0]
  );
}
