import type { AdminOverview } from '@/lib/types';

export interface AdminBusinessSummary {
  activeTrainees: number;
  totalTrainees: number;
  activePersonals: number;
  totalPersonals: number;
  activeReception: number;
  activeAdmins: number;
  activeLinks: number;
  pendingLinks: number;
  traineesWithoutTrainer: number;
  /** Treinos concluídos na semana atual (ou registrados em 7d se a API legada não enviar semanal). */
  workoutsThisWeek: number;
  workoutsThisWeekBasis: 'current_week_completed' | 'last_7_days_total';
  workoutsToday: number;
  activeTraineesThisWeek: number | null;
  workoutsLast30Days: number;
  completedLast30Days: number;
  completionRate30dPct: number;
  /** Entradas no aplicativo (auth.login.success) — nunca confundir com check-in físico de catraca. */
  appLogins24h: number;
  appLogins7d: number;
  securityAlerts24h: number;
  systemHealth: {
    status: 'healthy' | 'attention';
    label: string;
    summary: string;
  };
}

/**
 * Deriva os indicadores de negócio exibidos na Visão Geral do painel admin
 * estritamente a partir dos dados reais retornados por `GET /api/admin/overview`.
 */
export function computeAdminBusinessSummary(
  overview: AdminOverview,
): AdminBusinessSummary {
  const { academy, security, database, http } = overview;
  const sessions = academy.sessions;

  const hasCurrentWeekCompleted =
    typeof sessions.completedThisWeek === 'number' &&
    Number.isFinite(sessions.completedThisWeek);

  const workoutsThisWeek = hasCurrentWeekCompleted
    ? Math.max(0, Math.trunc(sessions.completedThisWeek!))
    : Math.max(0, Math.trunc(sessions.last7Days));

  const activeTraineesThisWeek =
    typeof sessions.activeTraineesThisWeek === 'number' &&
    Number.isFinite(sessions.activeTraineesThisWeek)
      ? Math.max(0, Math.trunc(sessions.activeTraineesThisWeek))
      : null;

  const completionRate30dPct =
    sessions.last30Days > 0
      ? Math.round((sessions.completedLast30Days / sessions.last30Days) * 100)
      : 0;

  const appLogins7d = security.loginDaily7d.reduce(
    (acc, day) => acc + Math.max(0, Math.trunc(day.success)),
    0,
  );

  const securityAlerts24h =
    security.last24h.loginLocked +
    security.last24h.authzDenied +
    security.last24h.rateLimitExceeded;

  const hasInfraIssue =
    database.status !== 'ok' ||
    database.migrationsPendingOrFailed > 0 ||
    http.requests.errorRatePct >= 5;

  return {
    activeTrainees: academy.users.activeByRole.TRAINEE,
    totalTrainees: academy.users.byRole.TRAINEE,
    activePersonals: academy.users.activeByRole.PERSONAL,
    totalPersonals: academy.users.byRole.PERSONAL,
    activeReception: academy.users.activeByRole.RECEPTION,
    activeAdmins: academy.users.activeByRole.ADMIN,
    activeLinks: academy.links.active,
    pendingLinks: academy.links.pending,
    traineesWithoutTrainer: academy.links.traineesWithoutTrainer,
    workoutsThisWeek,
    workoutsThisWeekBasis: hasCurrentWeekCompleted
      ? 'current_week_completed'
      : 'last_7_days_total',
    workoutsToday: sessions.today,
    activeTraineesThisWeek,
    workoutsLast30Days: sessions.last30Days,
    completedLast30Days: sessions.completedLast30Days,
    completionRate30dPct,
    appLogins24h: security.last24h.loginSuccess,
    appLogins7d,
    securityAlerts24h,
    systemHealth: hasInfraIssue
      ? {
          status: 'attention',
          label: 'Requer verificação técnica',
          summary:
            'Há um sinal técnico que merece conferência na aba Saúde técnica.',
        }
      : {
          status: 'healthy',
          label: 'Operando normalmente',
          summary: 'Aplicativo e banco de dados respondendo normalmente.',
        },
  };
}
