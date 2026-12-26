'use client';

import { useState } from 'react';
import type { HistoryEntry } from '@/lib/types';
import { workoutLogsApi } from '@/lib/api/endpoints';
import { collectSessionNotes, describeSessionResult } from '@/lib/dashboard/session-summary';
import type { useAsyncData } from '@/lib/hooks/use-async-data';
import { describeDay } from '@/lib/trainee/schedule';
import { newWorkoutHref } from '@/lib/navigation/dashboard-links';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

const SESSIONS_PER_PAGE = 5;

export interface SessionsPage {
  items: HistoryEntry[];
  total: number | null;
}

export function loadRecentSessions(traineeId: string, offset = 0): Promise<SessionsPage> {
  return workoutLogsApi.historyPage({ userId: traineeId, limit: SESSIONS_PER_PAGE, offset });
}

/** Últimas sessões do aluno, com o que ele escreveu em cada uma. */
export function HistorySection({
  id,
  traineeId,
  firstName,
  hasWorkouts,
  sessions,
  onRemindByNote,
}: {
  id: string;
  traineeId: string;
  firstName: string;
  hasWorkouts: boolean;
  sessions: ReturnType<typeof useAsyncData<SessionsPage>>;
  onRemindByNote: () => void;
}) {
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasLoadMoreFailed, setHasLoadMoreFailed] = useState(false);
  const loadedCount = sessions.data?.items.length ?? 0;
  const hasMore = loadedCount < (sessions.data?.total ?? 0);

  async function loadMore() {
    setIsLoadingMore(true);
    setHasLoadMoreFailed(false);
    try {
      const nextPage = await loadRecentSessions(traineeId, loadedCount);
      sessions.setData((currentPage) => ({
        items: [...(currentPage?.items ?? []), ...nextPage.items],
        total: nextPage.total,
      }));
    } catch {
      setHasLoadMoreFailed(true);
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <ProfileSection id={id} title="Histórico">
      <AsyncContent resource={sessions} errorTitle="Não deu para carregar o histórico" isInline>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState
              title="Nenhuma sessão ainda"
              action={
                hasWorkouts
                  ? { label: 'Lembrar por recado', onClick: onRemindByNote }
                  : { label: 'Montar treino', href: newWorkoutHref(traineeId) }
              }
              isInline
            >
              {hasWorkouts
                ? `${firstName} já recebeu treino. Quando começar, a sessão aparece aqui.`
                : `Envie um treino para ${firstName} começar.`}
            </EmptyState>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((session) => (
                <SessionRow key={session.id} session={session} />
              ))}
            </ul>
          )
        }
      </AsyncContent>
      {hasLoadMoreFailed && (
        <p role="alert" className="mt-2 text-sm font-semibold text-skip">
          Não deu para carregar mais sessões. Tente de novo.
        </p>
      )}
      {hasMore && (
        <button
          type="button"
          disabled={isLoadingMore}
          onClick={() => void loadMore()}
          className="mt-3 min-h-[44px] w-full rounded-xl bg-chip text-sm font-extrabold text-ink disabled:opacity-60"
        >
          {isLoadingMore ? 'Carregando' : 'Ver sessões anteriores'}
        </button>
      )}
    </ProfileSection>
  );
}

function SessionRow({ session }: { session: HistoryEntry }) {
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-extrabold">{session.workout.name}</p>
          <p className="text-[13px] font-semibold text-muted">
            {new Date(session.date).toLocaleDateString('pt-BR', {
              weekday: 'short',
              day: '2-digit',
              month: '2-digit',
            })}
            , {describeSessionResult(session).toLocaleLowerCase('pt-BR')}
          </p>
          {session.rescheduledFromDayKey && (
            <p className="text-[13px] font-semibold text-muted">
              Remarcado de {describeDay(session.rescheduledFromDayKey)}
            </p>
          )}
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
            session.completed ? 'bg-done-bg text-done-ink' : 'bg-skip-bg text-skip'
          }`}
        >
          {session.completed ? 'Concluído' : 'Em aberto'}
        </span>
      </div>
      {collectSessionNotes(session).map((note) => (
        <p
          key={`${note.exerciseName}-${note.text}`}
          className="mt-2 select-text rounded-xl bg-chip px-3 py-2 text-sm font-medium text-ink"
        >
          “{note.text}” <span className="font-semibold text-muted">em {note.exerciseName}</span>
        </p>
      ))}
    </li>
  );
}
