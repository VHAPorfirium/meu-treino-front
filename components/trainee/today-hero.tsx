import type { ReactNode } from 'react';
import Link from 'next/link';
import type { NextWorkout, PlannedWorkout, TodayPlan } from '@/lib/trainee/today-plan';
import { describeOngoingProgress } from '@/lib/trainee/ongoing-workout';
import { describeDay } from '@/lib/trainee/schedule';
import { canStartWorkout } from '@/lib/workout/empty-workout-guard';
import { NavIcon } from '@/components/ui/nav-icons';

/** Destaque da tela Hoje: responde "o que eu faço agora?" com um único estado por vez. */
export function TodayHero({
  plan,
  onReschedule,
}: {
  plan: TodayPlan;
  onReschedule: (workout: PlannedWorkout) => void;
}) {
  switch (plan.state) {
    case 'in_progress':
      return (
        <ActionHero
          label="Treino em andamento"
          workout={plan.workout}
          summary={describeOngoingProgress({
            ...plan.workout,
            markedExerciseCount: plan.markedExerciseCount,
          })}
          filledSegmentCount={plan.markedExerciseCount}
          actionLabel="Continuar treino"
        />
      );
    case 'ready':
      return (
        <ActionHero
          label={describeReadyLabel(plan)}
          workout={plan.workout}
          summary={describeWorkoutSize(plan.workout.exerciseCount, plan.estimatedMinutes)}
          filledSegmentCount={0}
          actionLabel="Começar treino"
          blockedReason={canStartWorkout(plan.workout.exerciseCount ?? 1).reason}
          // sugestão não tem dia marcado, então não há o que remarcar
          onReschedule={plan.isSuggestion ? undefined : () => onReschedule(plan.workout)}
        />
      );
    case 'completed':
      return (
        <CompletedHero
          workout={plan.workout}
          doneExerciseCount={plan.doneExerciseCount}
          canOpen={plan.canOpen}
          nextWorkout={plan.nextWorkout}
        />
      );
    case 'rest':
      return (
        <QuietHero title="Hoje não tem treino">
          {plan.nextWorkout ? (
            <NextWorkoutLine nextWorkout={plan.nextWorkout} />
          ) : (
            'Aproveite para descansar.'
          )}
        </QuietHero>
      );
    case 'no_workouts':
      return (
        <QuietHero title="Você ainda não tem treino">
          Quando seu personal enviar um treino, ele aparece aqui.
        </QuietHero>
      );
  }
}

/** Reserva o espaço do destaque enquanto carrega, para a tela não pular nem piscar outro estado. */
export function TodayHeroSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando seu treino"
      className="h-[264px] rounded-3xl bg-chip motion-safe:animate-pulse"
    />
  );
}

export function TodayHeroError({ onRetry }: { onRetry: () => void }) {
  return (
    <QuietHero title="Não deu para carregar seu treino">
      Verifique sua conexão e tente de novo.
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-inverse px-5 text-[17px] font-extrabold text-on-inverse transition active:scale-[.98]"
      >
        Tentar de novo
      </button>
    </QuietHero>
  );
}

function ActionHero({
  label,
  workout,
  summary,
  filledSegmentCount,
  actionLabel,
  blockedReason = null,
  onReschedule,
}: {
  label: string;
  workout: PlannedWorkout;
  summary: string;
  filledSegmentCount: number;
  actionLabel: string;
  /** Quando existe, explica por que não dá para começar e tira o botão. */
  blockedReason?: string | null;
  onReschedule?: () => void;
}) {
  return (
    <section className="rounded-3xl bg-inverse p-5 text-on-inverse">
      <p className="text-[15px] font-bold text-on-inverse-muted">{label}</p>
      <WorkoutName name={workout.name} />
      {summary && <p className="mt-2 text-base font-semibold text-on-inverse-muted">{summary}</p>}
      <ExerciseSegments
        totalCount={workout.exerciseCount ?? 0}
        filledCount={filledSegmentCount}
        emptyClassName="bg-on-inverse/20"
        filledClassName="bg-brand"
      />
      {blockedReason ? (
        <p className="mt-5 text-[15px] font-semibold">{blockedReason}</p>
      ) : (
        <Link
          href={`/treino/sessao/${workout.id}`}
          className="mt-5 flex min-h-[64px] w-full items-center justify-center rounded-2xl bg-brand px-5 text-[21px] font-extrabold text-white transition active:scale-[.98]"
        >
          {actionLabel}
        </Link>
      )}
      {onReschedule && (
        <button
          type="button"
          onClick={onReschedule}
          className="-mb-2 mt-1 min-h-[48px] w-full text-[15px] font-bold text-on-inverse-muted"
        >
          Remarcar treino
        </button>
      )}
    </section>
  );
}

