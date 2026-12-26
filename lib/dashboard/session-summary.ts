import type { ExerciseStatus, HistoryEntry } from '@/lib/types';
import { nomeExercicio } from '@/lib/exercicios/modo';

export interface SessionNote {
  exerciseName: string;
  text: string;
}

const countByStatus = (session: HistoryEntry, status: ExerciseStatus) =>
  session.exerciseLogs.filter((exerciseLog) => exerciseLog.status === status).length;

/** "4 feitos, 1 pulado, 1 trocado" — só o que aconteceu. */
export function describeSessionResult(session: HistoryEntry): string {
  const results = [
    { count: countByStatus(session, 'DONE'), singular: 'feito', plural: 'feitos' },
    { count: countByStatus(session, 'SKIPPED'), singular: 'pulado', plural: 'pulados' },
    { count: countByStatus(session, 'REPLACED'), singular: 'trocado', plural: 'trocados' },
  ];
  const description = results
    .filter(({ count }) => count > 0)
    .map(({ count, singular, plural }) => `${count} ${count === 1 ? singular : plural}`)
    .join(', ');
  return description || 'Nenhum exercício marcado';
}

/** O que o aluno escreveu durante a sessão. */
export function collectSessionNotes(session: HistoryEntry): SessionNote[] {
  return session.exerciseLogs.flatMap(({ note, workoutExercise }) =>
    note?.trim()
      ? [{ exerciseName: nomeExercicio(workoutExercise.exercise), text: note.trim() }]
      : [],
  );
}
