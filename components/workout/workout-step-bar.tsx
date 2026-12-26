import type { TodayExercise, WorkoutExerciseLog } from '@/lib/types';
import {
  getLoggedSetsCount,
  resolveExerciseSetProgress,
  summarizeWorkoutProgress,
} from '@/lib/workout/set-progress';

/** Barra de etapas: um segmento por exercício, com preenchimento proporcional para séries em andamento. */
export function WorkoutStepBar({
  exercises,
  exerciseLogById,
  currentExerciseId,
}: {
  exercises: TodayExercise[];
  exerciseLogById: Record<string, WorkoutExerciseLog>;
  currentExerciseId?: string;
}) {
  if (exercises.length === 0) return null;

  const progress = summarizeWorkoutProgress(exercises, exerciseLogById);
  const currentExercisePosition = currentExerciseId
    ? exercises.findIndex((exerciseItem) => exerciseItem.id === currentExerciseId) + 1
    : null;

  return (
    <div>
      <div className="flex gap-1">
        {exercises.map((exerciseItem) => {
          const log = exerciseLogById[exerciseItem.id];
          const exerciseStatus = log?.status;

          if (exerciseStatus === 'DONE' || exerciseStatus === 'REPLACED') {
            return (
              <div
                key={exerciseItem.id}
                className="h-1.5 flex-1 rounded-full bg-done"
              />
            );
          }

          if (exerciseStatus === 'SKIPPED') {
            return (
              <div
                key={exerciseItem.id}
                className="h-1.5 flex-1 rounded-full bg-skip"
              />
            );
          }

          if (exerciseStatus === 'IN_PROGRESS') {
            const setProgress = resolveExerciseSetProgress({
              mode: exerciseItem.mode,
              prescribedSets: exerciseItem.sets,
              completedSets: getLoggedSetsCount(exerciseItem, log),
              currentStatus: exerciseStatus,
            });
            return (
              <div
                key={exerciseItem.id}
                aria-label={`Em andamento: ${setProgress.progressLabel}`}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-chip"
              >
                <div
                  className="h-full rounded-full bg-gold transition-all"
                  style={{ width: `${Math.max(12, setProgress.percentage)}%` }}
                />
              </div>
            );
          }

          return (
            <div
              key={exerciseItem.id}
              className={`h-1.5 flex-1 rounded-full ${
                exerciseItem.id === currentExerciseId ? 'bg-brand/40' : 'bg-chip'
              }`}
            />
          );
        })}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-muted2">
        <span>
          {currentExercisePosition
            ? `Exercício ${currentExercisePosition} de ${exercises.length}`
            : `${progress.completedExercises} de ${exercises.length} exercícios concluídos`}
        </span>
        {progress.prescribedSets > 0 && (
          <span className="tabular-nums">
            {progress.completedSets}/{progress.prescribedSets} séries
          </span>
        )}
      </div>
    </div>
  );
}
