import { describe, expect, it } from 'vitest';
import type { AttentionItem, ProgressSummary, UserSummary } from '@/lib/types';
import { computePortfolioDashboardMetrics } from './portfolio-metrics';

const SAMPLE_TRAINEES: UserSummary[] = [
  {
    id: 't1',
    name: 'Ana Costa',
    username: 'ana',
    role: 'TRAINEE',
    active: true,
    mustChangePassword: false,
    cpfMasked: null,
  },
  {
    id: 't2',
    name: 'Bruno Lima',
    username: 'bruno',
    role: 'TRAINEE',
    active: true,
    mustChangePassword: false,
    cpfMasked: null,
  },
  {
    id: 't3',
    name: 'Carla Dias',
    username: 'carla',
    role: 'TRAINEE',
    active: true,
    mustChangePassword: false,
    cpfMasked: null,
  },
  {
    id: 't4',
    name: 'Diego Souza',
    username: 'diego',
    role: 'TRAINEE',
    active: false,
    mustChangePassword: false,
    cpfMasked: null,
  },
];

function makeProgress(overrides?: Partial<ProgressSummary>): ProgressSummary {
  return {
    sessions: { last30days: 18, delta: 3, target: 16 },
    thisWeek: { completedSessions: 6, activeTrainees: 2, todaySessions: 1 },
    adherence: { pct: 88, completedExercises: 44, totalExercises: 50, deltaPp: 4 },
    streak: { current: 2, best: 5 },
    cargaTotal: { current: 5400, deltaPct: 8 },
    cardio: { minutes: 90, deltaPct: 10 },
    heatmap: [],
    ranking: [],
    recentNotes: [],
    frequency: {
      last30days: 18,
      byWeek: [
        { week: '2026-12-14', count: 5 },
        { week: '2026-12-21', count: 6 },
      ],
    },
    mostSkipped: [],
    mostReplaced: [],
    loadProgression: [],
    ...overrides,
  };
}

describe('computePortfolioDashboardMetrics', () => {
  it('calcula ativos, em risco sem duplicar aluno, treinos da semana e ordena quem sumiu', () => {
    const attentionItems: AttentionItem[] = [
      {
        userId: 't2',
        userName: 'Bruno Lima',
        kind: 'inactive',
        description: 'Sem treinar há 5 dias',
        daysWithoutTraining: 5,
      },
      // Mesmo aluno (t2) também pulou exercício — não deve contar 2x em "em risco"
      {
        userId: 't2',
        userName: 'Bruno Lima',
        kind: 'skipping',
        description: 'Pulou Agachamento 3×',
        daysWithoutTraining: 5,
      },
      {
        userId: 't3',
        userName: 'Carla Dias',
        kind: 'inactive',
        description: 'Ainda não concluiu nenhum treino',
        daysWithoutTraining: null,
      },
      {
        userId: 't1',
        userName: 'Ana Costa',
        kind: 'skipping',
        description: 'Pulou Leg press 4×',
        daysWithoutTraining: 1,
      },
    ];

    const metrics = computePortfolioDashboardMetrics({
      trainees: SAMPLE_TRAINEES,
      attentionItems,
      progress: makeProgress(),
      today: new Date(2026, 11, 23, 12, 0, 0),
    });

    expect(metrics.activeTrainees).toBe(3);
    expect(metrics.totalLinkedTrainees).toBe(4);
    expect(metrics.atRiskTrainees).toBe(3); // t1, t2, t3 (sem duplicar t2)
    expect(metrics.missingTraineesCount).toBe(2); // t3 e t2
    expect(metrics.skippingTraineesCount).toBe(2); // t2 e t1
    expect(metrics.workoutsThisWeek).toBe(6);
    expect(metrics.traineesTrainedThisWeek).toBe(2);
    expect(metrics.workoutsToday).toBe(1);
    // Quem nunca concluiu aparece primeiro, depois quem está há mais dias parado
    expect(metrics.missingTrainees.map((i) => i.userId)).toEqual(['t3', 't2']);
    expect(metrics.skippingAlerts.map((i) => i.userId)).toEqual(['t2', 't1']);
  });

  it('usa fallback de frequency.byWeek quando thisWeek não vier da API e não inventa contagens ausentes', () => {
    const metrics = computePortfolioDashboardMetrics({
      trainees: SAMPLE_TRAINEES.slice(0, 2),
      attentionItems: [],
      progress: makeProgress({
        thisWeek: undefined,
        frequency: {
          last30days: 10,
          byWeek: [
            { week: '2026-12-14', count: 5 },
            { week: '2026-12-21', count: 3 },
          ],
        },
      }),
      today: new Date(2026, 11, 23, 12, 0, 0),
    });

    expect(metrics.workoutsThisWeek).toBe(3);
    expect(metrics.traineesTrainedThisWeek).toBeNull();
    expect(metrics.workoutsToday).toBeNull();
    expect(metrics.atRiskTrainees).toBe(0);
    expect(metrics.missingTraineesCount).toBe(0);
  });

  it('lida com carteira vazia sem gerar números negativos ou NaN', () => {
    const metrics = computePortfolioDashboardMetrics({
      trainees: [],
      attentionItems: [],
      progress: null,
      today: new Date(2026, 11, 23, 12, 0, 0),
    });

    expect(metrics).toEqual({
      activeTrainees: 0,
      totalLinkedTrainees: 0,
      atRiskTrainees: 0,
      missingTraineesCount: 0,
      skippingTraineesCount: 0,
      workoutsThisWeek: 0,
      traineesTrainedThisWeek: null,
      workoutsToday: null,
      missingTrainees: [],
      skippingAlerts: [],
    });
  });
});
