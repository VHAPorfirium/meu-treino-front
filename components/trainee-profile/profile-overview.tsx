'use client';

import Link from 'next/link';
import type { ProgressSummary, UserSummary } from '@/lib/types';
import type { ConditionAction, TraineeCondition } from '@/lib/dashboard/trainee-condition';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { newWorkoutHref } from '@/lib/navigation/dashboard-links';
import { findCurrentWeekSessionsCount, formatWeeklyGoal } from '@/lib/trainee/weekly-goal';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import { StatTile } from '@/components/trainee/stat-tile';
import { AsyncContent } from '@/components/ui/async-content';
import { NavIcon } from '@/components/ui/nav-icons';

const ALERT_ACTION_LABELS: Record<ConditionAction, string> = {
  send_workout: 'Montar treino',
  write_note: 'Escrever recado',
  review_workouts: 'Rever treinos',
};

/** Topo da ficha: quem é, como está e o que precisa de atenção. */
export function ProfileOverview({
  trainee,
  condition,
  progress,
  onWriteNote,
  onReviewWorkouts,
}: {
  trainee: UserSummary;
  condition: AsyncResource<TraineeCondition>;
  progress: AsyncResource<ProgressSummary>;
  onWriteNote: () => void;
  onReviewWorkouts: () => void;
}) {
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="flex items-center gap-3.5">
        <TraineeAvatar name={trainee.name} size={56} />
        <div className="min-w-0">
          <h2 className="break-words font-display text-[24px] font-extrabold leading-tight">
            {trainee.name}
          </h2>
          <p className="text-sm font-semibold text-muted">@{trainee.username}</p>
          {condition.data?.headline && (
            <p className="mt-0.5 text-sm font-bold text-ink">{condition.data.headline}</p>
          )}
        </div>
      </div>

      <AsyncContent
        resource={condition}
        errorTitle="Não deu para verificar como o aluno está"
        isInline
      >
        {({ alerts }) =>
          alerts.length === 0 ? (
            <p className="flex items-center gap-2 rounded-xl bg-done-bg px-3.5 py-3 text-sm font-bold text-done-ink">
              <NavIcon name="check" className="h-4 w-4 shrink-0" strokeWidth={3} />
              Em dia, nada pedindo atenção
            </p>
          ) : (
            <ul className="space-y-2">
              {alerts.map((alert) => (
                <li
                  key={alert.text}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-skip-bg px-3.5 py-2.5 text-skip"
                >
                  <span className="flex min-w-[170px] flex-1 items-center gap-2 text-sm font-bold">
                    <NavIcon name="alert" className="h-5 w-5 shrink-0" />
                    {alert.text}
                  </span>
                  <AlertAction
                    action={alert.action}
                    traineeId={trainee.id}
                    onWriteNote={onWriteNote}
                    onReviewWorkouts={onReviewWorkouts}
                  />
                </li>
              ))}
            </ul>
          )
        }
      </AsyncContent>

      <AsyncContent resource={progress} errorTitle="Não deu para carregar os números" isInline>
        {(summary) => <ProgressTiles summary={summary} />}
      </AsyncContent>
    </section>
  );
}

function AlertAction({
  action,
  traineeId,
  onWriteNote,
  onReviewWorkouts,
}: {
  action: ConditionAction;
  traineeId: string;
  onWriteNote: () => void;
  onReviewWorkouts: () => void;
}) {
  const className =
    'inline-flex min-h-[40px] items-center rounded-xl bg-card px-3.5 text-[13px] font-extrabold text-ink';
  if (action === 'send_workout') {
    return (
      <Link href={newWorkoutHref(traineeId)} className={className}>
        {ALERT_ACTION_LABELS[action]}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={action === 'write_note' ? onWriteNote : onReviewWorkouts}
      className={className}
    >
      {ALERT_ACTION_LABELS[action]}
    </button>
  );
}

function ProgressTiles({ summary }: { summary: ProgressSummary }) {
  const weeklyTarget = Math.max(1, Math.round(summary.sessions.target / 4));
  const loadChange = summary.cargaTotal.deltaPct;
  return (
    <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
      <StatTile
        value={formatWeeklyGoal(
          findCurrentWeekSessionsCount(summary.frequency.byWeek),
          weeklyTarget,
        )}
        label="treinos nesta semana"
      />
      <StatTile value={summary.sessions.last30days} label="treinos em 30 dias" />
      <StatTile value={`${summary.adherence.pct}%`} label="exercícios concluídos" />
      <StatTile
        value={`${loadChange > 0 ? '+' : ''}${loadChange}%`}
        label="carga vs mês anterior"
        valueClassName={loadChange > 0 ? '!text-done' : ''}
      />
    </div>
  );
}
