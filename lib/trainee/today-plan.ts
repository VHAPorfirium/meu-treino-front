import type { HistoryEntry, Reschedule, TodayResponse, Workout } from '@/lib/types';
import { estimateWorkoutMinutes } from '@/lib/workout/estimate-duration';
import { findOngoingWorkout, type SessionSnapshot } from './ongoing-workout';
import { addDays, describeDay, findRescheduleTo, isScheduledOn } from './schedule';
import { longWeekdayLabel, toLocalDayKey } from './workout-history';

/** Com a vez desta semana remarcada, a próxima pode estar a até duas semanas. */
const MAXIMUM_DAYS_AHEAD = 14;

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
      /** Dia da rotina de onde o aluno trouxe este treino para hoje. */
      rescheduledFromDayKey: string | null;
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
  reschedules?: Reschedule[];
  today?: Date;
}

export function resolveTodayPlan(input: TodayPlanInput): TodayPlan {
  const {
    assignedWorkouts,
    historyEntries,
    todayResponse,
    priorityWorkoutIds,
    reschedules = [],
    today = new Date(),
  } = input;
  const activeWorkouts = assignedWorkouts.filter((workout) => workout.active);
  const sessionsOfToday = collectSessionsOfToday(historyEntries, todayResponse, today);

  const ongoingWorkout = findOngoingWorkout(sessionsOfToday, activeWorkouts, today);
  if (ongoingWorkout) {
    const { markedExerciseCount, ...workout } = ongoingWorkout;
    return { state: 'in_progress', workout, markedExerciseCount };
  }

  const scheduledForToday = listScheduledForToday(input);
  const pendingWorkouts = listPendingForToday(input);

  // Treino extra não encerra o dia: se há treino marcado para hoje, é ele que precisa estar feito.
  const completedSession = sessionsOfToday.find(
    (session) =>
      session.completed &&
      (scheduledForToday.length === 0 ||
        scheduledForToday.some((workout) => workout.id === session.workout.id)),
  );
  // Quem trouxe um treino para hoje combinou fazer os dois: o dia só acaba com todos feitos.
  const hasRescheduledWorkout = scheduledForToday.some((workout) =>
    findRescheduleTo(workout.id, today, reschedules),
  );
  const isDayFinished = !hasRescheduledWorkout || pendingWorkouts.length === 0;
  if (completedSession && isDayFinished) {
    return buildCompletedPlan(completedSession, activeWorkouts, reschedules, today);
  }

  if (activeWorkouts.length === 0) return { state: 'no_workouts' };

  if (pendingWorkouts.length > 0) {
    const [workout] = pendingWorkouts;
    return {
      ...buildReadyPlan(workout, todayResponse, false),
      rescheduledFromDayKey:
        findRescheduleTo(workout.id, today, reschedules)?.originalDayKey ?? null,
    };
  }

  const priorityWorkouts = activeWorkouts.filter((workout) => priorityWorkoutIds.has(workout.id));
  const candidateWorkouts = priorityWorkouts.length > 0 ? priorityWorkouts : activeWorkouts;
  const hasFixedDays = candidateWorkouts.some((workout) => workout.dayOfWeek !== null);
  if (hasFixedDays) {
    return { state: 'rest', nextWorkout: findNextWorkout(activeWorkouts, today, reschedules) };
  }

  return buildReadyPlan(pickSuggestion(candidateWorkouts, todayResponse), todayResponse, true);
}

/** Treinos de hoje, já com as remarcações: primeiro o remarcado, depois os do programa. */
function listScheduledForToday({
  assignedWorkouts,
  priorityWorkoutIds,
  reschedules = [],
  today = new Date(),
}: TodayPlanInput): Workout[] {
  const importance = (workout: Workout) => {
    if (findRescheduleTo(workout.id, today, reschedules)) return 0;
    return priorityWorkoutIds.has(workout.id) ? 1 : 2;
  };
  return assignedWorkouts
    .filter((workout) => workout.active && isScheduledOn(workout, today, reschedules))
    .sort((first, second) => importance(first) - importance(second));
}

/** Treinos de hoje que ainda não foram concluídos. */
export function listPendingForToday(input: TodayPlanInput): Workout[] {
  const { historyEntries, todayResponse, today = new Date() } = input;
  const completedWorkoutIds = new Set(
    collectSessionsOfToday(historyEntries, todayResponse, today)
      .filter((session) => session.completed)
      .map((session) => session.workout.id),
  );
  return listScheduledForToday(input).filter((workout) => !completedWorkoutIds.has(workout.id));
}

/** Próximo treino com dia marcado, a partir de amanhã. */
export function findNextWorkout(
  workouts: Workout[],
  today: Date = new Date(),
  reschedules: Reschedule[] = [],
): NextWorkout | null {
  for (let daysAhead = 1; daysAhead <= MAXIMUM_DAYS_AHEAD; daysAhead += 1) {
    const date = addDays(today, daysAhead);
    const nextWorkout = workouts.find((workout) => isScheduledOn(workout, date, reschedules));
    if (nextWorkout) return { name: nextWorkout.name, dayLabel: describeDayAhead(date, daysAhead) };
  }
  return null;
}

function describeDayAhead(date: Date, daysAhead: number): string {
  if (daysAhead === 1) return 'amanhã';
  if (daysAhead > 7) return describeDay(toLocalDayKey(date));
  const weekdayLabel = longWeekdayLabel(date.getDay());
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
  reschedules: Reschedule[],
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
    nextWorkout: findNextWorkout(activeWorkouts, today, reschedules),
  };
}

function buildReadyPlan(
  workout: Workout,
  todayResponse: TodayResponse | null,
  isSuggestion: boolean,
): Extract<TodayPlan, { state: 'ready' }> {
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
    rescheduledFromDayKey: null,
  };
}

/** Sugestão do servidor quando ela serve; senão, o primeiro treino que já tem exercícios. */
function pickSuggestion(
  candidateWorkouts: Workout[],
  todayResponse: TodayResponse | null,
): Workout {
  return (
    candidateWorkouts.find((workout) => workout.id === todayResponse?.workout?.id) ??
    candidateWorkouts.find((workout) => workout._count?.exercises !== 0) ??
    candidateWorkouts[0]
  );
}
