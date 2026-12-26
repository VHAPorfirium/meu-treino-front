'use client';

import { useEffect, useState } from 'react';
import { areFirstStepsDone, type FirstStep } from './first-steps';
import { haveFirstStepsFinished, rememberFirstStepsFinished } from './first-steps-memory';

/**
 * Entrega os passos só enquanto falta algum; quem já concluiu não vê o guia de novo.
 * `steps: null` = ainda não dá para saber.
 */
export function usePendingFirstSteps(userId: string | undefined, steps: FirstStep[] | null) {
  const [hasFinishedBefore] = useState(() => Boolean(userId && haveFirstStepsFinished(userId)));
  const isDoneNow = steps !== null && areFirstStepsDone(steps);

  useEffect(() => {
    if (isDoneNow && userId) rememberFirstStepsFinished(userId);
  }, [isDoneNow, userId]);

  return {
    pendingSteps: hasFinishedBefore || isDoneNow ? null : steps,
    hasFinished: hasFinishedBefore || isDoneNow,
  };
}
