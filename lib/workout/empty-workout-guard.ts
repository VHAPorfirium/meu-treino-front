export interface EmptyWorkoutGuardResult {
  allowed: boolean;
  reason: string | null;
}

export interface ProgramApplyGuardResult extends EmptyWorkoutGuardResult {
  emptyWorkoutNames: string[];
}

/** Regra 1: aluno não pode começar um treino com 0 exercícios. */
export function canStartWorkout(exerciseCount: number): EmptyWorkoutGuardResult {
  if (exerciseCount < 1) {
    return {
      allowed: false,
      reason:
        'Este treino ainda não tem exercícios. Peça ao seu personal para adicionar pelo menos um exercício antes de começar.',
    };
  }
  return { allowed: true, reason: null };
}

/** Regra 2: personal não pode enviar um treino com 0 exercícios para alunos. */
export function canSendWorkoutToTrainees(
  exerciseCount: number,
): EmptyWorkoutGuardResult {
  if (exerciseCount < 1) {
    return {
      allowed: false,
      reason:
        'Adicione pelo menos um exercício antes de enviar este treino para um aluno.',
    };
  }
  return { allowed: true, reason: null };
}

/** Regra 3: modelo/programa sem treinos ou com algum treino de 0 exercícios não pode ser aplicado a alunos. */
export function canApplyProgramWorkouts(
  workouts: { name: string; exerciseCount: number }[],
): ProgramApplyGuardResult {
  if (workouts.length === 0) {
    return {
      allowed: false,
      reason:
        'Adicione pelo menos um treino com exercícios antes de aplicar este programa a alunos.',
      emptyWorkoutNames: [],
    };
  }
  const emptyWorkoutNames = workouts
    .filter((w) => w.exerciseCount < 1)
    .map((w) => w.name);
  if (emptyWorkoutNames.length > 0) {
    return {
      allowed: false,
      reason: `Não é possível aplicar treino sem exercícios (${emptyWorkoutNames.join(', ')}). Adicione pelo menos um exercício antes de aplicar a alunos.`,
      emptyWorkoutNames,
    };
  }
  return { allowed: true, reason: null, emptyWorkoutNames: [] };
}
