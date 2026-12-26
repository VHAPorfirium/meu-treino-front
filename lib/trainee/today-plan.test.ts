import { describe, expect, it } from 'vitest';
import type { ExerciseStatus, HistoryEntry, TodayResponse, Workout } from '@/lib/types';
import { findNextWorkout, listPendingForToday, resolveTodayPlan, type TodayPlanInput } from './today-plan';

const SATURDAY = new Date(2026, 11, 26, 18, 0);
const SATURDAY_INDEX = 6;
const MONDAY_INDEX = 1;

function buildWorkout(id: string, dayOfWeek: number | null, overrides: Partial<Workout> = {}): Workout {
  return {
    id,
    name: `Treino ${id}`,
    dayOfWeek,
    active: true,
    createdAt: '2026-12-01T12:00:00Z',
    _count: { exercises: 4 },
    ...overrides,
  };
}

function buildSession(
  workoutId: string,
  completed: boolean,
  statuses: ExerciseStatus[] = [],
  date: Date = new Date(2026, 11, 26, 17, 0),
): HistoryEntry {
  return {
    id: `sessao-${workoutId}`,
    date: date.toISOString(),
    completed,
    workout: { id: workoutId, name: `Treino ${workoutId}` },
    user: { id: 'aluna-teste', name: 'Aluna Teste' },
    exerciseLogs: statuses.map((status, statusIndex) => ({
      id: `registro-${statusIndex}`,
      status,
      setsCompleted: status === 'SKIPPED' ? 0 : 3,
      loadUsed: null,
      note: null,
      workoutExercise: { exercise: { name: 'Supino' } },
      actualExercise: null,
    })),
  };
}

function buildTodayResponse(workoutId: string, overrides: Partial<TodayResponse> = {}): TodayResponse {
  return {
    workoutLog: null,
    status: 'nao_iniciado',
    concluidoEm: null,
    proximaLiberacao: null,
    workout: {
      id: workoutId,
      name: `Treino ${workoutId}`,
      dayOfWeek: null,
      exercises: Array.from({ length: 6 }, (_, exerciseIndex) => ({
        id: `exercicio-${exerciseIndex}`,
        order: exerciseIndex + 1,
        mode: 'REPS' as const,
        sets: 3,
        reps: '10',
        durationSeconds: null,
        restSeconds: 60,
        notes: null,
        exercise: { id: 'supino', name: 'Supino' },
        alternatives: [],
      })) as unknown as NonNullable<TodayResponse['workout']>['exercises'],
    },
    ...overrides,
  };
}

function resolve(input: Partial<TodayPlanInput>) {
  return resolveTodayPlan({
    assignedWorkouts: [],
    historyEntries: [],
    todayResponse: null,
    priorityWorkoutIds: new Set(),
    today: SATURDAY,
    ...input,
  });
}

