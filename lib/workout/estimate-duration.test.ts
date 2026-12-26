import { describe, expect, it } from 'vitest';
import { estimateWorkoutMinutes } from './estimate-duration';

const strengthExercise = { mode: 'REPS' as const, sets: 3, restSeconds: 60, durationSeconds: null };

describe('estimateWorkoutMinutes', () => {
  it('soma execução e descanso das séries e arredonda de 5 em 5 minutos', () => {
    // 6 exercícios × 3 séries × (40s + 60s) = 30 min
    expect(estimateWorkoutMinutes(Array(6).fill(strengthExercise))).toBe(30);
  });

  it('usa a duração prescrita nos exercícios por tempo', () => {
    const cardio = { mode: 'TIME' as const, sets: 1, restSeconds: null, durationSeconds: 1200 };
    expect(estimateWorkoutMinutes([cardio])).toBe(20);
  });

  it('não inventa tempo quando o personal não informou descanso nem duração', () => {
    expect(estimateWorkoutMinutes([{ ...strengthExercise, restSeconds: null }])).toBeNull();
    expect(estimateWorkoutMinutes([])).toBeNull();
  });
});
