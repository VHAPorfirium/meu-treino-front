import type { AttentionItem, ProgressSummary, UserSummary } from '@/lib/types';
import { findCurrentWeekSessionsCount } from '@/lib/trainee/weekly-goal';

export interface PortfolioDashboardMetrics {
  /** Total de alunos vinculados com conta ativa. */
  activeTrainees: number;
  /** Total de alunos vinculados na carteira. */
  totalLinkedTrainees: number;
  /** Quantidade de alunos distintos com pelo menos um alerta ativo (em risco). */
  atRiskTrainees: number;
  /** Quantidade de alunos distintos que sumiram (4+ dias sem treinar ou ainda sem treino). */
  missingTraineesCount: number;
  /** Quantidade de alunos distintos pulando o mesmo exercício com frequência. */
  skippingTraineesCount: number;
  /** Treinos concluídos pelos alunos na semana atual (segunda a domingo). */
  workoutsThisWeek: number;
  /** Quantos alunos distintos concluíram treino nesta semana (null se a API não informar). */
  traineesTrainedThisWeek: number | null;
  /** Quantos treinos foram concluídos hoje pelos alunos (null se a API não informar). */
  workoutsToday: number | null;
  /** Alunos que sumiram, ordenados do maior tempo sem treinar para o menor. */
  missingTrainees: AttentionItem[];
  /** Alertas de exercícios pulados de forma recorrente. */
  skippingAlerts: AttentionItem[];
}

function sortMissingTrainees(items: AttentionItem[]): AttentionItem[] {
  return [...items].sort((a, b) => {
    const aDays = a.daysWithoutTraining ?? Number.MAX_SAFE_INTEGER;
    const bDays = b.daysWithoutTraining ?? Number.MAX_SAFE_INTEGER;
    if (bDays !== aDays) return bDays - aDays;
    return a.userName.localeCompare(b.userName, 'pt-BR');
  });
}

/**
 * Consolida os indicadores da carteira de alunos do personal usando apenas
 * dados reais retornados pelas APIs de alunos, alertas e resumo de progresso.
 */
export function computePortfolioDashboardMetrics(params: {
  trainees: UserSummary[];
  attentionItems: AttentionItem[];
  progress: ProgressSummary | null;
  today?: Date;
}): PortfolioDashboardMetrics {
  const { trainees, attentionItems, progress, today = new Date() } = params;

  const activeTrainees = trainees.filter((t) => t.active).length;
  const totalLinkedTrainees = trainees.length;

  const missingTrainees = sortMissingTrainees(
    attentionItems.filter((item) => item.kind === 'inactive'),
  );
  const skippingAlerts = attentionItems.filter((item) => item.kind === 'skipping');

  const atRiskIds = new Set(attentionItems.map((item) => item.userId));
  const missingIds = new Set(missingTrainees.map((item) => item.userId));
  const skippingIds = new Set(skippingAlerts.map((item) => item.userId));

  const workoutsThisWeek =
    progress?.thisWeek != null && Number.isFinite(progress.thisWeek.completedSessions)
      ? Math.max(0, Math.trunc(progress.thisWeek.completedSessions))
      : findCurrentWeekSessionsCount(progress?.frequency?.byWeek, today);

  const traineesTrainedThisWeek =
    progress?.thisWeek != null && Number.isFinite(progress.thisWeek.activeTrainees)
      ? Math.max(0, Math.trunc(progress.thisWeek.activeTrainees))
      : null;

  const workoutsToday =
    progress?.thisWeek != null && Number.isFinite(progress.thisWeek.todaySessions)
      ? Math.max(0, Math.trunc(progress.thisWeek.todaySessions))
      : null;

  return {
    activeTrainees,
    totalLinkedTrainees,
    atRiskTrainees: atRiskIds.size,
    missingTraineesCount: missingIds.size,
    skippingTraineesCount: skippingIds.size,
    workoutsThisWeek,
    traineesTrainedThisWeek,
    workoutsToday,
    missingTrainees,
    skippingAlerts,
  };
}
