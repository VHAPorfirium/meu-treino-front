'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { formataDuracao, nomeExercicio } from '@/lib/exercicios/modo';
import type { HistoryEntry } from '@/lib/types';
import { workoutLogsApi } from '@/lib/api/endpoints';
import {
  collectCompletedDayKeys,
  countCurrentStreak,
  shortWeekdayLabel,
  toLocalDayKey,
} from '@/lib/trainee/workout-history';
import { describeDay } from '@/lib/trainee/schedule';
import { AppHeader } from '@/components/layout/app-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { SectionTitle } from '@/components/trainee/section-title';
import { StatTile } from '@/components/trainee/stat-tile';
import { Pill } from '@/components/trainee/workout-list-item';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

const WEEKDAY_INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const HISTORY_PAGE_SIZE = 100;

function isSameMonth(date: Date, referenceMonth: Date) {
  return date.getMonth() === referenceMonth.getMonth() && date.getFullYear() === referenceMonth.getFullYear();
}

function mergeUniqueEntries(existing: HistoryEntry[], incoming: HistoryEntry[]): HistoryEntry[] {
  const seen = new Set(existing.map((entry) => entry.id));
  const merged = [...existing];
  for (const entry of incoming) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      merged.push(entry);
    }
  }
  return merged;
}

