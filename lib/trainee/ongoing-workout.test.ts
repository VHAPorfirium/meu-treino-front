import { describe, expect, it } from 'vitest';
import type { ExerciseStatus, HistoryEntry, Workout } from '@/lib/types';
import { describeOngoingProgress, findOngoingWorkout } from './ongoing-workout';

const TODAY = new Date(2026, 11, 26, 18, 0);

function buildWorkout(overrides: Partial<Workout> = {}): Workout {
  return {
    id: 'treino-a',
    name: 'Treino A',
    dayOfWeek: null,
    active: true,
    createdAt: '2026-12-01T12:00:00Z',
    _count: { exercises: 4 },
    ...overrides,
  };
}

function buildEntry(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: 'sessao-1',
    date: new Date(2026, 11, 26, 17, 0).toISOString(),
    completed: false,
    workout: { id: 'treino-a', name: 'Treino A' },
    user: { id: 'aluna-teste', name: 'Aluna Teste' },
    exerciseLogs: [],
    ...overrides,
  };
}

function buildExerciseLog(status: ExerciseStatus, setsCompleted: number) {
  return {
    id: `${status}-${setsCompleted}`,
    status,
    setsCompleted,
    loadUsed: null,
    note: null,
    workoutExercise: { exercise: { name: 'Supino' } },
    actualExercise: null,
  };
}

describe('findOngoingWorkout', () => {
  it('encontra a sessão aberta de hoje com a contagem do que já foi marcado', () => {
    const entry = buildEntry({
      exerciseLogs: [
        buildExerciseLog('DONE', 3),
        buildExerciseLog('IN_PROGRESS', 1),
        buildExerciseLog('IN_PROGRESS', 0),
      ],
    });

    expect(findOngoingWorkout([entry], [buildWorkout()], TODAY)).toEqual({
      id: 'treino-a',
      name: 'Treino A',
      markedExerciseCount: 2,
      exerciseCount: 4,
    });
  });

  it('ignora sessão concluída, sessão de outro dia e treino que não pode mais ser aberto', () => {
    const completedEntry = buildEntry({ completed: true });
    const yesterdayEntry = buildEntry({ date: new Date(2026, 11, 25, 17, 0).toISOString() });

    expect(findOngoingWorkout([completedEntry], [buildWorkout()], TODAY)).toBeNull();
    expect(findOngoingWorkout([yesterdayEntry], [buildWorkout()], TODAY)).toBeNull();
    expect(findOngoingWorkout([buildEntry()], [buildWorkout({ active: false })], TODAY)).toBeNull();
    expect(findOngoingWorkout([buildEntry()], [], TODAY)).toBeNull();
  });

  it('com mais de uma sessão aberta hoje, escolhe a mais recente', () => {
    const morningEntry = buildEntry({ date: new Date(2026, 11, 26, 8, 0).toISOString() });
    const afternoonEntry = buildEntry({
      id: 'sessao-2',
      workout: { id: 'treino-b', name: 'Treino B' },
    });
    const assignedWorkouts = [buildWorkout(), buildWorkout({ id: 'treino-b', name: 'Treino B' })];

    expect(
      findOngoingWorkout([morningEntry, afternoonEntry], assignedWorkouts, TODAY)?.id,
    ).toBe('treino-b');
  });
});

describe('describeOngoingProgress', () => {
  const ongoingWorkout = { id: 'treino-a', name: 'Treino A' };

  it('descreve o progresso em linguagem natural', () => {
    expect(
      describeOngoingProgress({ ...ongoingWorkout, markedExerciseCount: 2, exerciseCount: 6 }),
    ).toBe('2 de 6 exercícios marcados');
    expect(
      describeOngoingProgress({ ...ongoingWorkout, markedExerciseCount: 1, exerciseCount: undefined }),
    ).toBe('1 exercício marcado');
    expect(
      describeOngoingProgress({ ...ongoingWorkout, markedExerciseCount: 0, exerciseCount: 6 }),
    ).toBe('Nenhum exercício marcado ainda');
  });
});
