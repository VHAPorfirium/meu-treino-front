'use client';

import { useCallback } from 'react';
import { linksApi, workoutsApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { buildPersonalFirstSteps } from './first-steps';
import { haveFirstStepsFinished } from './first-steps-memory';
import { usePendingFirstSteps } from './use-pending-first-steps';

/** Primeiros passos do personal. `isDecided` = já dá para saber se o guia aparece. */
export function usePersonalFirstSteps(userId: string | undefined, traineeCount: number | null) {
  const setup = useAsyncData(
    useCallback(async () => {
      // quem já concluiu não paga por estas consultas
      if (userId && haveFirstStepsFinished(userId)) return { workouts: [], pendingLinks: [] };
      const [workouts, sentLinks] = await Promise.all([workoutsApi.list(), linksApi.sent()]);
      return { workouts, pendingLinks: sentLinks.filter(({ status }) => status === 'PENDING') };
    }, [userId]),
  );
  const steps =
    setup.data && traineeCount !== null
      ? buildPersonalFirstSteps({ ...setup.data, traineeCount })
      : null;
  const { pendingSteps, hasFinished } = usePendingFirstSteps(userId, steps);

  return {
    pendingSteps,
    // se a consulta falhar, o resumo normal aparece: o guia não pode segurar a tela
    isDecided: hasFinished || pendingSteps !== null || setup.hasFailed,
  };
}
