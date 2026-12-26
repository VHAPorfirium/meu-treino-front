import type { Reschedule, Workout } from '@/lib/types';
import { describeMove } from '@/lib/trainee/schedule';

/** Treinos que o aluno mudou de dia e ainda vai fazer, com como voltar atrás. */
export function RescheduledWorkoutsCard({
  reschedules,
  workouts,
  isUndoing,
  onChangeDay,
  onUndo,
}: {
  reschedules: Reschedule[];
  workouts: Workout[];
  isUndoing: boolean;
  onChangeDay: (workout: Workout, reschedule: Reschedule) => void;
  onUndo: (workout: Workout, reschedule: Reschedule) => void;
}) {
  const rescheduledWorkouts = reschedules.flatMap((reschedule) => {
    const workout = workouts.find(({ id }) => id === reschedule.workoutId);
    return workout ? [{ reschedule, workout }] : [];
  });
  if (rescheduledWorkouts.length === 0) return null;

  return (
    <section className="rounded-2xl border border-line bg-card px-4 pb-1.5 pt-3.5">
      <h2 className="text-base font-extrabold text-ink">Remarcados</h2>
      <ul className="divide-y divide-line">
        {rescheduledWorkouts.map(({ reschedule, workout }) => (
          <li key={reschedule.id} className="pt-2.5">
            <p className="break-words text-[15px] font-extrabold text-ink">{workout.name}</p>
            <p className="text-sm font-semibold text-muted first-letter:uppercase">
              {describeMove(reschedule)}
            </p>
            <div className="flex gap-5">
              <button
                type="button"
                onClick={() => onChangeDay(workout, reschedule)}
                className="min-h-[44px] text-[15px] font-bold text-brand-ink"
              >
                Mudar dia
              </button>
              <button
                type="button"
                disabled={isUndoing}
                onClick={() => onUndo(workout, reschedule)}
                className="min-h-[44px] text-[15px] font-bold text-muted disabled:opacity-50"
              >
                Desfazer
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
