import type { Assignee } from '@/lib/types';

export interface RecipientChanges {
  added: Assignee[];
  removed: Assignee[];
  /** Texto do botão que confirma; `null` quando não há nada para salvar. */
  actionLabel: string | null;
}

const MAXIMUM_NAMES_IN_LABEL = 2;
const firstNameOf = (person: Assignee) => person.name.split(' ')[0];

/** "Ana", "Ana e Bia" ou "3 alunos". */
export function describeRecipients(recipients: Assignee[]): string {
  if (recipients.length > MAXIMUM_NAMES_IN_LABEL) return `${recipients.length} alunos`;
  return recipients.map(firstNameOf).join(' e ');
}

/** Compara quem já recebeu o treino com quem está marcado na tela. */
export function describeRecipientChanges(
  savedRecipients: Assignee[],
  selectedRecipients: Assignee[],
): RecipientChanges {
  const savedIds = new Set(savedRecipients.map((recipient) => recipient.id));
  const selectedIds = new Set(selectedRecipients.map((recipient) => recipient.id));
  const added = selectedRecipients.filter((recipient) => !savedIds.has(recipient.id));
  const removed = savedRecipients.filter((recipient) => !selectedIds.has(recipient.id));

  return { added, removed, actionLabel: buildActionLabel(added, removed) };
}

function buildActionLabel(added: Assignee[], removed: Assignee[]): string | null {
  if (added.length > 0 && removed.length > 0) return 'Salvar destinatários';
  if (added.length > 0) return `Enviar para ${describeRecipients(added)}`;
  if (removed.length > 0) return `Tirar de ${describeRecipients(removed)}`;
  return null;
}
