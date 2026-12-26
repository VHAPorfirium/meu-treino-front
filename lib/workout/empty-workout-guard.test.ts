import { describe, expect, it } from 'vitest';
import {
  canApplyProgramWorkouts,
  canSendWorkoutToTrainees,
  canStartWorkout,
} from './empty-workout-guard';

describe('treino vazio não começa, não envia, não aplica (Demanda 5)', () => {
  it('recusa começar, enviar e aplicar quando o treino tem 0 exercícios', () => {
    const start = canStartWorkout(0);
    expect(start.allowed).toBe(false);
    expect(start.reason).toContain('não tem exercícios');

    const send = canSendWorkoutToTrainees(0);
    expect(send.allowed).toBe(false);
    expect(send.reason).toContain('Adicione pelo menos um exercício');

    const applyNoWorkouts = canApplyProgramWorkouts([]);
    expect(applyNoWorkouts.allowed).toBe(false);
    expect(applyNoWorkouts.reason).toContain('Adicione pelo menos um treino');

    const applyEmptyWorkout = canApplyProgramWorkouts([
      { name: 'Treino A', exerciseCount: 0 },
    ]);
    expect(applyEmptyWorkout.allowed).toBe(false);
    expect(applyEmptyWorkout.emptyWorkoutNames).toEqual(['Treino A']);
    expect(applyEmptyWorkout.reason).toContain('Treino A');
  });

  it('libera as três ações quando há pelo menos 1 exercício', () => {
    expect(canStartWorkout(1)).toEqual({ allowed: true, reason: null });
    expect(canSendWorkoutToTrainees(1)).toEqual({ allowed: true, reason: null });
    expect(
      canApplyProgramWorkouts([{ name: 'Treino A', exerciseCount: 1 }]),
    ).toEqual({
      allowed: true,
      reason: null,
      emptyWorkoutNames: [],
    });
  });
});
