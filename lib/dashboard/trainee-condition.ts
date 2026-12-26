import type { AttentionItem, HistoryEntry } from '@/lib/types';
import { describeLastCompletion } from '@/lib/trainee/workout-history';

/** O que o personal pode fazer a respeito de um alerta. */
export type ConditionAction = 'send_workout' | 'write_note' | 'review_workouts';

export interface TraineeAlert {
  text: string;
  action: ConditionAction;
}

export interface TraineeCondition {
  /** Resposta curta para "como está?"; `null` quando um alerta já diz a mesma coisa. */
  headline: string | null;
  alerts: TraineeAlert[];
}

const ACTION_BY_ALERT_KIND: Record<AttentionItem['kind'], ConditionAction> = {
  inactive: 'write_note',
  skipping: 'review_workouts',
};

/** Como o aluno está e o que precisa de atenção, a partir do que a API já informa. */
export function describeTraineeCondition({
  attentionItems,
  recentSessions,
  activeWorkoutCount,
}: {
  /** Alertas só deste aluno. */
  attentionItems: AttentionItem[];
  recentSessions: HistoryEntry[];
  activeWorkoutCount: number;
}): TraineeCondition {
  const lastCompletedSession = recentSessions.find((session) => session.completed);
  const headline = lastCompletedSession
    ? `Último treino: ${describeLastCompletion(new Date(lastCompletedSession.date))}`
    : 'Ainda não concluiu nenhum treino';

  // sem treino para fazer, "não treinou" não é problema do aluno: o próximo passo é enviar
  if (activeWorkoutCount === 0) {
    return { headline, alerts: [{ text: 'Está sem treino ativo', action: 'send_workout' }] };
  }

  const alerts = attentionItems.map(({ kind, description }) => ({
    text: description,
    action: ACTION_BY_ALERT_KIND[kind],
  }));
  return { headline: alerts.some(({ text }) => text === headline) ? null : headline, alerts };
}
