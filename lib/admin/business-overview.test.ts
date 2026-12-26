import { describe, expect, it } from 'vitest';
import type { AdminOverview } from '@/lib/types';
import { computeAdminBusinessSummary } from './business-overview';

function makeOverview(overrides?: Partial<AdminOverview>): AdminOverview {
  return {
    scope: 'academy',
    generatedAt: '2026-12-26T04:00:00.000Z',
    externalGrafanaUrl: null,
    database: {
      status: 'ok',
      latencyMs: 4.5,
      tableCount: 15,
      migrationsApplied: 8,
      migrationsPendingOrFailed: 0,
    },
    cache: {
      enabled: true,
      entradas: 10,
      hits: 80,
      misses: 20,
      taxaAcerto: 80,
      emVoo: 0,
    },
    http: {
      windowMinutes: 1440,
      uptimeSeconds: 7200,
      startedAt: '2026-12-26T02:00:00.000Z',
      nodeVersion: 'v22.0.0',
      memory: { rssMb: 120, heapUsedMb: 60, heapTotalMb: 90, externalMb: 8 },
      requests: {
        total: 200,
        lifetimeTotal: 500,
        perMinute: 4,
        status2xx: 196,
        status3xx: 0,
        status4xx: 4,
        status5xx: 0,
        errorRatePct: 0,
        clientErrorRatePct: 2,
      },
      latencyMs: { avg: 22, p50: 18, p95: 45, p99: 80, max: 120 },
      timeline: [],
      topRoutes: [],
      slowestRoutes: [],
    },
    academy: {
      users: {
        total: 25,
        active: 22,
        inactive: 3,
        byRole: { ADMIN: 1, RECEPTION: 2, PERSONAL: 4, TRAINEE: 18 },
        activeByRole: { ADMIN: 1, RECEPTION: 2, PERSONAL: 3, TRAINEE: 16 },
      },
      links: {
        active: 14,
        pending: 2,
        traineesWithoutTrainer: 2,
      },
      sessions: {
        today: 6,
        thisWeek: 24,
        completedThisWeek: 21,
        activeTraineesThisWeek: 11,
        last7Days: 29,
        last30Days: 120,
        completedLast30Days: 96,
      },
    },
    security: {
      last24h: {
        totalEvents: 40,
        loginSuccess: 32,
        loginFailure: 5,
        loginLocked: 1,
        authzDenied: 1,
        rateLimitExceeded: 1,
        profileSwitched: 2,
        passwordResets: 0,
      },
      loginDaily7d: [
        { day: '2026-12-20', success: 10, failure: 1, locked: 0 },
        { day: '2026-12-21', success: 15, failure: 2, locked: 0 },
        { day: '2026-12-22', success: 20, failure: 0, locked: 0 },
        { day: '2026-12-23', success: 18, failure: 1, locked: 0 },
        { day: '2026-12-24', success: 12, failure: 0, locked: 0 },
        { day: '2026-12-25', success: 8, failure: 0, locked: 0 },
        { day: '2026-12-26', success: 32, failure: 5, locked: 1 },
      ],
      topSuspiciousIps24h: [],
    },
    ...overrides,
  };
}

describe('computeAdminBusinessSummary', () => {
  it('calcula indicadores de negócio da academia e status operacional sem jargão', () => {
    const summary = computeAdminBusinessSummary(makeOverview());

    expect(summary.activeTrainees).toBe(16);
    expect(summary.totalTrainees).toBe(18);
    expect(summary.activePersonals).toBe(3);
    expect(summary.totalPersonals).toBe(4);
    expect(summary.workoutsThisWeek).toBe(21);
    expect(summary.workoutsThisWeekBasis).toBe('current_week_completed');
    expect(summary.activeTraineesThisWeek).toBe(11);
    expect(summary.workoutsToday).toBe(6);
    expect(summary.completionRate30dPct).toBe(80);
    expect(summary.appLogins24h).toBe(32);
    expect(summary.appLogins7d).toBe(115);
    expect(summary.securityAlerts24h).toBe(3);
    expect(summary.systemHealth.status).toBe('healthy');
    expect(summary.systemHealth.label).toBe('Operando normalmente');
  });

  it('usa last7Days quando completedThisWeek não vier e mantém 0% quando não há treinos no mês', () => {
    const base = makeOverview();
    const summary = computeAdminBusinessSummary({
      ...base,
      academy: {
        ...base.academy,
        sessions: {
          today: 0,
          last7Days: 9,
          last30Days: 0,
          completedLast30Days: 0,
        },
      },
    });

    expect(summary.workoutsThisWeek).toBe(9);
    expect(summary.workoutsThisWeekBasis).toBe('last_7_days_total');
    expect(summary.activeTraineesThisWeek).toBeNull();
    expect(summary.completionRate30dPct).toBe(0);
  });

  it('sinaliza atenção técnica quando o banco está degradado ou a taxa de erro é alta', () => {
    const base = makeOverview();
    const degradedDb = computeAdminBusinessSummary({
      ...base,
      database: { ...base.database, status: 'degraded' },
    });
    expect(degradedDb.systemHealth.status).toBe('attention');

    const highErrorRate = computeAdminBusinessSummary({
      ...base,
      http: {
        ...base.http,
        requests: { ...base.http.requests, errorRatePct: 6.2 },
      },
    });
    expect(highErrorRate.systemHealth.status).toBe('attention');
  });
});