/** Histórico do aluno: calendário do mês, números do mês e as sessões com paginação. */
export default function HistoricoPage() {
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[] | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [lastBatchSize, setLastBatchSize] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [hasLoadMoreFailed, setHasLoadMoreFailed] = useState(false);
  const [displayedMonth, setDisplayedMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);

  const loadFirstPage = useCallback(() => {
    setHasFailed(false);
    workoutLogsApi
      .myHistoryPage({ limit: HISTORY_PAGE_SIZE, offset: 0 })
      .then(({ items, total }) => {
        setHistoryEntries(items);
        setTotalCount(total);
        setLastBatchSize(items.length);
      })
      .catch(() => setHasFailed(true));
  }, []);

  useEffect(loadFirstPage, [loadFirstPage]);

  const loadedCount = historyEntries?.length ?? 0;
  const hasMore =
    historyEntries !== null &&
    (totalCount !== null ? loadedCount < totalCount : lastBatchSize === HISTORY_PAGE_SIZE);

  async function loadMore() {
    if (loadingMore || !historyEntries) return;
    setLoadingMore(true);
    setHasLoadMoreFailed(false);
    try {
      const { items, total } = await workoutLogsApi.myHistoryPage({
        limit: HISTORY_PAGE_SIZE,
        offset: historyEntries.length,
      });
      setHistoryEntries((prev) => mergeUniqueEntries(prev ?? [], items));
      if (total !== null) setTotalCount(total);
      setLastBatchSize(items.length);
    } catch {
      setHasLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const completedDayKeys = useMemo(() => collectCompletedDayKeys(historyEntries ?? []), [historyEntries]);
  const openDayKeys = useMemo(
    () =>
      new Set(
        (historyEntries ?? [])
          .filter((historyEntry) => !historyEntry.completed)
          .map((historyEntry) => toLocalDayKey(new Date(historyEntry.date))),
      ),
    [historyEntries],
  );
  const entriesOfMonth = (historyEntries ?? []).filter((historyEntry) =>
    isSameMonth(new Date(historyEntry.date), displayedMonth),
  );
  const completedEntriesOfMonth = entriesOfMonth.filter((historyEntry) => historyEntry.completed);
  const doneExercisesOfMonth = completedEntriesOfMonth.reduce(
    (sum, historyEntry) =>
      sum +
      historyEntry.exerciseLogs.filter(
        (exerciseLog) =>
          exerciseLog.status === 'DONE' || exerciseLog.status === 'REPLACED',
      ).length,
    0,
  );

  const monthTitle = displayedMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const isCurrentMonth = isSameMonth(new Date(), displayedMonth);

  function changeMonth(monthOffset: number) {
    setDisplayedMonth(
      (currentMonth) => new Date(currentMonth.getFullYear(), currentMonth.getMonth() + monthOffset, 1),
    );
  }

  return (
    <>
      <AppHeader title="Seu histórico" backFallbackHref="/treino/meus" />
      <div className="space-y-3.5 p-4 pb-28">
        {!historyEntries && hasFailed && (
          <ErrorState title="Não deu para carregar seu histórico" onRetry={loadFirstPage} />
        )}
        {!historyEntries && !hasFailed && <LoadingState rowCount={5} />}

        {historyEntries && (
          <>
        <div className="grid grid-cols-3 gap-2">
          <StatTile value={completedEntriesOfMonth.length} label="treinos no mês" />
          <StatTile value={countCurrentStreak(completedDayKeys)} label="dias seguidos" />
          <StatTile value={doneExercisesOfMonth} label="exercícios feitos" />
        </div>

        <div className="rounded-2xl border border-line bg-card p-3.5">
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Mês anterior"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-chip text-ink"
            >
              <NavIcon name="chevron-left" className="h-5 w-5" />
            </button>
            <p className="text-base font-extrabold text-ink first-letter:uppercase">{monthTitle}</p>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              disabled={isCurrentMonth}
              aria-label="Próximo mês"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-chip text-ink disabled:opacity-30"
            >
              <NavIcon name="chevron-right" className="h-5 w-5" />
            </button>
          </div>
          <MonthCalendar
            displayedMonth={displayedMonth}
            completedDayKeys={completedDayKeys}
            openDayKeys={openDayKeys}
          />
          <div className="mt-3 flex gap-4 text-[13px] font-semibold text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-done" /> Completo
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-done-bg" /> Em aberto
            </span>
          </div>
        </div>

        <section>
          <SectionTitle>Sessões</SectionTitle>
          {entriesOfMonth.length === 0 && (
            <EmptyState icon="history" title="Nenhum treino neste mês">
              {hasMore
                ? 'Pode haver treinos ainda não carregados. Use o botão abaixo para buscar.'
                : 'Os treinos que você finalizar aparecem aqui.'}
            </EmptyState>
          )}
          <div className="space-y-2">
            {entriesOfMonth.map((historyEntry) => (
              <HistoryEntryCard
                key={historyEntry.id}
                historyEntry={historyEntry}
                isExpanded={expandedEntryId === historyEntry.id}
                onToggle={() =>
                  setExpandedEntryId((currentId) => (currentId === historyEntry.id ? null : historyEntry.id))
                }
              />
            ))}
          </div>
          {hasLoadMoreFailed && (
            <p role="alert" className="mt-3 text-center text-sm font-semibold text-skip">
              Não deu para carregar sessões mais antigas. Tente de novo.
            </p>
          )}
          {hasMore && (
            <div className="mt-3 flex justify-center">
              <button
                type="button"
                onClick={() => void loadMore()}
                disabled={loadingMore}
                className="w-full rounded-2xl bg-chip px-4 py-3 text-xs font-extrabold text-ink transition active:scale-[.99] disabled:opacity-50"
              >
                {loadingMore
                  ? 'Carregando…'
                  : totalCount !== null
                    ? `Carregar sessões mais antigas (${loadedCount}/${totalCount})`
                    : 'Carregar sessões mais antigas'}
              </button>
            </div>
          )}
        </section>
          </>
        )}
      </div>
    </>
  );
}

function MonthCalendar({
  displayedMonth,
  completedDayKeys,
  openDayKeys,
}: {
  displayedMonth: Date;
  completedDayKeys: Set<string>;
  openDayKeys: Set<string>;
}) {
  const daysInMonth = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth() + 1, 0).getDate();
  const leadingEmptyDays = (displayedMonth.getDay() + 6) % 7; // semana começa na segunda
  const todayDayKey = toLocalDayKey(new Date());

  return (
    <div className="grid grid-cols-7 gap-1.5 text-center">
      {WEEKDAY_INITIALS.map((weekdayInitial, weekdayIndex) => (
        <span key={weekdayIndex} className="text-xs font-extrabold text-muted2">
          {weekdayInitial}
        </span>
      ))}
      {Array.from({ length: leadingEmptyDays }, (_, emptyIndex) => (
        <span key={`empty-${emptyIndex}`} />
      ))}
      {Array.from({ length: daysInMonth }, (_, dayIndex) => {
        const calendarDate = new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), dayIndex + 1);
        const calendarDayKey = toLocalDayKey(calendarDate);
        const dayClassName = completedDayKeys.has(calendarDayKey)
          ? 'bg-done text-on-done'
          : openDayKeys.has(calendarDayKey)
            ? 'bg-done-bg text-done'
            : calendarDayKey === todayDayKey
              ? 'border-2 border-brand text-brand-ink'
              : 'bg-chip text-muted2';
        return (
          <span
            key={calendarDayKey}
            className={`flex aspect-square items-center justify-center rounded-[10px] text-[12.5px] font-extrabold ${dayClassName}`}
          >
            {dayIndex + 1}
          </span>
        );
      })}
    </div>
  );
}

