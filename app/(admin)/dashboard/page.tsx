'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  AttentionItem,
  ProgressSummary,
  TrainingProgram,
  UserSummary,
} from '@/lib/types';
import { programsApi, usersApi, workoutLogsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/auth-context';
import { greetingForHour } from '@/lib/trainee/workout-history';
import {
  findCurrentWeekSessionsCount,
  formatWeeklyGoal,
} from '@/lib/trainee/weekly-goal';
import { computePortfolioDashboardMetrics } from '@/lib/dashboard/portfolio-metrics';
import { AttentionPanel } from '@/components/dashboard/attention-panel';
import { ProgramsInProgressPanel } from '@/components/dashboard/programs-in-progress-panel';
import { PageHead } from '@/components/dashboard/page-head';
import { FiltroAluno, useNomeAluno } from '@/components/dashboard/filtro-aluno';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import { BarChart } from '@/components/dashboard/charts';
import { NavIcon } from '@/components/ui/nav-icons';

function shortWeekLabel(isoDate: string) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

export default function DashboardHome() {
  const [data, setData] = useState<ProgressSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exercise, setExercise] = useState('');

  // '' = visão da carteira de alunos; id preenchido = acompanhamento individual de um aluno
  const [alunoId, setAlunoId] = useState('');
  const nomeAluno = useNomeAluno(alunoId);
  const { user, linkedProfiles, switchProfile } = useAuth();
  const [attentionItems, setAttentionItems] = useState<AttentionItem[] | null>(null);
  const [attentionError, setAttentionError] = useState<string | null>(null);
  const [programs, setPrograms] = useState<TrainingProgram[] | null>(null);
  const [trainees, setTrainees] = useState<UserSummary[] | null>(null);
  const [switchingToTrainee, setSwitchingToTrainee] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const personalTraineeProfile = linkedProfiles.find((p) => p.role === 'TRAINEE') ?? null;
  const hasTrainees = trainees === null ? true : trainees.length > 0;
  const isIndividualView = Boolean(alunoId);

  useEffect(() => {
    workoutLogsApi
      .attention()
      .then((items) => {
        setAttentionError(null);
        setAttentionItems(items);
      })
      .catch(() => {
        setAttentionError('Não foi possível carregar os alertas de atenção.');
      });
    programsApi.list().then(setPrograms).catch(() => setPrograms([]));
    usersApi
      .list({ role: 'TRAINEE' })
      .then(setTrainees)
      .catch(() => setTrainees([]));
  }, []);

  // com um aluno filtrado, os blocos mostram apenas o aluno selecionado
  const visibleAttentionItems = alunoId
    ? (attentionItems ?? []).filter((attentionItem) => attentionItem.userId === alunoId)
    : attentionItems;
  const visiblePrograms = alunoId
    ? (programs ?? []).map((program) => ({
        ...program,
        assignments: program.assignments.filter((assignment) => assignment.userId === alunoId),
      }))
    : programs;

  useEffect(() => {
    let cancelado = false;
    setData(null);
    setError(null);
    workoutLogsApi
      .progress(alunoId || undefined)
      .then((d) => {
        if (cancelado) return;
        setData(d);
        // o catálogo de exercícios muda por aluno — reancora a seleção do gráfico
        setExercise(d.loadProgression?.[0]?.exercise ?? '');
      })
      .catch(() => !cancelado && setError('Não foi possível carregar o resumo.'));
    return () => {
      cancelado = true;
    };
  }, [alunoId]);

  const portfolio = useMemo(
    () =>
      computePortfolioDashboardMetrics({
        trainees: trainees ?? [],
        attentionItems: attentionItems ?? [],
        progress: data,
      }),
    [trainees, attentionItems, data],
  );

  // valores seguros para a visão individual do aluno (e blocos de observação/ranking)
  const sessions = data?.sessions ?? { last30days: 0, delta: 0, target: 16 };
  const adherence = data?.adherence ?? {
    pct: 0,
    deltaPp: 0,
    completedExercises: 0,
    totalExercises: 0,
  };
  const streak = data?.streak ?? { current: 0, best: 0 };
  const cargaTotal = data?.cargaTotal ?? { current: 0, deltaPct: 0 };
  const cardio = data?.cardio ?? { minutes: 0, deltaPct: 0 };
  const heatmap = data?.heatmap ?? [];
  const ranking = data?.ranking ?? [];
  const recentNotes = data?.recentNotes ?? [];
  const loadProgression = data?.loadProgression ?? [];

  const weeklyTarget = Math.max(1, Math.round(sessions.target / 4));
  const currentWeekSessions = findCurrentWeekSessionsCount(data?.frequency?.byWeek);

  const weeklyBars = useMemo(
    () =>
      (data?.frequency?.byWeek ?? []).map((w) => ({
        label: shortWeekLabel(w.week),
        value: w.count,
      })),
    [data],
  );

  const loadPoints = useMemo(() => {
    const s = loadProgression.find((l) => l.exercise === exercise);
    return (s?.points ?? []).map((p, i) => ({ label: `S${i + 1}`, kg: p.loadUsed }));
  }, [loadProgression, exercise]);

  async function handleOpenPersonalWorkout() {
    if (switchingToTrainee) return;
    setSwitchingToTrainee(true);
    setSwitchError(null);
    try {
      await switchProfile('TRAINEE');
    } catch (err) {
      setSwitchError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível abrir o seu modo aluno agora.',
      );
    } finally {
      setSwitchingToTrainee(false);
    }
  }

  const atRiskHint =
    portfolio.atRiskTrainees === 0
      ? 'nenhum alerta aberto'
      : [
          portfolio.missingTraineesCount > 0
            ? `${portfolio.missingTraineesCount} sem treinar`
            : '',
          portfolio.skippingTraineesCount > 0
            ? `${portfolio.skippingTraineesCount} pulando exercício`
            : '',
        ]
          .filter(Boolean)
          .join(' · ');

  const weeklyWorkoutsHint = (() => {
    if (portfolio.workoutsThisWeek === 0) {
      return 'nenhum concluído nesta semana';
    }
    const parts: string[] = [];
    if (portfolio.traineesTrainedThisWeek !== null) {
      parts.push(
        `${portfolio.traineesTrainedThisWeek} ${
          portfolio.traineesTrainedThisWeek === 1 ? 'aluno treinou' : 'alunos treinaram'
        }`,
      );
    }
    if (portfolio.workoutsToday !== null && portfolio.workoutsToday > 0) {
      parts.push(`${portfolio.workoutsToday} hoje`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'concluídos nesta semana';
  })();

  return (
    <>
      <PageHead
        eyebrow={
          isIndividualView
            ? 'Acompanhamento individual do aluno'
            : new Date().toLocaleDateString('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
              })
        }
        title={
          nomeAluno
            ? `Acompanhando ${nomeAluno.split(' ')[0]}`
            : `${greetingForHour(new Date().getHours())}, ${user?.name.split(' ')[0] ?? ''}`
        }
        actions={
          <>
            <Link
              href="/dashboard/alunos"
              className="rounded-xl bg-chip px-4 py-2.5 text-sm font-extrabold text-ink"
            >
              Enviar recado
            </Link>
            <Link
              href="/dashboard/treinos"
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand"
            >
              + Novo treino
            </Link>
          </>
        }
      />

      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 md:p-8">
        {/* filtro por aluno — '' mostra a visão de gestão da carteira */}
        <FiltroAluno value={alunoId} onChange={setAlunoId} />

        {isIndividualView && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-xs font-bold text-muted">
            <span>
              Exibindo indicadores individuais de{' '}
              <strong className="text-ink">{nomeAluno ?? 'aluno selecionado'}</strong>.
            </span>
            <button
              type="button"
              onClick={() => setAlunoId('')}
              className="font-extrabold text-brand-ink hover:underline"
            >
              ← Voltar para visão da carteira
            </button>
          </div>
        )}

        {error && <p className="text-brand-ink">{error}</p>}
        {!data && !error && <p className="text-muted2">Carregando…</p>}

        {/* ── VISÃO DA CARTEIRA DE ALUNOS (PADRÃO DO PERSONAL) ── */}
        {data && !isIndividualView && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label="Alunos ativos"
                value={trainees === null ? '–' : portfolio.activeTrainees}
                hint={
                  trainees === null
                    ? 'carregando carteira'
                    : portfolio.totalLinkedTrainees === portfolio.activeTrainees
                      ? 'vinculados à sua carteira'
                      : `de ${portfolio.totalLinkedTrainees} vinculados`
                }
              />
              <StatCard
                label="Em risco"
                value={attentionItems === null ? '–' : portfolio.atRiskTrainees}
                valueTone={
                  attentionItems !== null
                    ? portfolio.atRiskTrainees > 0
                      ? 'brand'
                      : 'done'
                    : undefined
                }
                hint={attentionItems === null ? 'analisando alertas' : atRiskHint}
              />
              <StatCard
                label="Treinos na semana"
                value={portfolio.workoutsThisWeek}
                hint={weeklyWorkoutsHint}
              />
              <StatCard
                label="Quem sumiu"
                value={attentionItems === null ? '–' : portfolio.missingTraineesCount}
                valueTone={
                  attentionItems !== null
                    ? portfolio.missingTraineesCount > 0
                      ? 'skip'
                      : 'done'
                    : undefined
                }
                hint={
                  attentionItems === null
                    ? 'verificando frequência'
                    : portfolio.missingTraineesCount > 0
                      ? '4+ dias sem treinar ou sem início'
                      : 'todos treinaram nos últimos 4 dias'
                }
              />
            </div>

            <div className="grid min-w-0 gap-5 lg:grid-cols-[1.15fr_1fr]">
              <div className="min-w-0 space-y-5">
                {/* Bloco prioritário: quem sumiu */}
                <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted2">
                        Ação prioritária
                      </p>
                      <h2 className="text-base font-extrabold text-ink">
                        Quem sumiu
                      </h2>
                    </div>
                    <Link
                      href="/dashboard/alunos"
                      className="text-xs font-extrabold text-brand-ink hover:underline"
                    >
                      Abrir carteira →
                    </Link>
                  </div>

                  {attentionError && (
                    <p className="text-sm font-semibold text-brand-ink">{attentionError}</p>
                  )}
                  {!attentionError && attentionItems === null && (
                    <p className="text-sm text-muted2">Carregando…</p>
                  )}
                  {!attentionError && attentionItems !== null && portfolio.missingTrainees.length === 0 && (
                    <p className="text-sm text-muted2">
                      {hasTrainees
                        ? 'Nenhum aluno sumido: todos os seus alunos ativos concluíram treino nos últimos 4 dias.'
                        : 'Nenhum aluno vinculado ainda. Cadastre ou convide alunos na aba Alunos.'}
                    </p>
                  )}

                  {portfolio.missingTrainees.length > 0 && (
                    <div className="divide-y divide-line">
                      {portfolio.missingTrainees.map((item) => (
                        <div
                          key={`${item.userId}-inactive`}
                          className="flex items-center gap-3 py-2.5"
                        >
                          <TraineeAvatar name={item.userName} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-ink">
                              {item.userName}
                            </p>
                            <p className="truncate text-xs font-bold text-skip">
                              {item.description}
                            </p>
                          </div>
                          <Link
                            href={`/dashboard/alunos?aluno=${item.userId}`}
                            className="shrink-0 rounded-full bg-brand/10 px-3 py-1 text-xs font-extrabold text-brand-ink transition hover:bg-brand/15"
                          >
                            Enviar recado
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Alertas de exercícios pulados com frequência */}
                {portfolio.skippingAlerts.length > 0 && (
                  <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted2">
                          Ajuste de ficha
                        </p>
                        <h2 className="text-base font-extrabold text-ink">
                          Alunos pulando o mesmo exercício
                        </h2>
                      </div>
                    </div>
                    <div className="divide-y divide-line">
                      {portfolio.skippingAlerts.map((item) => (
                        <div
                          key={`${item.userId}-skipping`}
                          className="flex items-center gap-3 py-2.5"
                        >
                          <TraineeAvatar name={item.userName} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-ink">
                              {item.userName}
                            </p>
                            <p className="truncate text-xs font-bold text-muted2">
                              {item.description}
                            </p>
                          </div>
                          <Link
                            href={`/dashboard/alunos?aluno=${item.userId}`}
                            className="shrink-0 rounded-full bg-chip px-3 py-1 text-xs font-extrabold text-muted hover:text-ink"
                          >
                            Revisar
                          </Link>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Observações recentes dos alunos */}
                <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <h2 className="mb-4 text-base font-extrabold">
                    Observações recentes dos alunos
                  </h2>
                  {recentNotes.length === 0 ? (
                    <p className="text-sm text-muted2">Nenhuma observação registrada ainda.</p>
                  ) : (
                    <div className="space-y-3">
                      {recentNotes.map((n, i) => (
                        <div key={i} className="border-l-[3px] border-skip pl-3">
                          <p className="text-sm font-semibold leading-snug text-ink2">
                            “{n.text}”
                          </p>
                          <p className="mt-1 text-xs text-muted2">
                            {n.exercise} ·{' '}
                            {new Date(n.date).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <div className="min-w-0 space-y-5">
                {/* Ritmo semanal da carteira */}
                <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted2">
                        Engajamento da carteira
                      </p>
                      <h2 className="text-base font-extrabold text-ink">
                        Treinos concluídos por semana
                      </h2>
                    </div>
                    <span className="text-xs font-bold text-muted2">
                      {sessions.last30days} nos últimos 30 dias · {adherence.pct}% aderência
                    </span>
                  </div>
                  <BarChart data={weeklyBars} />
                </section>

                <ProgramsInProgressPanel programs={visiblePrograms} />

                <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <h2 className="mb-4 text-base font-extrabold">
                    Exercícios mais pulados e trocados
                  </h2>
                  {ranking.length === 0 ? (
                    <p className="text-sm text-muted2">Nada registrado ainda.</p>
                  ) : (
                    <div className="space-y-3.5">
                      {(() => {
                        const max = Math.max(...ranking.map((item) => item.count), 1);
                        return ranking.map((r, i) => {
                          const fg = r.type === 'skip' ? 'text-skip' : 'text-replace';
                          const bar = r.type === 'skip' ? 'bg-skip' : 'bg-replace';
                          return (
                            <div key={i} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="truncate font-semibold">{r.name}</span>
                                <span className={`shrink-0 text-xs font-extrabold ${fg}`}>
                                  {r.count}× {r.type === 'skip' ? 'pulado' : 'trocado'}
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-chip">
                                <div
                                  className={`h-full rounded-full ${bar}`}
                                  style={{ width: `${(r.count / max) * 100}%` }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* Área claramente separada para o treino próprio do personal (quando possui perfil Aluno vinculado) */}
            {personalTraineeProfile && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted2">
                    Seu treino pessoal
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    Suas próprias métricas de treino ficam separadas na área de aluno (@
                    {personalTraineeProfile.username}).
                  </p>
                  {switchError && (
                    <p className="mt-1 text-xs font-semibold text-brand-ink">{switchError}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={switchingToTrainee}
                  onClick={() => void handleOpenPersonalWorkout()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-inverse px-4 py-2 text-xs font-extrabold text-on-inverse transition active:scale-95 disabled:opacity-50"
                >
                  <NavIcon name="switch" className="h-3.5 w-3.5" />
                  <span>
                    {switchingToTrainee ? 'Abrindo…' : 'Abrir meu treino (Modo Aluno)'}
                  </span>
                </button>
              </section>
            )}
          </>
        )}

        {/* ── VISÃO INDIVIDUAL DE UM ALUNO SELECIONADO ── */}
        {data && isIndividualView && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
              <StatCard
                label="Frequência 30d"
                value={sessions.last30days}
                delta={sessions.delta}
                hint={`de ${sessions.target} no mês`}
              />
              <StatCard
                label="Aderência"
                value={`${adherence.pct}%`}
                delta={adherence.deltaPp}
                deltaSuffix="pp"
                hint="exercícios concluídos"
              />
              <StatCard
                label="Sequência"
                value={`${streak.current}`}
                unit="dias"
                hint={`melhor: ${streak.best} dias`}
              />
              <StatCard
                label="Carga total"
                value={`${cargaTotal.deltaPct >= 0 ? '+' : ''}${cargaTotal.deltaPct}%`}
                hint={`volume · ${cargaTotal.current} kg (30d)`}
              />
              {/* E10 — cardio não tem carga, então some do volume. Métrica própria. */}
              <StatCard
                label="Cardio 30d"
                value={cardio.minutes}
                unit="min"
                delta={cardio.deltaPct}
                deltaSuffix="%"
                hint="exercícios por tempo"
              />
            </div>

            <div className="grid min-w-0 gap-5 lg:grid-cols-[1fr_360px]">
              <div className="min-w-0 space-y-5">
                <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold">
                      Frequência · últimos 30 dias
                    </h2>
                    <span className="text-xs font-bold text-muted2">
                      {data.frequency?.last30days ?? 0} sessões · Meta semanal:{' '}
                      {formatWeeklyGoal(currentWeekSessions, weeklyTarget)}
                    </span>
                  </div>
                  <Heatmap cells={heatmap} />
                  <Legend />
                </div>

                <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold">
                        Progressão de carga
                      </h2>
                      <p className="text-xs text-muted2">kg por sessão</p>
                    </div>
                    <div className="no-scrollbar flex max-w-full gap-2 overflow-x-auto">
                      {loadProgression.slice(0, 4).map((l) => (
                        <button
                          key={l.exercise}
                          onClick={() => setExercise(l.exercise)}
                          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                            exercise === l.exercise
                              ? 'bg-brand text-white shadow-sm'
                              : 'bg-chip text-muted hover:text-ink'
                          }`}
                        >
                          {l.exercise}
                        </button>
                      ))}
                    </div>
                  </div>
                  <LoadBars points={loadPoints} />
                </div>
              </div>

              <div className="min-w-0 space-y-5">
                <AttentionPanel
                  attentionItems={visibleAttentionItems}
                  hasTrainees={hasTrainees}
                  errorMessage={attentionError}
                />
                <ProgramsInProgressPanel programs={visiblePrograms} />

                <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <h2 className="mb-4 text-base font-extrabold">
                    Mais pulados e trocados
                  </h2>
                  {ranking.length === 0 ? (
                    <p className="text-sm text-muted2">Nada registrado ainda.</p>
                  ) : (
                    <div className="space-y-3.5">
                      {(() => {
                        const max = Math.max(...ranking.map((item) => item.count), 1);
                        return ranking.map((r, i) => {
                          const fg = r.type === 'skip' ? 'text-skip' : 'text-replace';
                          const bar = r.type === 'skip' ? 'bg-skip' : 'bg-replace';
                          return (
                            <div key={i} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-sm">
                                <span className="truncate font-semibold">{r.name}</span>
                                <span className={`shrink-0 text-xs font-extrabold ${fg}`}>
                                  {r.count}× {r.type === 'skip' ? 'pulado' : 'trocado'}
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-chip">
                                <div
                                  className={`h-full rounded-full ${bar}`}
                                  style={{ width: `${(r.count / max) * 100}%` }}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <h2 className="mb-4 text-base font-extrabold">
                    Observações recentes
                  </h2>
                  {recentNotes.length === 0 ? (
                    <p className="text-sm text-muted2">Nenhuma observação ainda.</p>
                  ) : (
                    <div className="space-y-3">
                      {recentNotes.map((n, i) => (
                        <div key={i} className="border-l-[3px] border-skip pl-3">
                          <p className="text-sm font-semibold leading-snug text-ink2">
                            “{n.text}”
                          </p>
                          <p className="mt-1 text-xs text-muted2">
                            {n.exercise} ·{' '}
                            {new Date(n.date).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function StatCard({
  label,
  value,
  unit,
  delta,
  deltaSuffix = '',
  valueTone,
  hint,
}: {
  label: string;
  value: string | number;
  unit?: string;
  delta?: number;
  deltaSuffix?: string;
  valueTone?: 'done' | 'skip' | 'brand';
  hint: string;
}) {
  const valueToneClass =
    valueTone === 'done'
      ? 'text-done'
      : valueTone === 'skip'
        ? 'text-skip'
        : valueTone === 'brand'
          ? 'text-brand-ink'
          : 'text-ink';
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <p className="truncate text-[11px] font-extrabold uppercase tracking-wide text-muted2 sm:text-xs">
        {label}
      </p>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={`font-display text-[28px] font-extrabold leading-none sm:text-[34px] ${valueToneClass}`}
        >
          {value}
        </span>
        {unit && <span className="text-sm font-bold text-muted2">{unit}</span>}
        {delta !== undefined && delta !== 0 && (
          <span
            className={`text-[13px] font-extrabold ${delta > 0 ? 'text-done' : 'text-skip'}`}
          >
            {delta > 0 ? '+' : ''}
            {delta}
            {deltaSuffix}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted2">{hint}</p>
    </div>
  );
}

function Heatmap({ cells }: { cells: { date: string; level: number }[] }) {
  const color = (lvl: number) =>
    lvl >= 3 ? 'bg-done' : lvl === 2 ? 'bg-skip' : 'bg-chip';
  if (cells.length === 0)
    return (
      <p className="py-6 text-center text-sm text-muted2">
        Sem sessões nos últimos 30 dias.
      </p>
    );
  return (
    <div
      className="grid gap-1.5"
      style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
    >
      {cells.map((c) => (
        <div
          key={c.date}
          title={c.date}
          className={`h-6 rounded-md ${color(c.level)}`}
        />
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-semibold text-muted2">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-done" /> treino completo
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-skip" /> em aberto
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-chip" /> sem treino
      </span>
    </div>
  );
}

function LoadBars({ points }: { points: { label: string; kg: number }[] }) {
  if (points.length === 0)
    return (
      <p className="py-10 text-center text-sm text-muted2">
        Sem carga registrada ainda.
      </p>
    );
  const max = Math.max(...points.map((p) => p.kg), 1);
  return (
    <div className="flex h-44 items-end gap-2">
      {points.map((p, i) => {
        const last = i === points.length - 1;
        const pct = Math.max(0, Math.min(100, (p.kg / max) * 100));
        return (
          <div
            key={i}
            className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5"
          >
            <span className="font-display text-xs font-extrabold">{p.kg}</span>
            <div className="flex w-full flex-1 items-end">
              <div
                className={`w-full rounded-t-lg ${last ? 'bg-brand' : 'bg-ink'}`}
                style={{ height: `${pct}%`, minHeight: 4 }}
              />
            </div>
            <span className="text-[10px] font-bold text-muted2">{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}
