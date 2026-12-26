import { Button } from '@/components/ui/button';
import { canStartWorkout } from '@/lib/workout/empty-workout-guard';

/** Botão de começar; treino sem exercícios explica por que não dá. */
export function StartWorkoutAction({
  exerciseCount,
  isStarting = false,
  onStart,
}: {
  exerciseCount: number;
  isStarting?: boolean;
  onStart: () => void;
}) {
  const startCheck = canStartWorkout(exerciseCount);
  if (!startCheck.allowed) {
    return (
      <div className="space-y-3 rounded-2xl border border-line bg-card p-4 text-center">
        <p className="text-sm font-bold text-brand-ink">{startCheck.reason}</p>
        <Button className="w-full py-4 text-[17px]" disabled>
          Iniciar treino
        </Button>
      </div>
    );
  }
  return (
    <Button className="w-full py-4 text-[17px]" disabled={isStarting} onClick={onStart}>
      {isStarting ? 'Iniciando…' : 'Iniciar treino'}
    </Button>
  );
}
