import type { TodayExercise, WorkoutDetail } from '@/lib/types';
import { ExerciseCard } from './exercise-card';
import { StartWorkoutAction } from './start-workout-action';
import { WorkoutSessionHeader } from './workout-session-header';
import { WorkoutStepBar } from './workout-step-bar';

const doNothing = () => {};
const saveNothing = async () => {};

/**
 * A tela que o aluno encontra ao abrir o treino, montada com os mesmos componentes
 * dela: se a tela do aluno mudar, a prévia muda junto. É só para olhar (`inert`).
 */
export function WorkoutPreview({ workout }: { workout: WorkoutDetail }) {
  const exercises: TodayExercise[] = workout.exercises.map((exerciseItem) => ({
    ...exerciseItem,
    alternatives: [],
  }));

  return (
    // o React 18 só leva `inert` para a página quando ele vai como texto
    <div {...({ inert: '' } as object)} className="pointer-events-none select-none">
      <WorkoutSessionHeader workoutName={workout.name} sessionStartedAt={null} />
      <div className="space-y-3 p-5">
        <WorkoutStepBar
          exercises={exercises}
          exerciseLogById={{}}
          currentExerciseId={exercises[0]?.id}
        />
        <StartWorkoutAction exerciseCount={exercises.length} onStart={doNothing} />
        {exercises.map((exerciseItem) => (
          <ExerciseCard key={exerciseItem.id} item={exerciseItem} onPatch={saveNothing} />
        ))}
      </div>
    </div>
  );
}
