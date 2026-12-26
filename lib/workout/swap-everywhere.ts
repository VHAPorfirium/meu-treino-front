import { workoutsApi } from '@/lib/api/endpoints';

/** Troca o exercício em cada treino em que ele está, item por item. */
export async function swapExerciseInWorkouts(
  workoutIds: string[],
  currentExerciseId: string,
  newExerciseId: string,
): Promise<void> {
  for (const workoutId of workoutIds) {
    const { exercises } = await workoutsApi.get(workoutId);
    for (const item of exercises.filter(({ exercise }) => exercise.id === currentExerciseId)) {
      await workoutsApi.swapExercise(workoutId, item.id, newExerciseId);
    }
  }
}
