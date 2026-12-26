import type { TodayExercise } from '@/lib/types';

const SECONDS_PER_SET = 40;
const DEFAULT_REST_SECONDS = 60;
const ROUNDING_IN_MINUTES = 5;

type EstimatableExercise = Pick<TodayExercise, 'mode' | 'sets' | 'restSeconds' | 'durationSeconds'>;

function estimateExerciseSeconds(exercise: EstimatableExercise): number {
  if (exercise.mode === 'TIME') return exercise.durationSeconds ?? 0;
  return exercise.sets * (SECONDS_PER_SET + (exercise.restSeconds ?? DEFAULT_REST_SECONDS));
}

/**
 * Tempo aproximado do treino, arredondado de 5 em 5 minutos.
 * `null` quando o personal não informou nem descanso nem duração: seria chute.
 */
export function estimateWorkoutMinutes(exercises: EstimatableExercise[]): number | null {
  const hasTimeData = exercises.some(
    (exercise) => exercise.restSeconds !== null || exercise.durationSeconds !== null,
  );
  if (!hasTimeData) return null;

  const totalMinutes =
    exercises.reduce((total, exercise) => total + estimateExerciseSeconds(exercise), 0) / 60;
  return Math.max(ROUNDING_IN_MINUTES, Math.round(totalMinutes / ROUNDING_IN_MINUTES) * ROUNDING_IN_MINUTES);
}
