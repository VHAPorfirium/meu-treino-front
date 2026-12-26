import Link from 'next/link';
import { describeOngoingProgress, type OngoingWorkout } from '@/lib/trainee/ongoing-workout';

/** "Treino em andamento": leva o aluno de volta à sessão que ele deixou aberta hoje. */
export function OngoingWorkoutCard({ ongoingWorkout }: { ongoingWorkout: OngoingWorkout }) {
  return (
    <section className="rounded-3xl border-2 border-brand bg-card p-4 shadow-soft">
      <p className="text-[15px] font-bold text-brand-ink">
        Treino em andamento
      </p>
      <p className="mt-1 truncate font-display text-[22px] font-extrabold leading-tight text-ink">
        {ongoingWorkout.name}
      </p>
      <p className="text-[15px] font-semibold text-muted">{describeOngoingProgress(ongoingWorkout)}</p>
      <Link
        href={`/treino/sessao/${ongoingWorkout.id}`}
        className="mt-3 flex w-full items-center justify-center rounded-2xl bg-brand py-4 text-[17px] font-extrabold text-white shadow-brand transition active:scale-[.98]"
      >
        Continuar treino
      </Link>
    </section>
  );
}
