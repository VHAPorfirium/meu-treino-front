import type { ExerciseMode, ExerciseStatus, TodayExercise, WorkoutExerciseLog } from '@/lib/types';

export interface ExerciseSetProgress {
  completedSets: number;
  prescribedSets: number;
  ratio: number;
  percentage: number;
  isAllSetsDone: boolean;
  progressLabel: string;
  resolvedStatus: ExerciseStatus | null;
}

/**
 * Regra verdadeira de progresso por série:
 * - Exercício de repetições (REPS) só vira DONE quando todas as séries prescritas
 *   foram registradas (completedSets >= prescribedSets).
 * - Antes disso, com pelo menos 1 série registrada (ex.: 1/3), permanece IN_PROGRESS.
 */
export function resolveExerciseSetProgress(input: {
  mode: ExerciseMode;
  prescribedSets: number;
  completedSets: number;
  currentStatus?: ExerciseStatus;
}): ExerciseSetProgress {
  const prescribedSets =
    input.mode === 'TIME' ? 1 : Math.max(1, Math.trunc(input.prescribedSets));
  const completedSets = Math.max(0, Math.trunc(input.completedSets));
  const clampedForRatio = Math.min(completedSets, prescribedSets);
  const ratio = prescribedSets > 0 ? clampedForRatio / prescribedSets : 0;
  const percentage = Math.round(ratio * 100);
  const isAllSetsDone = completedSets >= prescribedSets;
  const progressLabel = `${completedSets}/${prescribedSets}`;

  let resolvedStatus: ExerciseStatus | null = null;
  if (input.currentStatus === 'SKIPPED' || input.currentStatus === 'REPLACED') {
    resolvedStatus = input.currentStatus;
  } else if (input.mode === 'TIME') {
    resolvedStatus = input.currentStatus ?? (completedSets > 0 ? 'DONE' : null);
  } else if (isAllSetsDone) {
    resolvedStatus = 'DONE';
  } else if (completedSets > 0) {
    resolvedStatus = 'IN_PROGRESS';
  } else if (input.currentStatus === 'IN_PROGRESS') {
    resolvedStatus = 'IN_PROGRESS';
  }

  return {
    completedSets,
    prescribedSets,
    ratio,
    percentage,
    isAllSetsDone,
    progressLabel,
    resolvedStatus,
  };
}

/** Quantas séries efetivas foram registradas no log de um exercício. */
export function getLoggedSetsCount(
  exercise: Pick<TodayExercise, 'mode' | 'sets'>,
  log?: WorkoutExerciseLog,
): number {
  if (!log) return 0;
  if (log.status === 'SKIPPED') return 0;
  if (log.sets && log.sets.length > 0) return log.sets.length;
  if (typeof log.setsCompleted === 'number') return Math.max(0, log.setsCompleted);
  if (log.status === 'DONE' || log.status === 'REPLACED') {
    return exercise.mode === 'TIME' ? 1 : Math.max(1, exercise.sets);
  }
  return 0;
}

/** True somente quando o exercício foi concluído, trocado ou pulado (IN_PROGRESS continua em aberto). */
export function isExerciseFinished(log?: WorkoutExerciseLog): boolean {
  return (
    log?.status === 'DONE' ||
    log?.status === 'REPLACED' ||
    log?.status === 'SKIPPED'
  );
}

/** True apenas quando o exercício foi de fato executado (DONE ou REPLACED). */
export function isExerciseCompleted(log?: WorkoutExerciseLog): boolean {
  return log?.status === 'DONE' || log?.status === 'REPLACED';
}

export interface WorkoutProgressSummary {
  totalExercises: number;
  completedExercises: number;
  inProgressExercises: number;
  skippedExercises: number;
  finishedExercises: number;
  pendingExercises: number;
  completedSets: number;
  prescribedSets: number;
  completionPct: number;
  currentExerciseId: string | undefined;
}

export function summarizeWorkoutProgress(
  exercises: Pick<TodayExercise, 'id' | 'mode' | 'sets'>[],
  exerciseLogById: Record<string, WorkoutExerciseLog>,
  isSessionCompleted = false,
): WorkoutProgressSummary {
  let completedExercises = 0;
  let inProgressExercises = 0;
  let skippedExercises = 0;
  let completedSets = 0;
  let prescribedSets = 0;
  let currentExerciseId: string | undefined;

  for (const exercise of exercises) {
    const targetSets = exercise.mode === 'TIME' ? 1 : Math.max(1, exercise.sets);
    prescribedSets += targetSets;

    const log = exerciseLogById[exercise.id];
    const loggedSets = getLoggedSetsCount(exercise, log);

    if (isExerciseCompleted(log)) {
      completedExercises++;
      completedSets += Math.min(loggedSets, targetSets);
    } else if (log?.status === 'SKIPPED') {
      skippedExercises++;
    } else {
      if (log?.status === 'IN_PROGRESS') {
        inProgressExercises++;
        completedSets += Math.min(loggedSets, targetSets);
      }
      if (!isSessionCompleted && !currentExerciseId) {
        currentExerciseId = exercise.id;
      }
    }
  }

  const finishedExercises = completedExercises + skippedExercises;
  const pendingExercises = exercises.length - finishedExercises;
  const completionPct =
    prescribedSets > 0 ? Math.round((completedSets / prescribedSets) * 100) : 0;

  return {
    totalExercises: exercises.length,
    completedExercises,
    inProgressExercises,
    skippedExercises,
    finishedExercises,
    pendingExercises,
    completedSets,
    prescribedSets,
    completionPct,
    currentExerciseId,
  };
}
