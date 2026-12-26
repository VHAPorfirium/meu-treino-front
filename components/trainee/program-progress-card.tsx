import type { CurrentProgram } from '@/lib/types';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { NavIcon } from '@/components/ui/nav-icons';

/** Apoio da tela Hoje: em que dia do desafio/mesociclo o aluno está, ou a conquista ao terminar. */
export function ProgramProgressCard({
  currentProgram,
  onOpenAchievement,
}: {
  currentProgram: CurrentProgram;
  onOpenAchievement: () => void;
}) {
  const { program, progress, status } = currentProgram;

  if (status === 'COMPLETED') {
    return (
      <button
        type="button"
        onClick={onOpenAchievement}
        className="flex min-h-[64px] w-full items-center gap-3 rounded-2xl bg-gold-bg px-4 py-3 text-left text-gold transition active:scale-[.99]"
      >
        <NavIcon name="achievements" className="h-6 w-6 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold">{program.name}</span>
          <span className="block text-sm font-semibold">
            {PROGRAM_TYPE_RULES[program.type].label} concluído. Ver conquista
          </span>
        </span>
        <NavIcon name="chevron-right" className="h-5 w-5 shrink-0" />
      </button>
    );
  }

  if (!progress) return null;

  return (
    <section className="rounded-2xl border border-line bg-card px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[15px] font-extrabold text-ink">{program.name}</p>
        <p className="shrink-0 text-[15px] font-extrabold text-gold">
          Dia {progress.currentDayNumber} de {progress.totalDays}
        </p>
      </div>
      <div
        className="mt-2.5 h-2 overflow-hidden rounded-full bg-chip"
        role="progressbar"
        aria-label={`Progresso do ${PROGRAM_TYPE_RULES[program.type].label.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.progressPercentage}
      >
        <div
          className="h-full rounded-full bg-gold"
          style={{ width: `${progress.progressPercentage}%` }}
        />
      </div>
      <p className="mt-2 text-sm font-semibold text-muted">
        {progress.isLastDayReached
          ? 'Último dia. Finalize um treino para conquistar o troféu.'
          : `${progress.completedWorkoutsCount} treino${
              progress.completedWorkoutsCount === 1 ? ' feito' : 's feitos'
            } até agora`}
      </p>
    </section>
  );
}
