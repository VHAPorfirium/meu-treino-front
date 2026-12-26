'use client';

import { useEffect, useState } from 'react';
import type { Assignee, WorkoutDetail } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { describeRecipientChanges } from './recipient-changes';

export type WorkoutRecipients = ReturnType<typeof useWorkoutRecipients>;

/**
 * Quem vai receber o treino. Marcar um aluno só prepara o envio: nada chega ao
 * aplicativo dele antes de `send`, para dar tempo de ver a prévia.
 */
export function useWorkoutRecipients({
  workout,
  suggestedRecipient,
  onSent,
}: {
  workout: WorkoutDetail;
  /** Aluno que já vem marcado (quando o treino foi aberto a partir da ficha dele). */
  suggestedRecipient: Assignee | null;
  onSent: (recipients: Assignee[]) => void;
}) {
  const savedRecipients = workout.assignees;
  const savedKey = savedRecipients.map((recipient) => recipient.id).join();
  const [selectedRecipients, setSelectedRecipients] = useState(savedRecipients);
  const [lastSent, setLastSent] = useState<Assignee[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // `savedKey` muda só quando a lista salva muda; editar exercícios não desmarca ninguém
  useEffect(() => {
    const isSuggestionMissing =
      suggestedRecipient && !savedRecipients.some(({ id }) => id === suggestedRecipient.id);
    setSelectedRecipients(
      isSuggestionMissing ? [...savedRecipients, suggestedRecipient] : savedRecipients,
    );
  }, [workout.id, savedKey, suggestedRecipient?.id]);

  const changes = describeRecipientChanges(savedRecipients, selectedRecipients);

  function toggle(recipient: Assignee) {
    setErrorMessage(null);
    setLastSent([]);
    setSelectedRecipients((currentRecipients) =>
      currentRecipients.some(({ id }) => id === recipient.id)
        ? currentRecipients.filter(({ id }) => id !== recipient.id)
        : [...currentRecipients, recipient],
    );
  }

  async function send() {
    setIsSending(true);
    setErrorMessage(null);
    try {
      const { assignees } = await workoutsApi.setAssignees(
        workout.id,
        selectedRecipients.map(({ id }) => id),
      );
      setLastSent(changes.added);
      onSent(assignees);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não deu para enviar. Tente de novo.',
      );
    } finally {
      setIsSending(false);
    }
  }

  return { selectedRecipients, changes, lastSent, isSending, errorMessage, toggle, send };
}
