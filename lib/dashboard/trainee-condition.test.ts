import { describe, expect, it } from 'vitest';
import type { AttentionItem, HistoryEntry } from '@/lib/types';
import { describeTraineeCondition } from './trainee-condition';

const session = (completed: boolean, daysAgo: number): HistoryEntry => ({
  id: `sessao-${daysAgo}`,
  date: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString(),
  completed,
  workout: { id: 'treino-a', name: 'Pernas' },
  user: { id: 'ana', name: 'Ana Lima' },
  exerciseLogs: [],
});

const attention = (kind: AttentionItem['kind'], description: string): AttentionItem => ({
  userId: 'ana',
  userName: 'Ana Lima',
  kind,
  description,
  daysWithoutTraining: null,
});

describe('describeTraineeCondition', () => {
  it('em dia: diz quando treinou e não inventa alerta', () => {
    expect(
      describeTraineeCondition({
        attentionItems: [],
        recentSessions: [session(true, 1)],
        activeWorkoutCount: 3,
      }),
    ).toEqual({ headline: 'Último treino: ontem', alerts: [] });
  });

  it('sessão em aberto não conta como último treino', () => {
    const condition = describeTraineeCondition({
      attentionItems: [],
      recentSessions: [session(false, 0), session(true, 1)],
      activeWorkoutCount: 1,
    });
    expect(condition.headline).toBe('Último treino: ontem');
  });

  it('cada alerta leva à ação que resolve', () => {
    const condition = describeTraineeCondition({
      attentionItems: [
        attention('inactive', 'Sem treinar há 6 dias'),
        attention('skipping', 'Pulou Agachamento 4×'),
      ],
      recentSessions: [session(true, 6)],
      activeWorkoutCount: 2,
    });
    expect(condition.alerts).toEqual([
      { text: 'Sem treinar há 6 dias', action: 'write_note' },
      { text: 'Pulou Agachamento 4×', action: 'review_workouts' },
    ]);
  });

  it('sem treino ativo, o próximo passo é enviar um, e não cobrar o aluno', () => {
    const condition = describeTraineeCondition({
      attentionItems: [attention('inactive', 'Ainda não concluiu nenhum treino')],
      recentSessions: [],
      activeWorkoutCount: 0,
    });
    expect(condition.alerts).toEqual([{ text: 'Está sem treino ativo', action: 'send_workout' }]);
  });

  it('não repete no título o que o alerta já diz', () => {
    const condition = describeTraineeCondition({
      attentionItems: [attention('inactive', 'Ainda não concluiu nenhum treino')],
      recentSessions: [],
      activeWorkoutCount: 1,
    });
    expect(condition.headline).toBeNull();
    expect(condition.alerts).toHaveLength(1);
  });
});
