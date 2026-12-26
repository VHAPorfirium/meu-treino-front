import type { useRescheduling } from '@/lib/trainee/use-rescheduling';
import { Notice } from '@/components/ui/screen-states';
import { RescheduleSheet } from './reschedule-sheet';

/** Aviso do que mudou e a janela de escolher o dia, iguais em toda tela que remarca. */
export function ReschedulingLayer({
  rescheduling,
}: {
  rescheduling: ReturnType<typeof useRescheduling>;
}) {
  const { workoutToReschedule, feedback } = rescheduling;
  return (
    <>
      {feedback && (
        <Notice tone={feedback.tone} onDismiss={rescheduling.dismissFeedback}>
          {feedback.message}
        </Notice>
      )}
      {workoutToReschedule && (
        <RescheduleSheet
          workout={workoutToReschedule}
          onClose={rescheduling.closeSheet}
          onRescheduled={(reschedule) =>
            void rescheduling.confirmReschedule(workoutToReschedule.name, reschedule)
          }
          onUndo={(reschedule) => void rescheduling.undo(workoutToReschedule.name, reschedule)}
        />
      )}
    </>
  );
}
