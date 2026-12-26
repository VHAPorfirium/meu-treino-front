'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usersApi, workoutLogsApi } from '@/lib/api/endpoints';
import { PageHead } from '@/components/dashboard/page-head';
import { FiltroAluno, useNomeAluno } from '@/components/dashboard/filtro-aluno';
import { BarChart, LineChart } from '@/components/dashboard/charts';
import {
  findCurrentWeekSessionsCount,
  formatWeeklyGoal,
} from '@/lib/trainee/weekly-goal';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useQueryState } from '@/lib/navigation/use-query-state';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/screen-states';
import { AppLoading } from '@/components/layout/app-loading';
import { traineeProfileHref } from '@/lib/navigation/dashboard-links';

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
}

const listTrainees = () => usersApi.list({ role: 'TRAINEE' });

export default function EvolucaoPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <EvolucaoContent />
    </Suspense>
  );
}

function EvolucaoContent() {
  const [exercise, setExercise] = useState('');

  // '' = todos os alunos somados
  const { getQuery, setQuery } = useQueryState();
  const alunoId = getQuery('aluno');
  const nomeAluno = useNomeAluno(alunoId);

  const loadProgress = useCallback(
    () => workoutLogsApi.progress(alunoId || undefined),
    [alunoId],
  );
  const progress = useAsyncData(loadProgress);
  const { data } = progress;
  const { data: trainees } = useAsyncData(listTrainees);

  // o catálogo de exercícios muda por aluno — reancora a seleção do gráfico
  useEffect(() => {
    setExercise(data?.loadProgression?.[0]?.exercise ?? '');
  }, [data]);

  const freqBars = useMemo(
    () =>
      (data?.frequency.byWeek ?? []).map((w) => ({
        label: shortDate(w.week),
        value: w.count,
      })),
    [data],
  );

  const loadSeries = useMemo(() => {
    const s = data?.loadProgression.find((l) => l.exercise === exercise);
    return (s?.points ?? []).map((p) => ({
      label: shortDate(p.date),
      value: p.loadUsed,
    }));
  }, [data, exercise]);

  // variação entre a primeira e a última carga do exercício escolhido
  const firstLoad = loadSeries[0]?.value;
  const lastLoad = loadSeries[loadSeries.length - 1]?.value;
  const loadDifference =
    firstLoad != null && lastLoad != null && loadSeries.length > 1 ? lastLoad - firstLoad : null;
  const loadDifferencePercentage =
    loadDifference !== null && firstLoad != null && firstLoad > 0
      ? Math.round((loadDifference / firstLoad) * 100)
      : null;
  const weeklyTarget = Math.max(1, Math.round((data?.sessions.target ?? 16) / 4));
  const currentWeekSessions = findCurrentWeekSessionsCount(data?.frequency.byWeek);

  return (
    <>
      <PageHead
        eyebrow="Acompanhamento"
        actions={
          nomeAluno && (
            <Link
              href={traineeProfileHref(alunoId)}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
            >
              Abrir ficha completa
            </Link>
          )
        }
        title={nomeAluno ? `Evolução de ${nomeAluno.split(' ')[0]}` : 'Evolução'}
      />
      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 md:p-8">
        <FiltroAluno value={alunoId} onChange={(nextAlunoId) => setQuery({ aluno: nextAlunoId || null })} />

        {trainees?.length === 0 && (
          <EmptyState
            icon="students"
            title="Você ainda não tem alunos"
            action={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
          >
            Quando tiver, a frequência e a carga deles aparecem aqui.
          </EmptyState>
        )}

        {!data && progress.hasFailed && (
          <ErrorState title="Não deu para carregar a evolução" onRetry={() => void progress.reload()} />
        )}
        {!data && !progress.hasFailed && <LoadingState rowCount={4} />}

        {data && trainees?.length !== 0 && (
          <>
            <div className="grid min-w-0 gap-5 lg:grid-cols-2">
              <Panel
                title="Frequência por semana"
                action={
                  <span className="text-xs font-bold text-muted2">
                    Meta semanal: {formatWeeklyGoal(currentWeekSessions, weeklyTarget)}
                  </span>
                }
              >
                <BarChart data={freqBars} />
              </Panel>

              <Panel
                title="Progressão de carga"
                action={
                  data.loadProgression.length > 0 && (
                    <select
                      value={exercise}
                      onChange={(e) => setExercise(e.target.value)}
                      className="max-w-full truncate rounded-full bg-chip px-3 min-h-[40px] text-[13px] font-bold text-muted sm:max-w-[55%]"
                    >
                      {data.loadProgression.map((l) => (
                        <option key={l.exercise} value={l.exercise}>
                          {l.exercise}
                        </option>
                      ))}
                    </select>
                  )
                }
              >
                <LineChart points={loadSeries} />
                {loadDifference === 0 && (
                  <p className="mt-3 text-sm font-bold text-muted">Mesma carga no período</p>
                )}
                {loadDifference !== null && loadDifference !== 0 && (
                  <p className={`mt-3 text-sm font-extrabold ${loadDifference >= 0 ? 'text-done' : 'text-skip'}`}>
                    {loadDifference >= 0 ? '+' : ''}
                    {loadDifference.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg
                    {loadDifferencePercentage !== null ? ` (${loadDifferencePercentage >= 0 ? '+' : ''}${loadDifferencePercentage}%)` : ''}{' '}
                    no período
                  </p>
                )}
              </Panel>
            </div>

            <div className="grid min-w-0 gap-5 lg:grid-cols-2">
              <Panel title="Mais trocados">
                {data.mostReplaced.length === 0 ? (
                  <EmptyState
                    title="Nenhuma troca"
                    action={{ label: 'Ver treinos', href: '/dashboard/treinos' }}
                    isInline
                  >
                    Exercícios que os alunos substituem aparecem aqui.
                  </EmptyState>
                ) : (
                  <div className="space-y-2.5">
                    {data.mostReplaced.map((r, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {r.from} <span className="text-muted">por</span> {r.to}
                        </span>
                        <span className="shrink-0 font-extrabold text-replace">
                          {r.count}×
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel title="Mais pulados">
                {data.mostSkipped.length === 0 ? (
                  <EmptyState
                    title="Nenhum exercício pulado"
                    action={{ label: 'Ver treinos', href: '/dashboard/treinos' }}
                    isInline
                  >
                    Exercícios que os alunos pulam aparecem aqui.
                  </EmptyState>
                ) : (
                  <div className="space-y-2.5">
                    {data.mostSkipped.map((s) => (
                      <div
                        key={s.exercise}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {s.exercise}
                        </span>
                        <span className="shrink-0 font-extrabold text-skip">{s.count}×</span>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}
