'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { programsApi, usersApi, workoutLogsApi } from '@/lib/api/endpoints';
import { useAuth } from '@/lib/auth/auth-context';
import { greetingForHour } from '@/lib/trainee/workout-history';
import { computePortfolioDashboardMetrics } from '@/lib/dashboard/portfolio-metrics';
import { ProgramsInProgressPanel } from '@/components/dashboard/programs-in-progress-panel';
import { PageHead } from '@/components/dashboard/page-head';
import { ExerciseRanking } from '@/components/dashboard/exercise-ranking';
import { TraineeShortcuts } from '@/components/dashboard/trainee-shortcuts';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import { BarChart } from '@/components/dashboard/charts';
import { NavIcon } from '@/components/ui/nav-icons';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import {
  broadcastNoteHref,
  newWorkoutHref,
  traineeProfileHref,
} from '@/lib/navigation/dashboard-links';
import { AsyncContent } from '@/components/ui/async-content';
import { usePersonalFirstSteps } from '@/lib/onboarding/use-personal-first-steps';
import { FirstStepsCard } from '@/components/onboarding/first-steps-card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/screen-states';

function shortWeekLabel(isoDate: string) {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`;
}

const loadPortfolioProgress = () => workoutLogsApi.progress();
const listTrainees = () => usersApi.list({ role: 'TRAINEE' });

export default function DashboardHome() {
  const { user, linkedProfiles, switchProfile } = useAuth();
  const progress = useAsyncData(loadPortfolioProgress);
  const { data } = progress;
  const attention = useAsyncData(workoutLogsApi.attention);
  const programs = useAsyncData(programsApi.list);
  const loadedTrainees = useAsyncData(listTrainees);
  const { data: trainees } = loadedTrainees;
  const firstSteps = usePersonalFirstSteps(user?.userId, trainees?.length ?? null);
  const isReady = Boolean(data && trainees) && firstSteps.isDecided;
  const attentionItems = attention.data;
  const [switchingToTrainee, setSwitchingToTrainee] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const personalTraineeProfile = linkedProfiles.find((p) => p.role === 'TRAINEE') ?? null;
  const hasLoadFailed = progress.hasFailed || loadedTrainees.hasFailed;
  const pendingAttentionHint = attention.hasFailed ? 'não carregou' : 'verificando alunos';

  // quando a conexão cai, tudo falha junto: um toque recarrega todos
  function reloadAll() {
    void progress.reload();
    void loadedTrainees.reload();
    void attention.reload();
    void programs.reload();
  }

  const portfolio = useMemo(
    () =>
      computePortfolioDashboardMetrics({
        trainees: trainees ?? [],
        attentionItems: attentionItems ?? [],
        progress: data,
      }),
    [trainees, attentionItems, data],
  );

  const ranking = data?.ranking ?? [];
  const recentNotes = data?.recentNotes ?? [];

  const weeklyBars = useMemo(
    () =>
      (data?.frequency?.byWeek ?? []).map((w) => ({
        label: shortWeekLabel(w.week),
        value: w.count,
      })),
    [data],
  );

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
          portfolio.missingTraineesCount > 0 ? `${portfolio.missingTraineesCount} sem treinar` : '',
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
        eyebrow={new Date().toLocaleDateString('pt-BR', {
          weekday: 'long',
          day: '2-digit',
          month: 'long',
        })}
        title={`${greetingForHour(new Date().getHours())}, ${user?.name.split(' ')[0] ?? ''}`}
        actions={
          !firstSteps.pendingSteps && (
            <>
              <Link
                href={broadcastNoteHref}
                className="inline-flex items-center rounded-xl bg-chip px-4 min-h-[40px] text-sm font-extrabold text-ink"
              >
                Enviar recado
              </Link>
              <Link
                href={newWorkoutHref()}
                className="inline-flex items-center rounded-xl bg-brand px-4 min-h-[40px] text-sm font-extrabold text-white shadow-brand"
              >
                Novo treino
              </Link>
            </>
          )
        }
      />

      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 md:p-8">
        {firstSteps.pendingSteps && (
          <FirstStepsCard title="Comece por aqui" steps={firstSteps.pendingSteps} />
        )}
        {trainees && trainees.length > 0 && <TraineeShortcuts trainees={trainees} />}

        {!isReady && hasLoadFailed && (
          <ErrorState title="Não deu para carregar o resumo" onRetry={reloadAll} />
        )}
        {!isReady && !hasLoadFailed && <LoadingState rowCount={5} />}

        {isReady && !firstSteps.pendingSteps && trainees?.length === 0 && (
          <EmptyState
            icon="students"
            title="Comece pelo seu primeiro aluno"
            action={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
            secondaryAction={{ label: 'Montar um treino', href: newWorkoutHref() }}
          >
            Quando ele treinar, a frequência, os alertas e as observações aparecem aqui.
          </EmptyState>
        )}

        {isReady && !firstSteps.pendingSteps && data && trainees && trainees.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard
                label="Alunos ativos"
                value={portfolio.activeTrainees}
                hint={
                  portfolio.totalLinkedTrainees === portfolio.activeTrainees
                    ? 'vinculados a você'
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
                hint={attentionItems === null ? pendingAttentionHint : atRiskHint}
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
                    ? pendingAttentionHint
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
                      <p className="text-xs font-extrabold text-muted2">Ação prioritária</p>
                      <h2 className="text-base font-extrabold text-ink">Quem sumiu</h2>
                    </div>
                    <Link
                      href="/dashboard/alunos"
                      className="inline-flex min-h-[44px] items-center text-[13px] font-extrabold text-brand-ink hover:underline"
                    >
                      Ver alunos
                    </Link>
                  </div>

                  <AsyncContent
                    resource={attention}
                    errorTitle="Não deu para carregar os alertas"
                    isInline
                  >
                    {() =>
                      portfolio.missingTrainees.length === 0 ? (
                        <EmptyState
                          title="Ninguém sumiu"
                          action={{ label: 'Ver alunos', href: '/dashboard/alunos' }}
                          isInline
                        >
                          Todos os seus alunos ativos concluíram treino nos últimos 4 dias.
                        </EmptyState>
                      ) : (
                        <div className="divide-y divide-line">
                          {portfolio.missingTrainees.map((item) => (
                            <div
                              key={`${item.userId}-inactive`}
                              className="flex items-center gap-3 py-2.5"
                            >
                              <TraineeAvatar name={item.userName} />
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={traineeProfileHref(item.userId)}
                                  className="block truncate text-sm font-extrabold text-ink"
                                >
                                  {item.userName}
                                </Link>
                                <p className="text-xs font-bold text-skip">{item.description}</p>
                              </div>
                              <Link
                                href={traineeProfileHref(item.userId, 'notes')}
                                className="inline-flex items-center shrink-0 rounded-full bg-brand/10 px-3 min-h-[40px] text-[13px] font-extrabold text-brand-ink transition hover:bg-brand/15"
                              >
                                Enviar recado
                              </Link>
                            </div>
                          ))}
                        </div>
                      )
                    }
                  </AsyncContent>
                </section>

                {/* Alertas de exercícios pulados com frequência */}
                {portfolio.skippingAlerts.length > 0 && (
                  <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-muted2">Ajuste de ficha</p>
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
                            href={traineeProfileHref(item.userId, 'workouts')}
                            className="inline-flex items-center shrink-0 rounded-full bg-chip px-3 min-h-[40px] text-[13px] font-extrabold text-muted hover:text-ink"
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
                  <h2 className="mb-4 text-base font-extrabold">Observações recentes dos alunos</h2>
                  {recentNotes.length === 0 ? (
                    <EmptyState
                      title="Nenhuma observação ainda"
                      action={{ label: 'Enviar um recado', href: broadcastNoteHref }}
                      isInline
                    >
                      O que os alunos escreverem durante o treino aparece aqui.
                    </EmptyState>
                  ) : (
                    <div className="space-y-3">
                      {recentNotes.map((n, i) => (
                        <div key={i} className="border-l-[3px] border-skip pl-3">
                          <p className="text-sm font-semibold leading-snug text-ink2">“{n.text}”</p>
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
                      <p className="text-xs font-extrabold text-muted2">Engajamento da carteira</p>
                      <h2 className="text-base font-extrabold text-ink">
                        Treinos concluídos por semana
                      </h2>
                    </div>
                    <span className="text-xs font-bold text-muted2">
                      {data.sessions.last30days} nos últimos 30 dias · {data.adherence.pct}%
                      aderência
                    </span>
                  </div>
                  <BarChart data={weeklyBars} />
                </section>

                <ProgramsInProgressPanel programs={programs} />

                <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
                  <h2 className="mb-4 text-base font-extrabold">
                    Exercícios mais pulados e trocados
                  </h2>
                  {ranking.length === 0 ? (
                    <EmptyState
                      title="Nada pulado ou trocado"
                      action={{ label: 'Ver treinos', href: '/dashboard/treinos' }}
                      isInline
                    >
                      Exercícios que os alunos evitam aparecem aqui.
                    </EmptyState>
                  ) : (
                    <ExerciseRanking ranking={ranking} />
                  )}
                </section>
              </div>
            </div>

            {/* Área claramente separada para o treino próprio do personal (quando possui perfil Aluno vinculado) */}
            {personalTraineeProfile && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3.5 sm:px-5">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-muted2">Seu treino pessoal</p>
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
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-inverse px-4 min-h-[40px] text-[13px] font-extrabold text-on-inverse transition active:scale-95 disabled:opacity-50"
                >
                  <NavIcon name="switch" className="h-3.5 w-3.5" />
                  <span>{switchingToTrainee ? 'Abrindo…' : 'Abrir meu treino (Modo Aluno)'}</span>
                </button>
              </section>
            )}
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
      <p className="truncate text-xs font-extrabold text-muted2 sm:text-xs">{label}</p>
      <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={`font-display text-[28px] font-extrabold leading-none sm:text-[34px] ${valueToneClass}`}
        >
          {value}
        </span>
        {unit && <span className="text-sm font-bold text-muted2">{unit}</span>}
        {delta !== undefined && delta !== 0 && (
          <span className={`text-[13px] font-extrabold ${delta > 0 ? 'text-done' : 'text-skip'}`}>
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
