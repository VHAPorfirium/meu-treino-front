'use client';

import { useState } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { useCopyWithFeedback } from '@/lib/hooks/use-copy-with-feedback';
import { buildTraineeFirstSteps } from '@/lib/onboarding/first-steps';
import { FirstStepsCard } from './first-steps-card';

const FEEDBACK_IN_MILLISECONDS = 2500;
const CHECK_LABEL = 'Ver se já chegou';

/** Tela Hoje de quem ainda não tem treino: o que fazer até o primeiro chegar. */
export function TraineeFirstSteps({
  username,
  currentLink,
  pendingLink,
  inviteElementId,
  onCheckWorkouts,
}: {
  username: string;
  currentLink: TrainerTraineeLink | null;
  pendingLink: TrainerTraineeLink | undefined;
  /** Onde está o convite nesta tela, para levar a pessoa até ele. */
  inviteElementId: string;
  onCheckWorkouts: () => Promise<void>;
}) {
  const { label: copyUsernameLabel, copy } = useCopyWithFeedback(`@${username}`, 'Copiar apelido');
  const [checkWorkoutsLabel, setCheckWorkoutsLabel] = useState(CHECK_LABEL);

  // se o treino chegou, a tela troca este guia pelo treino; se não, o botão conta
  async function checkWorkouts() {
    setCheckWorkoutsLabel('Procurando…');
    await onCheckWorkouts();
    setCheckWorkoutsLabel('Ainda não chegou');
    setTimeout(() => setCheckWorkoutsLabel(CHECK_LABEL), FEEDBACK_IN_MILLISECONDS);
  }

  return (
    <FirstStepsCard
      title="Comece por aqui"
      steps={buildTraineeFirstSteps({
        username,
        trainerName: currentLink ? (currentLink.trainer?.name ?? 'seu personal') : null,
        inviterName: pendingLink ? (pendingLink.trainer?.name ?? 'Um personal') : null,
        copyUsernameLabel,
        checkWorkoutsLabel,
        onCopyUsername: () => void copy(),
        onSeeInvite: () =>
          document
            .getElementById(inviteElementId)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
        onCheckWorkouts: () => void checkWorkouts(),
      })}
    />
  );
}
