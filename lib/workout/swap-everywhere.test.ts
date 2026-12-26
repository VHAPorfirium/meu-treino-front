import { beforeEach, describe, expect, it, vi } from 'vitest';
import { workoutsApi } from '@/lib/api/endpoints';
import { swapExerciseInWorkouts } from './swap-everywhere';

vi.mock('@/lib/api/endpoints', () => ({
  workoutsApi: { get: vi.fn(), swapExercise: vi.fn() },
}));

const exercisesByWorkout: Record<string, { id: string; exercise: { id: string } }[]> = {
  costas: [
    { id: 'item-1', exercise: { id: 'remada-do-rafa' } },
    { id: 'item-2', exercise: { id: 'puxada' } },
  ],
  'full-body': [
    { id: 'item-3', exercise: { id: 'remada-do-rafa' } },
    { id: 'item-4', exercise: { id: 'remada-do-rafa' } },
  ],
};

describe('trocar o exercício em todos os treinos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(workoutsApi.get).mockImplementation(
      async (workoutId) => ({ exercises: exercisesByWorkout[workoutId] }) as never,
    );
  });

  it('troca só os itens com ele, inclusive repetidos no mesmo treino', async () => {
    await swapExerciseInWorkouts(['costas', 'full-body'], 'remada-do-rafa', 'remada-curvada');
    expect(vi.mocked(workoutsApi.swapExercise).mock.calls).toEqual([
      ['costas', 'item-1', 'remada-curvada'],
      ['full-body', 'item-3', 'remada-curvada'],
      ['full-body', 'item-4', 'remada-curvada'],
    ]);
  });

  it('para no primeiro erro, para a tela dizer o que falta', async () => {
    vi.mocked(workoutsApi.swapExercise).mockRejectedValueOnce(new Error('sem conexão'));
    await expect(
      swapExerciseInWorkouts(['costas', 'full-body'], 'remada-do-rafa', 'remada-curvada'),
    ).rejects.toThrow('sem conexão');
    expect(workoutsApi.swapExercise).toHaveBeenCalledTimes(1);
  });
});
