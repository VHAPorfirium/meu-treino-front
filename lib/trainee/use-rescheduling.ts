'use client';

import { useState } from 'react';
import type { Reschedule } from '@/lib/types';
import type { WorkoutToReschedule } from '@/components/trainee/reschedule-sheet';
import { ApiError } from '@/lib/api/client';
import { reschedulesApi } from '@/lib/api/endpoints';
import { describeDay, describeMove } from './schedule';

interface RescheduleFeedback {
  tone: 'success' | 'error';
  message: string;
}

/** Remarcar e desfazer: qual treino está sendo remarcado e o aviso do que mudou. */
export function useRescheduling(onChanged?: () => Promise<void>) {
  const [workoutToReschedule, setWorkoutToReschedule] = useState<WorkoutToReschedule | null>(null);
  const [feedback, setFeedback] = useState<RescheduleFeedback | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);

  async function finish(message: string) {
    setWorkoutToReschedule(null);
    setFeedback({ tone: 'success', message });
    await onChanged?.();
  }

  const confirmReschedule = (workoutName: string, reschedule: Reschedule) =>
    finish(`${workoutName} foi remarcado ${describeMove(reschedule)}.`);

  async function undo(workoutName: string, reschedule: Reschedule) {
    if (isUndoing) return;
    setIsUndoing(true);
    try {
      await reschedulesApi.undo(reschedule.id);
      await finish(`${workoutName} voltou para ${describeDay(reschedule.originalDayKey)}.`);
    } catch (error) {
      setWorkoutToReschedule(null);
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiError ? error.message : 'Sem conexão. Nada mudou, tente de novo.',
      });
    } finally {
      setIsUndoing(false);
    }
  }

  return {
    workoutToReschedule,
    openSheet: (workout: WorkoutToReschedule) => {
      setFeedback(null);
      setWorkoutToReschedule(workout);
    },
    closeSheet: () => setWorkoutToReschedule(null),
    confirmReschedule,
    undo,
    isUndoing,
    feedback,
    dismissFeedback: () => setFeedback(null),
  };
}