describe('resolveTodayPlan', () => {
  const saturdayWorkout = buildWorkout('sabado', SATURDAY_INDEX);
  const mondayWorkout = buildWorkout('segunda', MONDAY_INDEX);

  it('ainda não começado: oferece o treino marcado para hoje, com exercícios e tempo', () => {
    expect(
      resolve({
        assignedWorkouts: [mondayWorkout, saturdayWorkout],
        todayResponse: buildTodayResponse('sabado'),
      }),
    ).toEqual({
      state: 'ready',
      workout: { id: 'sabado', name: 'Treino sabado', exerciseCount: 6 },
      estimatedMinutes: 30,
      isSuggestion: false,
      rescheduledFromDayKey: null,
    });
  });

  it('em andamento: vence qualquer outro estado e traz o progresso', () => {
    expect(
      resolve({
        assignedWorkouts: [mondayWorkout, saturdayWorkout],
        historyEntries: [
          buildSession('segunda', false, ['DONE', 'IN_PROGRESS']),
          buildSession('sabado', true, ['DONE']),
        ],
      }),
    ).toEqual({
      state: 'in_progress',
      workout: { id: 'segunda', name: 'Treino segunda', exerciseCount: 4 },
      markedExerciseCount: 2,
    });
  });

  it('concluído: mostra o que foi feito de verdade e o próximo treino', () => {
    expect(
      resolve({
        assignedWorkouts: [mondayWorkout, saturdayWorkout],
        historyEntries: [buildSession('sabado', true, ['DONE', 'REPLACED', 'SKIPPED', 'IN_PROGRESS'])],
      }),
    ).toEqual({
      state: 'completed',
      workout: { id: 'sabado', name: 'Treino sabado', exerciseCount: 4 },
      doneExerciseCount: 2,
      canOpen: true,
      nextWorkout: { name: 'Treino segunda', dayLabel: 'segunda' },
    });
  });

  it('concluído continua certo quando só o histórico falhou ao carregar', () => {
    const plan = resolve({
      assignedWorkouts: [saturdayWorkout],
      todayResponse: buildTodayResponse('sabado', {
        status: 'concluido',
        workoutLog: {
          id: 'sessao-sabado',
          workoutId: 'sabado',
          userId: 'aluna-teste',
          date: SATURDAY.toISOString(),
          completed: true,
          exerciseLogs: [],
        },
      }),
    });
    expect(plan.state).toBe('completed');
  });

  it('treino extra concluído não esconde o treino marcado para hoje', () => {
    const plan = resolve({
      assignedWorkouts: [mondayWorkout, saturdayWorkout],
      historyEntries: [buildSession('segunda', true, ['DONE'])],
    });
    expect(plan).toMatchObject({ state: 'ready', workout: { id: 'sabado' } });
  });

  it('dia sem treino: não oferece começar e diz qual é o próximo', () => {
    expect(
      resolve({
        assignedWorkouts: [mondayWorkout],
        todayResponse: buildTodayResponse('segunda', { isFallback: true }),
      }),
    ).toEqual({ state: 'rest', nextWorkout: { name: 'Treino segunda', dayLabel: 'segunda' } });
  });

  it('dia sem treino vira concluído quando o aluno treinou mesmo assim', () => {
    const plan = resolve({
      assignedWorkouts: [mondayWorkout],
      historyEntries: [buildSession('segunda', true, ['DONE'])],
    });
    expect(plan.state).toBe('completed');
  });

  it('treinos sem dia fixo: sugere um em vez de dizer que hoje não tem treino', () => {
    const plan = resolve({
      assignedWorkouts: [buildWorkout('a', null), buildWorkout('b', null)],
      todayResponse: buildTodayResponse('b', { isFallback: true }),
    });
    expect(plan).toMatchObject({ state: 'ready', isSuggestion: true, workout: { id: 'b' } });
  });

  it('desafio em andamento tem preferência sobre treino avulso', () => {
    const extraWorkout = buildWorkout('extra', SATURDAY_INDEX);
    const challengeWorkout = buildWorkout('desafio', SATURDAY_INDEX);
    expect(
      resolve({
        assignedWorkouts: [extraWorkout, challengeWorkout],
        todayResponse: buildTodayResponse('extra'),
        priorityWorkoutIds: new Set(['desafio']),
      }),
    ).toMatchObject({ state: 'ready', workout: { id: 'desafio' }, estimatedMinutes: null });
  });

  it('sessão aberta ontem não aparece como em andamento', () => {
    const yesterday = new Date(2026, 11, 25, 18, 0);
    const plan = resolve({
      assignedWorkouts: [saturdayWorkout],
      historyEntries: [buildSession('sabado', false, ['DONE'], yesterday)],
    });
    expect(plan.state).toBe('ready');
  });

  it('sem treino ativo nenhum: estado próprio', () => {
    expect(resolve({})).toEqual({ state: 'no_workouts' });
    expect(resolve({ assignedWorkouts: [buildWorkout('a', null, { active: false })] })).toEqual({
      state: 'no_workouts',
    });
  });
});

