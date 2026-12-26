'use client';

import { useCallback, useEffect, useState } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { linksApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useCurrentTrainer } from './current-trainer';

type AcceptedLink = Awaited<ReturnType<typeof linksApi.accept>>;

export interface TrainerLinkFeedback {
  kind: 'success' | 'error';
  message: string;
}

/** " 2 treinos e seu programa ativo foram portados para o novo personal." ou "". */
function describePortedContent(acceptedLink: AcceptedLink): string {
  const { portedWorkoutsCount, portedProgram } = acceptedLink;
  const portedParts = [
    portedWorkoutsCount > 0
      ? `${portedWorkoutsCount} treino${portedWorkoutsCount > 1 ? 's' : ''}`
      : '',
    portedProgram ? 'seu programa ativo' : '',
  ].filter(Boolean);
  if (portedParts.length === 0) return '';
  const isPlural = portedWorkoutsCount > 1 || portedParts.length > 1;
  return ` ${portedParts.join(' e ')} ${
    isPlural ? 'foram portados' : 'foi portado'
  } para o novo personal.`;
}

/** Vínculo do aluno com o personal: convites pendentes, vínculo atual e as ações sobre eles. */
export function useTrainerLinks({ onLinkAccepted }: { onLinkAccepted: () => void }) {
  const [pendingLinks, setPendingLinks] = useState<TrainerTraineeLink[]>([]);
  const [arePendingLinksLoaded, setArePendingLinksLoaded] = useState(false);
  const currentTrainer = useCurrentTrainer();
  const [busyLinkId, setBusyLinkId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<TrainerLinkFeedback | null>(null);

  const reloadPendingLinks = useCallback(() => {
    linksApi
      .pending()
      .then(setPendingLinks)
      .catch(() => {})
      .finally(() => setArePendingLinksLoaded(true));
  }, []);

  useEffect(reloadPendingLinks, [reloadPendingLinks]);

  /** Executa a ação do vínculo; devolve `true` quando deu certo. */
  async function runLinkAction(
    link: TrainerTraineeLink,
    action: () => Promise<string>,
    fallbackErrorMessage: string,
  ): Promise<boolean> {
    setBusyLinkId(link.id);
    setFeedback(null);
    try {
      setFeedback({ kind: 'success', message: await action() });
      reloadPendingLinks();
      void currentTrainer.reload();
      return true;
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: error instanceof ApiError ? error.message : fallbackErrorMessage,
      });
      return false;
    } finally {
      setBusyLinkId(null);
    }
  }

  async function acceptLink(link: TrainerTraineeLink) {
    const wasAccepted = await runLinkAction(
      link,
      async () => {
        const acceptedLink = await linksApi.accept(link.id);
        const trainerName = link.trainer?.name ?? 'seu novo personal';
        return `Vínculo confirmado com ${trainerName}!${describePortedContent(acceptedLink)}`;
      },
      'Não foi possível aceitar o convite.',
    );
    if (wasAccepted) onLinkAccepted();
  }

  function rejectLink(link: TrainerTraineeLink) {
    return runLinkAction(
      link,
      async () => {
        await linksApi.reject(link.id);
        return `Convite de ${link.trainer?.name ?? 'personal'} recusado.`;
      },
      'Não foi possível recusar o convite.',
    );
  }

  function endLink(link: TrainerTraineeLink) {
    return runLinkAction(
      link,
      async () => {
        await linksApi.end(link.id);
        return 'Vínculo encerrado. Seus treinos, histórico e fotos continuam salvos com você.';
      },
      'Não foi possível encerrar o vínculo.',
    );
  }

  return {
    pendingLinks,
    arePendingLinksLoaded,
    currentLink: currentTrainer.link,
    isCurrentLinkLoaded: currentTrainer.isLoaded,
    hasCurrentLinkFailed: !currentTrainer.isLoaded && !currentTrainer.isLoading,
    reloadCurrentLink: currentTrainer.reload,
    busyLinkId,
    feedback,
    dismissFeedback: () => setFeedback(null),
    acceptLink,
    rejectLink,
    endLink,
  };
}
