/** Endereços do dashboard do personal que uma tela usa para levar à outra. */

export type ProfileSection =
  'workouts' | 'notes' | 'evolution' | 'history' | 'photos' | 'achievements';

/** Ficha do aluno; com `section`, já abre na parte pedida. */
export function traineeProfileHref(traineeId: string, section?: ProfileSection): string {
  return `/dashboard/alunos?aluno=${traineeId}${section ? `&aba=${section}` : ''}`;
}

/** Começa um treino novo; com `traineeId`, ele já vem escolhido como destinatário. */
export function newWorkoutHref(traineeId?: string): string {
  return `/dashboard/treinos?novo=1${traineeId ? `&para=${traineeId}` : ''}`;
}

/** Abre a tela de alunos já no painel pedido. */
export const newTraineeHref = '/dashboard/alunos?novo=aluno';
export const inviteTraineeHref = '/dashboard/alunos?novo=convite';
export const broadcastNoteHref = '/dashboard/alunos?novo=recado';

export function workoutHref(workoutId: string): string {
  return `/dashboard/treinos?treino=${workoutId}`;
}

/** Escolher um programa para um aluno. */
export function programsForTraineeHref(traineeId: string): string {
  return `/dashboard/programas?para=${traineeId}`;
}