function HistoryEntryCard({
  historyEntry,
  isExpanded,
  onToggle,
}: {
  historyEntry: HistoryEntry;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const entryDate = new Date(historyEntry.date);
  const performedCount = historyEntry.exerciseLogs.filter(
    (exerciseLog) =>
      exerciseLog.status === 'DONE' || exerciseLog.status === 'REPLACED',
  ).length;
  const inProgressCount = historyEntry.exerciseLogs.filter(
    (exerciseLog) => exerciseLog.status === 'IN_PROGRESS',
  ).length;
  const skippedCount = historyEntry.exerciseLogs.filter(
    (exerciseLog) => exerciseLog.status === 'SKIPPED',
  ).length;
  const replacedCount = historyEntry.exerciseLogs.filter(
    (exerciseLog) => exerciseLog.status === 'REPLACED',
  ).length;
  const summaryParts = [
    `${performedCount}/${historyEntry.exerciseLogs.length} concluído${performedCount === 1 ? '' : 's'}`,
    inProgressCount ? `${inProgressCount} parcial${inProgressCount > 1 ? 'is' : ''}` : '',
    skippedCount ? `${skippedCount} pulado${skippedCount > 1 ? 's' : ''}` : '',
    replacedCount ? `${replacedCount} trocado${replacedCount > 1 ? 's' : ''}` : '',
  ].filter(Boolean);

  return (
    <div className="rounded-2xl border border-line bg-card">
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
        <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-chip leading-none">
          <span className="font-display text-[15px] font-extrabold text-ink">{entryDate.getDate()}</span>
          <span className="text-xs font-extrabold text-muted2">
            {shortWeekdayLabel(entryDate.getDay())}
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-extrabold text-ink">{historyEntry.workout.name}</span>
          <span className="block truncate text-xs font-bold text-muted2">
            {historyEntry.completed ? summaryParts.join(' · ') : 'Em aberto'}
          </span>
          {historyEntry.rescheduledFromDayKey && (
            <span className="block text-xs font-bold text-muted2">
              Remarcado de {describeDay(historyEntry.rescheduledFromDayKey)}
            </span>
          )}
        </span>
        <Pill tone={!historyEntry.completed ? 'neutral' : skippedCount || inProgressCount ? 'skip' : 'done'}>
          {performedCount}/{historyEntry.exerciseLogs.length}
        </Pill>
      </button>

      {isExpanded && (
        <div className="space-y-1.5 border-t border-line px-3 py-2.5">
          {historyEntry.exerciseLogs.map((exerciseLog) => (
            <div key={exerciseLog.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate text-ink2">
                {exerciseLog.status === 'REPLACED' && exerciseLog.actualExercise
                  ? `${nomeExercicio(exerciseLog.workoutExercise.exercise)}, trocado por ${nomeExercicio(exerciseLog.actualExercise)}`
                  : nomeExercicio(exerciseLog.workoutExercise.exercise)}
                {exerciseLog.totalSeconds ? (
                  <span className="font-bold text-muted2"> · {formataDuracao(exerciseLog.totalSeconds)}</span>
                ) : exerciseLog.loadUsed ? (
                  <span className="font-bold text-muted2"> · {exerciseLog.loadUsed}kg</span>
                ) : null}
              </span>
              <StatusBadge status={exerciseLog.status} />
            </div>
          ))}
          {historyEntry.exerciseLogs
            .filter((exerciseLog) => exerciseLog.note)
            .map((exerciseLog) => (
              <p key={`note-${exerciseLog.id}`} className="border-l-[3px] border-skip pl-3 text-xs text-muted">
                “{exerciseLog.note}” — <span>{nomeExercicio(exerciseLog.workoutExercise.exercise)}</span>
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
