import type { HistoryEntry, Workout } from '@/lib/types';
import { toLocalDayKey } from './workout-history';

export interface OngoingWorkout {
  id: string;
  name: string;
  markedExerciseCount: number;
  /** `undefined` quando a API não mandou a contagem do treino. */
  exerciseCount: number | undefined;
}

type ExerciseLogEntry = HistoryEntry['exerciseLogs'][number];

/** Exercício parcial só conta com série registrada (o aluno pode ter desmarcado todas). */
function isMarked(exerciseLog: ExerciseLogEntry): boolean {
  return exerciseLog.status !== 'IN_PROGRESS' || (exerciseLog.setsCompleted ?? 0) > 0;
}

/**
 * Treino que o aluno começou hoje e ainda não finalizou (o mais recente, se houver mais de um).
 * Só considera treinos ativos na lista dele: os outros não podem mais ser abertos.
 */
export function findOngoingWorkout(
  historyEntries: HistoryEntry[],
  assignedWorkouts: Workout[],
  today: Date = new Date(),
): OngoingWorkout | null {
  const todayDayKey = toLocalDayKey(today);
  const activeWorkoutById = new Map(
    assignedWorkouts.filter((workout) => workout.active).map((workout) => [workout.id, workout]),
  );

  const [latestOpenEntry] = historyEntries
    .filter(
      (historyEntry) =>
        !historyEntry.completed &&
        toLocalDayKey(new Date(historyEntry.date)) === todayDayKey &&
        activeWorkoutById.has(historyEntry.workout.id),
    )
    .sort((first, second) => second.date.localeCompare(first.date));
  if (!latestOpenEntry) return null;

  return {
    id: latestOpenEntry.workout.id,
    name: latestOpenEntry.workout.name,
    markedExerciseCount: latestOpenEntry.exerciseLogs.filter(isMarked).length,
    exerciseCount: activeWorkoutById.get(latestOpenEntry.workout.id)?._count?.exercises,
  };
}

/** "2 de 6 exercícios marcados" ou "Nenhum exercício marcado ainda". */
export function describeOngoingProgress(ongoingWorkout: OngoingWorkout): string {
  const { markedExerciseCount, exerciseCount } = ongoingWorkout;
  if (markedExerciseCount === 0) return 'Nenhum exercício marcado ainda';
  if (exerciseCount === undefined) {
    return `${markedExerciseCount} exercício${markedExerciseCount === 1 ? ' marcado' : 's marcados'}`;
  }
  return `${markedExerciseCount} de ${exerciseCount} exercício${
    exerciseCount === 1 ? ' marcado' : 's marcados'
  }`;
}