function CompletedHero({
  workout,
  doneExerciseCount,
  canOpen,
  nextWorkout,
}: {
  workout: PlannedWorkout;
  doneExerciseCount: number;
  canOpen: boolean;
  nextWorkout: NextWorkout | null;
}) {
  return (
    <section className="rounded-3xl bg-done-bg p-5 text-done-ink">
      <p className="flex items-center gap-2 text-[15px] font-bold">
        <NavIcon name="check" className="h-5 w-5 shrink-0" strokeWidth={3} />
        Treino de hoje concluído
      </p>
      <WorkoutName name={workout.name} />
      <p className="mt-2 text-base font-semibold">
        {describeDoneExercises(doneExerciseCount, workout.exerciseCount)}
      </p>
      <ExerciseSegments
        totalCount={workout.exerciseCount ?? 0}
        filledCount={doneExerciseCount}
        emptyClassName="bg-done/25"
        filledClassName="bg-done"
      />
      {nextWorkout && (
        <p className="mt-5 text-base font-semibold text-ink">
          <NextWorkoutLine nextWorkout={nextWorkout} />
        </p>
      )}
      {canOpen && (
        <Link
          href={`/treino/sessao/${workout.id}`}
          className="mt-1 inline-flex min-h-[44px] items-center text-[15px] font-bold underline underline-offset-4"
        >
          Ver o que você fez
        </Link>
      )}
    </section>
  );
}

function QuietHero({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <h2 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-ink">
        {title}
      </h2>
      <div className="mt-2 text-base font-semibold text-muted">{children}</div>
    </section>
  );
}

function WorkoutName({ name }: { name: string }) {
  return (
    <h2 className="mt-1 line-clamp-3 break-words font-display text-[34px] font-extrabold leading-[1.05] tracking-tight">
      {name}
    </h2>
  );
}

function NextWorkoutLine({ nextWorkout }: { nextWorkout: NextWorkout }) {
  return (
    <>
      Próximo treino: {nextWorkout.name}, {nextWorkout.dayLabel}.
    </>
  );
}

/** Um segmento por exercício, a mesma leitura da barra de etapas da execução. */
function ExerciseSegments({
  totalCount,
  filledCount,
  emptyClassName,
  filledClassName,
}: {
  totalCount: number;
  filledCount: number;
  emptyClassName: string;
  filledClassName: string;
}) {
  if (totalCount === 0) return null;
  return (
    <div aria-hidden className="mt-4 flex gap-1">
      {Array.from({ length: totalCount }, (_, segmentIndex) => (
        <span
          key={segmentIndex}
          className={`h-2 flex-1 rounded-full ${
            segmentIndex < filledCount ? filledClassName : emptyClassName
          }`}
        />
      ))}
    </div>
  );
}

function describeReadyLabel(plan: Extract<TodayPlan, { state: 'ready' }>): string {
  if (plan.rescheduledFromDayKey) {
    return `Treino de hoje, remarcado de ${describeDay(plan.rescheduledFromDayKey)}`;
  }
  return plan.isSuggestion ? 'Sugestão para hoje' : 'Treino de hoje';
}

/** "6 exercícios, cerca de 45 min" com o que houver de dado. */
function describeWorkoutSize(
  exerciseCount: number | undefined,
  estimatedMinutes: number | null,
): string {
  return [
    exerciseCount ? `${exerciseCount} exercício${exerciseCount === 1 ? '' : 's'}` : '',
    estimatedMinutes ? `cerca de ${estimatedMinutes} min` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

function describeDoneExercises(doneCount: number, exerciseCount: number | undefined): string {
  if (doneCount === 0) return 'Nenhum exercício completo';
  const totalLabel = exerciseCount ? ` de ${exerciseCount}` : '';
  const isSingular = (exerciseCount ?? doneCount) === 1;
  return `${doneCount}${totalLabel} exercício${isSingular ? ' feito' : 's feitos'}`;
}
