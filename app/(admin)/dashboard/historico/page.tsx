'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { HistoryEntry, UserSummary } from '@/lib/types';
import { usersApi, workoutLogsApi } from '@/lib/api/endpoints';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { describeDay } from '@/lib/trainee/schedule';
import { buildHistoryCsv, downloadTextFile } from '@/lib/dashboard/history-csv';
import { formatWorkoutDisplayName } from '@/lib/trainee/weekly-goal';
import { PageHead } from '@/components/dashboard/page-head';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';
import { newWorkoutHref, traineeProfileHref } from '@/lib/navigation/dashboard-links';

type PeriodFilter = '7' | '30' | '90' | 'all';
type StatusFilter = 'all' | 'completed' | 'open';

const HISTORY_PAGE_SIZE = 100;

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: '7', label: 'Últimos 7 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 90 dias' },
  { value: 'all', label: 'Tudo' },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Status: todos' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'open', label: 'Em andamento' },
];

const SELECT_CLASS_NAME =
  'w-full max-w-full rounded-xl border border-line bg-card px-3 py-2 text-sm font-bold text-ink focus:border-brand focus:outline-none sm:w-auto';

function formatDateTime(isoDate: string) {
  const entryDate = new Date(isoDate);
  return `${entryDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${entryDate.toLocaleTimeString(
    'pt-BR',
    { hour: '2-digit', minute: '2-digit' },
  )}`;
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

/** Todas as sessões, com filtros por aluno, período e status, paginação e exportação em CSV. */
export default function AdminHistoricoPage() {
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[] | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [lastBatchSize, setLastBatchSize] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [registeredTrainees, setRegisteredTrainees] = useState<UserSummary[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [traineeFilter, setTraineeFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('30');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const loadFirstPage = useCallback(() => {
    setHasFailed(false);
    workoutLogsApi
      .historyPage({ limit: HISTORY_PAGE_SIZE, offset: 0 })
      .then(({ items, total }) => {
        setHistoryEntries(items);
        setTotalCount(total);
        setLastBatchSize(items.length);
      })
      .catch(() => setHasFailed(true));
    usersApi.list({ role: 'TRAINEE' }).then(setRegisteredTrainees).catch(() => {});
  }, []);

  useEffect(loadFirstPage, [loadFirstPage]);

  const loadedCount = historyEntries?.length ?? 0;
  const hasMore =
    historyEntries !== null &&
    (totalCount !== null ? loadedCount < totalCount : lastBatchSize === HISTORY_PAGE_SIZE);

  async function loadMore() {
    if (loadingMore || !historyEntries) return;
    setLoadingMore(true);
    setErrorMessage(null);
    try {
      const { items, total } = await workoutLogsApi.historyPage({
        limit: HISTORY_PAGE_SIZE,
        offset: historyEntries.length,
      });
      setHistoryEntries((prev) => mergeUniqueEntries(prev ?? [], items));
      if (total !== null) setTotalCount(total);
      setLastBatchSize(items.length);
    } catch {
      setErrorMessage('Não deu para carregar mais sessões.');
    } finally {
      setLoadingMore(false);
    }
  }

  const trainees = useMemo(() => {
    const traineeById = new Map<string, string>();
    for (const trainee of registeredTrainees) traineeById.set(trainee.id, trainee.name);
    for (const historyEntry of historyEntries ?? []) traineeById.set(historyEntry.user.id, historyEntry.user.name);
    return Array.from(traineeById.entries()).sort((first, second) => first[1].localeCompare(second[1]));
  }, [historyEntries, registeredTrainees]);

  const filteredEntries = (historyEntries ?? []).filter((historyEntry) => {
    if (traineeFilter !== 'all' && historyEntry.user.id !== traineeFilter) return false;
    if (statusFilter === 'completed' && !historyEntry.completed) return false;
    if (statusFilter === 'open' && historyEntry.completed) return false;
    if (periodFilter !== 'all') {
      const periodStart = Date.now() - Number(periodFilter) * 24 * 60 * 60 * 1000;
      if (new Date(historyEntry.date).getTime() < periodStart) return false;
    }
    return true;
  });

  function exportCsv() {
    const todayLabel = new Date().toISOString().slice(0, 10);
    downloadTextFile(buildHistoryCsv(filteredEntries), `sessoes-${todayLabel}.csv`, 'text/csv;charset=utf-8');
  }

  function clearFilters() {
    setTraineeFilter('all');
    setPeriodFilter('all');
    setStatusFilter('all');
  }

  const emptyState =
    historyEntries?.length === 0 ? (
      <EmptyState
        icon="history"
        title="Nenhuma sessão ainda"
        action={
          registeredTrainees.length > 0
            ? { label: 'Enviar um treino', href: newWorkoutHref() }
            : { label: 'Cadastrar ou convidar aluno', href: '/dashboard/alunos' }
        }
      >
        Os treinos que seus alunos começarem aparecem aqui.
      </EmptyState>
    ) : (
      <EmptyState
        icon="search"
        title="Nenhuma sessão com esses filtros"
        action={{ label: 'Limpar filtros', onClick: clearFilters }}
      >
        {hasMore
          ? 'Pode haver sessões mais antigas ainda não carregadas. Use "Carregar mais" abaixo.'
          : 'Mude o aluno, o período ou o status.'}
      </EmptyState>
    );

  return (
    <>
      <PageHead
        eyebrow="Acompanhamento"
        title="Todas as sessões"
        actions={
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredEntries.length === 0}
            title={
              hasMore
                ? `Exporta as ${filteredEntries.length} sessões filtradas já carregadas na tela`
                : 'Exportar sessões filtradas em CSV'
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-chip px-4 min-h-[40px] text-sm font-extrabold text-ink disabled:opacity-50"
          >
            <NavIcon name="download" />
            {hasMore ? `Exportar ${filteredEntries.length} carregadas` : 'Exportar CSV'}
          </button>
        }
      />
      <div className="mx-auto max-w-6xl space-y-3.5 p-4 sm:p-6 md:p-8">
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <select
            aria-label="Filtrar por aluno"
            value={traineeFilter}
            onChange={(event) => setTraineeFilter(event.target.value)}
            className={SELECT_CLASS_NAME}
          >
            <option value="all">Aluno: todos</option>
            {trainees.map(([traineeId, traineeName]) => (
              <option key={traineeId} value={traineeId}>
                {traineeName}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por período"
            value={periodFilter}
            onChange={(event) => setPeriodFilter(event.target.value as PeriodFilter)}
            className={SELECT_CLASS_NAME}
          >
            {PERIOD_OPTIONS.map((periodOption) => (
              <option key={periodOption.value} value={periodOption.value}>
                {periodOption.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            className={SELECT_CLASS_NAME}
          >
            {STATUS_OPTIONS.map((statusOption) => (
              <option key={statusOption.value} value={statusOption.value}>
                {statusOption.label}
              </option>
            ))}
          </select>
          {historyEntries && (
            <span className="self-center text-xs font-bold text-muted2">
              {filteredEntries.length} sess{filteredEntries.length === 1 ? 'ão' : 'ões'}
              {totalCount !== null && totalCount > loadedCount
                ? ` · ${loadedCount} de ${totalCount} carregadas`
                : ''}
            </span>
          )}
        </div>

        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}
        {!historyEntries && hasFailed && (
          <ErrorState title="Não deu para carregar o histórico" onRetry={loadFirstPage} />
        )}
        {!historyEntries && !hasFailed && <LoadingState rowCount={5} />}

        {historyEntries && filteredEntries.length === 0 && emptyState}
        {historyEntries && (
          <>
            {/* Visão em cards no celular: todas as informações visíveis sem cortar colunas */}
            <div className="space-y-2.5 md:hidden">
              {filteredEntries.map((historyEntry) => {
                  const doneCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'DONE').length;
                  const skippedCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'SKIPPED').length;
                  const replacedCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'REPLACED').length;
                  const workoutProgram = historyEntry.workout.program;
                  return (
                    <article
                      key={historyEntry.id}
                      className="space-y-2.5 rounded-2xl border border-line bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <Link
                            href={traineeProfileHref(historyEntry.user.id)}
                            className="block break-words text-sm font-extrabold text-ink"
                          >
                            {historyEntry.user.name}
                          </Link>
                          <p className="mt-0.5 text-xs font-bold text-muted2">
                            {formatDateTime(historyEntry.date)}
                          </p>
                          <RescheduledFrom historyEntry={historyEntry} />
                        </div>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${
                            historyEntry.completed ? 'bg-done-bg text-done-ink' : 'bg-skip-bg text-skip'
                          }`}
                        >
                          {historyEntry.completed ? 'Concluído' : 'Em andamento'}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <p className="break-words text-sm font-bold text-ink2">
                          {formatWorkoutDisplayName(historyEntry.workout.name)}
                        </p>
                        <div>
                          {workoutProgram ? (
                            <span
                              className={`inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${PROGRAM_TYPE_RULES[workoutProgram.type].badgeClassName}`}
                            >
                              <span className="truncate">
                                <ProgramTypeIcon programType={workoutProgram.type} />
                                {workoutProgram.name}
                              </span>
                            </span>
                          ) : (
                            <span className="inline-block rounded-full bg-chip px-2.5 py-0.5 text-xs font-bold text-muted2">
                              Avulso
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-paper px-2.5 py-2 text-center">
                        <div>
                          <p className="text-xs font-bold text-muted2">Feitos</p>
                          <p className="text-sm font-extrabold text-done">{doneCount}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-muted2">Pulados</p>
                          <p className="text-sm font-extrabold text-skip">{skippedCount}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-muted2">Trocados</p>
                          <p className="text-sm font-extrabold text-replace">{replacedCount}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
            </div>

            {/* Tabela completa em telas médias e desktop */}
            <div
              className={`hidden overflow-x-auto rounded-2xl border border-line bg-card ${
                filteredEntries.length > 0 ? 'md:block' : ''
              }`}
            >
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="bg-tableHead text-left text-xs font-extrabold text-muted2">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Aluno</th>
                    <th className="px-4 py-3">Treino</th>
                    <th className="px-4 py-3">Programa</th>
                    <th className="px-3 py-3 text-center">Feitos</th>
                    <th className="px-3 py-3 text-center">Pulados</th>
                    <th className="px-3 py-3 text-center">Trocados</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((historyEntry) => {
                    const doneCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'DONE').length;
                    const skippedCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'SKIPPED').length;
                    const replacedCount = historyEntry.exerciseLogs.filter((exerciseLog) => exerciseLog.status === 'REPLACED').length;
                    const workoutProgram = historyEntry.workout.program;
                    return (
                      <tr key={historyEntry.id} className="border-t border-line font-bold">
                        <td className="whitespace-nowrap px-4 py-3">
                          {formatDateTime(historyEntry.date)}
                          <RescheduledFrom historyEntry={historyEntry} />
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={traineeProfileHref(historyEntry.user.id)}
                            className="hover:underline"
                          >
                            {historyEntry.user.name}
                          </Link>
                        </td>
                        <td className="px-4 py-3">{formatWorkoutDisplayName(historyEntry.workout.name)}</td>
                        <td className="px-4 py-3">
                          {workoutProgram ? (
                            <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${PROGRAM_TYPE_RULES[workoutProgram.type].badgeClassName}`}>
                              <ProgramTypeIcon programType={workoutProgram.type} />
                                {workoutProgram.name}
                            </span>
                          ) : (
                            <span className="text-xs text-muted2">Avulso</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center font-extrabold text-done">{doneCount}</td>
                        <td className="px-3 py-3 text-center font-extrabold text-skip">{skippedCount}</td>
                        <td className="px-3 py-3 text-center font-extrabold text-replace">{replacedCount}</td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${
                              historyEntry.completed ? 'bg-done-bg text-done-ink' : 'bg-skip-bg text-skip'
                            }`}
                          >
                            {historyEntry.completed ? 'Concluído' : 'Em andamento'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {hasMore && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="rounded-xl bg-chip px-5 min-h-[40px] text-sm font-extrabold text-ink transition active:scale-95 disabled:opacity-50"
                >
                  {loadingMore
                    ? 'Carregando…'
                    : totalCount !== null
                      ? `Carregar mais (${loadedCount}/${totalCount})`
                      : 'Carregar mais sessões'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** A data ao lado é a real; aqui, de que dia da rotina o aluno trouxe o treino. */
function RescheduledFrom({ historyEntry }: { historyEntry: HistoryEntry }) {
  if (!historyEntry.rescheduledFromDayKey) return null;
  return (
    <p className="text-xs font-bold text-muted2">
      Remarcado de {describeDay(historyEntry.rescheduledFromDayKey)}
    </p>
  );
}
