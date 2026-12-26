import { toLocalDayKey } from './workout-history';

export const DEFAULT_WEEKLY_GOAL = 4;

/** Retorna a chave local `'YYYY-MM-DD'` da segunda-feira da semana de `today`. */
export function getCurrentWeekStartKey(today: Date = new Date()): string {
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const monday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysSinceMonday,
  );
  return toLocalDayKey(monday);
}

/**
 * Conta quantos dias distintos o aluno treinou na semana atual (segunda a domingo)
 * usando as chaves locais `'YYYY-MM-DD'`.
 */
export function countCompletedDaysInCurrentWeek(
  completedDayKeys: Set<string>,
  today: Date = new Date(),
): number {
  const daysSinceMonday = (today.getDay() + 6) % 7;
  const monday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - daysSinceMonday,
  );
  let count = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const cursor = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + offset,
    );
    if (completedDayKeys.has(toLocalDayKey(cursor))) {
      count += 1;
    }
  }
  return count;
}

/**
 * Extrai a contagem de sessões da semana atual a partir da série `frequency.byWeek`
 * retornada pela API (onde cada item tem `week` no formato `'YYYY-MM-DD'` da segunda-feira).
 */
export function findCurrentWeekSessionsCount(
  byWeek: { week: string; count: number }[] | undefined | null,
  today: Date = new Date(),
): number {
  if (!byWeek || byWeek.length === 0) return 0;
  const currentMondayKey = getCurrentWeekStartKey(today);
  const match = byWeek.find((entry) => entry.week.slice(0, 10) === currentMondayKey);
  return match && Number.isFinite(match.count) ? Math.max(0, Math.trunc(match.count)) : 0;
}

/**
 * Formata o progresso da meta semanal em linguagem natural e clara:
 * ex.: "0 de 4", "1 de 4", "4 de 4" — nunca abreviações confusas como "4/4x".
 */
export function formatWeeklyGoal(
  completedInWeek: number,
  weeklyTarget = DEFAULT_WEEKLY_GOAL,
): string {
  const safeDone = Number.isFinite(completedInWeek)
    ? Math.max(0, Math.trunc(completedInWeek))
    : 0;
  const safeTarget = Number.isFinite(weeklyTarget)
    ? Math.max(1, Math.trunc(weeklyTarget))
    : DEFAULT_WEEKLY_GOAL;
  return `${safeDone} de ${safeTarget}`;
}

export interface WeeklyGoalSummary {
  done: number;
  target: number;
  reached: boolean;
  /** Ex.: "1 de 4" ou "4 de 4" */
  progressText: string;
  /** Ex.: "Meta semanal: 1 de 4" ou "Meta semanal atingida (4 de 4)" */
  statusLabel: string;
}

export function describeWeeklyGoal(
  completedInWeek: number,
  weeklyTarget = DEFAULT_WEEKLY_GOAL,
): WeeklyGoalSummary {
  const done = Number.isFinite(completedInWeek)
    ? Math.max(0, Math.trunc(completedInWeek))
    : 0;
  const target = Number.isFinite(weeklyTarget)
    ? Math.max(1, Math.trunc(weeklyTarget))
    : DEFAULT_WEEKLY_GOAL;
  const progressText = formatWeeklyGoal(done, target);
  const reached = done >= target;

  return {
    done,
    target,
    reached,
    progressText,
    statusLabel: reached
      ? `Meta semanal atingida (${progressText})`
      : `Meta semanal: ${progressText}`,
  };
}

/**
 * Preserva exatamente o nome do treino escolhido pelo personal,
 * sem forçar sufixo do programa nem alterar caixa de letras.
 */
export function formatWorkoutDisplayName(name: string): string {
  return name.trim();
}
