import { describe, expect, it } from 'vitest';
import type { WorkoutExerciseLog } from '@/lib/types';
import {
  resolveExerciseSetProgress,
  summarizeWorkoutProgress,
} from './set-progress';

describe('progresso de séries verdadeiro (Demanda 4)', () => {
  it('1 de 3 séries NÃO conclui o exercício e mostra progresso proporcional 1/3', () => {
    const p1 = resolveExerciseSetProgress({
      mode: 'REPS',
      prescribedSets: 3,
      completedSets: 1,
    });
    expect(p1.isAllSetsDone).toBe(false);
    expect(p1.resolvedStatus).toBe('IN_PROGRESS');
    expect(p1.progressLabel).toBe('1/3');
    expect(p1.percentage).toBe(33);

    const p2 = resolveExerciseSetProgress({
      mode: 'REPS',
      prescribedSets: 3,
      completedSets: 2,
    });
    expect(p2.isAllSetsDone).toBe(false);
    expect(p2.resolvedStatus).toBe('IN_PROGRESS');
    expect(p2.progressLabel).toBe('2/3');
    expect(p2.percentage).toBe(67);
  });

  it('3 de 3 séries conclui o exercício (DONE)', () => {
    const p3 = resolveExerciseSetProgress({
      mode: 'REPS',
      prescribedSets: 3,
      completedSets: 3,
    });
    expect(p3.isAllSetsDone).toBe(true);
    expect(p3.resolvedStatus).toBe('DONE');
    expect(p3.progressLabel).toBe('3/3');
    expect(p3.percentage).toBe(100);
  });

  it('contador da sessão NÃO avança após 1/3 séries e só avança com 3/3 séries', () => {
    const exercises = [
      { id: 'we-1', mode: 'REPS' as const, sets: 3 },
      { id: 'we-2', mode: 'REPS' as const, sets: 3 },
    ];

    const logPartial: Record<string, WorkoutExerciseLog> = {
      'we-1': {
        id: 'l1',
        workoutExerciseId: 'we-1',
        status: 'IN_PROGRESS',
        actualExerciseId: null,
        loadUsed: 40,
        setsCompleted: 1,
        totalSeconds: null,
        note: null,
        sets: [{ setNumber: 1, weight: 40, reps: 12, durationSeconds: null }],
      },
    };

    const afterOneSet = summarizeWorkoutProgress(exercises, logPartial);
    expect(afterOneSet.completedExercises).toBe(0);
    expect(afterOneSet.inProgressExercises).toBe(1);
    expect(afterOneSet.pendingExercises).toBe(2);
    expect(afterOneSet.currentExerciseId).toBe('we-1'); // permanece no exercício 1
    expect(afterOneSet.completedSets).toBe(1);
    expect(afterOneSet.prescribedSets).toBe(6);

    const logFullFirst: Record<string, WorkoutExerciseLog> = {
      'we-1': {
        id: 'l1',
        workoutExerciseId: 'we-1',
        status: 'DONE',
        actualExerciseId: null,
        loadUsed: 40,
        setsCompleted: 3,
        totalSeconds: null,
        note: null,
        sets: [
          { setNumber: 1, weight: 40, reps: 12, durationSeconds: null },
          { setNumber: 2, weight: 40, reps: 12, durationSeconds: null },
          { setNumber: 3, weight: 40, reps: 12, durationSeconds: null },
        ],
      },
    };

    const afterThreeSets = summarizeWorkoutProgress(exercises, logFullFirst);
    expect(afterThreeSets.completedExercises).toBe(1);
    expect(afterThreeSets.inProgressExercises).toBe(0);
    expect(afterThreeSets.pendingExercises).toBe(1);
    expect(afterThreeSets.currentExerciseId).toBe('we-2'); // agora avança para o exercício 2
    expect(afterThreeSets.completedSets).toBe(3);
  });
});
