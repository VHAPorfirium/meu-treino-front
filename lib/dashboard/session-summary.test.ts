import { describe, expect, it } from 'vitest';
import type { ExerciseStatus, HistoryEntry } from '@/lib/types';
import { collectSessionNotes, describeSessionResult } from './session-summary';

const exerciseLog = (status: ExerciseStatus, note: string | null = null) => ({
  id: `${status}-${note}`,
  status,
  loadUsed: null,
  setsCompleted: null,
  note,
  workoutExercise: { exercise: { name: 'squat', namePt: 'Agachamento' } },
  actualExercise: null,
});

const session = (exerciseLogs: HistoryEntry['exerciseLogs']): HistoryEntry => ({
  id: 'sessao',
  date: '2026-12-20T10:00:00.000Z',
  completed: true,
  workout: { id: 'treino-a', name: 'Pernas' },
  user: { id: 'ana', name: 'Ana Lima' },
  exerciseLogs,
});

describe('resumo de uma sessão', () => {
  it('conta só o que aconteceu, com singular e plural certos', () => {
    expect(
      describeSessionResult(
        session([exerciseLog('DONE'), exerciseLog('DONE'), exerciseLog('SKIPPED')]),
      ),
    ).toBe('2 feitos, 1 pulado');
    expect(describeSessionResult(session([]))).toBe('Nenhum exercício marcado');
  });

  it('junta as observações do aluno e ignora as vazias', () => {
    expect(
      collectSessionNotes(
        session([exerciseLog('DONE', ' Doeu o joelho '), exerciseLog('DONE', '  ')]),
      ),
    ).toEqual([{ exerciseName: 'Agachamento', text: 'Doeu o joelho' }]);
  });
});
