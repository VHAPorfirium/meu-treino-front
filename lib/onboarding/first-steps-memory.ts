/**
 * Lembra neste aparelho quem já concluiu os primeiros passos, para o guia não
 * voltar se depois a pessoa ficar sem alunos ou sem treinos.
 */
const FINISHED_KEY_PREFIX = 'ritmo:primeiros-passos-concluidos:';

export function haveFirstStepsFinished(userId: string): boolean {
  try {
    return window.localStorage.getItem(FINISHED_KEY_PREFIX + userId) === '1';
  } catch {
    return false;
  }
}

export function rememberFirstStepsFinished(userId: string): void {
  try {
    window.localStorage.setItem(FINISHED_KEY_PREFIX + userId, '1');
  } catch {
    /* armazenamento indisponível: os dados da pessoa ainda dizem o que já foi feito */
  }
}