describe('com treino remarcado', () => {
  const FRIDAY_INDEX = 5;
  const fridayWorkout = buildWorkout('sexta', FRIDAY_INDEX);
  const saturdayWorkout = buildWorkout('sabado', SATURDAY_INDEX);
  const fromFridayToToday = {
    id: 'remarcacao-1',
    workoutId: 'sexta',
    originalDayKey: '2026-12-25',
    scheduledDayKey: '2026-12-26',
  };
  const fromTodayToMonday = {
    id: 'remarcacao-2',
    workoutId: 'sabado',
    originalDayKey: '2026-12-26',
    scheduledDayKey: '2026-12-28',
  };

  it('no dia novo, é o treino do dia e diz de onde veio', () => {
    expect(
      resolve({ assignedWorkouts: [fridayWorkout], reschedules: [fromFridayToToday] }),
    ).toMatchObject({
      state: 'ready',
      workout: { id: 'sexta' },
      isSuggestion: false,
      rescheduledFromDayKey: '2026-12-25',
    });
  });

  it('no dia original, não cobra: vira descanso e aponta o dia novo', () => {
    expect(
      resolve({ assignedWorkouts: [saturdayWorkout], reschedules: [fromTodayToMonday] }),
    ).toEqual({ state: 'rest', nextWorkout: { name: 'Treino sabado', dayLabel: 'segunda' } });
  });

  it('dia de destino com outro treino: o remarcado em destaque e o outro também para hoje', () => {
    const input = {
      assignedWorkouts: [saturdayWorkout, fridayWorkout],
      historyEntries: [],
      todayResponse: null,
      priorityWorkoutIds: new Set(['sabado']),
      reschedules: [fromFridayToToday],
      today: SATURDAY,
    };
    expect(resolveTodayPlan(input)).toMatchObject({ state: 'ready', workout: { id: 'sexta' } });
    expect(listPendingForToday(input).map(({ id }) => id)).toEqual(['sexta', 'sabado']);
  });

  it('fez o remarcado: ainda falta o outro; com os dois feitos, o dia está concluído', () => {
    const assignedWorkouts = [saturdayWorkout, fridayWorkout];
    const reschedules = [fromFridayToToday];
    const rescheduledSession = buildSession('sexta', true, ['DONE']);
    expect(
      resolve({ assignedWorkouts, reschedules, historyEntries: [rescheduledSession] }),
    ).toMatchObject({ state: 'ready', workout: { id: 'sabado' }, rescheduledFromDayKey: null });
    expect(
      resolve({
        assignedWorkouts,
        reschedules,
        historyEntries: [rescheduledSession, buildSession('sabado', true, ['DONE'])],
      }).state,
    ).toBe('completed');
  });

  it('remarcado em andamento continua sendo retomado como qualquer outro', () => {
    expect(
      resolve({
        assignedWorkouts: [fridayWorkout],
        reschedules: [fromFridayToToday],
        historyEntries: [buildSession('sexta', false, ['DONE'])],
      }),
    ).toMatchObject({ state: 'in_progress', workout: { id: 'sexta' } });
  });

  it('se a próxima vez foi adiantada para hoje, a seguinte é a de depois', () => {
    const fromNextMondayToToday = {
      id: 'remarcacao-3',
      workoutId: 'segunda',
      originalDayKey: '2026-12-28',
      scheduledDayKey: '2026-12-26',
    };
    expect(
      findNextWorkout([buildWorkout('segunda', MONDAY_INDEX)], SATURDAY, [fromNextMondayToToday]),
    ).toEqual({ name: 'Treino segunda', dayLabel: 'segunda, 04/01' });
  });
});

describe('findNextWorkout', () => {
  it('fala o dia como uma pessoa falaria', () => {
    const SUNDAY_INDEX = 0;
    expect(findNextWorkout([buildWorkout('a', SUNDAY_INDEX)], SATURDAY)?.dayLabel).toBe('amanhã');
    expect(findNextWorkout([buildWorkout('a', MONDAY_INDEX)], SATURDAY)?.dayLabel).toBe('segunda');
    expect(findNextWorkout([buildWorkout('a', SATURDAY_INDEX)], SATURDAY)?.dayLabel).toBe(
      'sábado que vem',
    );
  });

  it('escolhe o mais próximo e não inventa quando nenhum treino tem dia', () => {
    const workouts = [buildWorkout('longe', 5), buildWorkout('perto', MONDAY_INDEX)];
    expect(findNextWorkout(workouts, SATURDAY)?.name).toBe('Treino perto');
    expect(findNextWorkout([buildWorkout('livre', null)], SATURDAY)).toBeNull();
  });
});
