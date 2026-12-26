'use client';

import { useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Reschedule, RescheduleOccurrence, RescheduleTargetDay } from '@/lib/types';
import { ApiError } from '@/lib/api/client';
import { reschedulesApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { pickOccurrence } from '@/lib/trainee/pick-occurrence';
import {
  describeDay,
  describeMove,
  describeOnWeekday,
  describeUpcomingDay,
} from '@/lib/trainee/schedule';
import { toLocalDayKey } from '@/lib/trainee/workout-history';
import { AsyncContent } from '@/components/ui/async-content';
import { FormError } from '@/components/ui/form-field';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState } from '@/components/ui/screen-states';

export interface WorkoutToReschedule {
  id: string;
  name: string;
  /** Vez do treino que já vem escolhida, quando há mais de uma. */
  originalDayKey?: string;
}

/** Escolher outro dia para uma vez do treino. A rotina da semana não muda. */
export function RescheduleSheet({
  workout,
  onClose,
  onRescheduled,
  onUndo,
}: {
  workout: WorkoutToReschedule;
  onClose: () => void;
  onRescheduled: (reschedule: Reschedule) => void;
  onUndo: (reschedule: Reschedule) => void;
}) {
  const options = useAsyncData(useCallback(() => reschedulesApi.options(workout.id), [workout.id]));
  useModalDismiss(onClose);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Remarcar treino"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-[440px] flex-col rounded-t-3xl bg-paper">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h2 className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-ink">
              Remarcar treino
            </h2>
            <p className="mt-0.5 break-words text-[15px] font-semibold text-muted">
              {workout.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink"
          >
            <NavIcon name="close" />
          </button>
        </div>
        <AsyncContent resource={options} errorTitle="Não deu para carregar os dias">
          {({ occurrences }) =>
            occurrences.length === 0 ? (
              <div className="px-5 pb-8">
                <EmptyState
                  title="Nada para remarcar agora"
                  action={{ label: 'Entendi', onClick: onClose }}
                  isInline
                >
                  Você já começou ou fez este treino. Dá para remarcar a próxima vez quando faltar
                  menos de uma semana.
                </EmptyState>
              </div>
            ) : (
              <RescheduleForm
                workout={workout}
                occurrences={occurrences}
                onRescheduled={onRescheduled}
                onUndo={onUndo}
              />
            )
          }
        </AsyncContent>
      </div>
    </div>,
    document.body,
  );
}

function RescheduleForm({
  workout,
  occurrences,
  onRescheduled,
  onUndo,
}: {
  workout: WorkoutToReschedule;
  occurrences: RescheduleOccurrence[];
  onRescheduled: (reschedule: Reschedule) => void;
  onUndo: (reschedule: Reschedule) => void;
}) {
  const [occurrence, setOccurrence] = useState(() =>
    pickOccurrence(occurrences, workout.originalDayKey),
  );
  const [chosenDayKey, setChosenDayKey] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { originalDayKey, scheduledDayKey, rescheduleId, targetDays } = occurrence;

  function chooseOccurrence(chosenOccurrence: RescheduleOccurrence) {
    setOccurrence(chosenOccurrence);
    setChosenDayKey(null);
    setErrorMessage(null);
  }

  async function confirm() {
    if (!chosenDayKey || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      onRescheduled(
        await reschedulesApi.save({
          workoutId: workout.id,
          originalDayKey,
          scheduledDayKey: chosenDayKey,
        }),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Sem conexão. O treino continua no dia de antes, tente de novo.',
      );
      setIsSaving(false);
    }
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-4">
        {occurrences.length > 1 && (
          <fieldset>
            <legend className="mb-2 text-[15px] font-extrabold text-ink">Qual treino?</legend>
            <div className="grid grid-cols-2 gap-2">
              {occurrences.map((option) => (
                <OccurrenceOption
                  key={option.originalDayKey}
                  occurrence={option}
                  isChosen={option.originalDayKey === originalDayKey}
                  onChoose={() => chooseOccurrence(option)}
                />
              ))}
            </div>
          </fieldset>
        )}

        {rescheduleId && (
          <div className="rounded-2xl bg-chip px-4 py-3">
            <p className="text-[15px] font-semibold text-ink">
              Já remarcado {describeMove(occurrence)}.
            </p>
            <button
              type="button"
              onClick={() =>
                onUndo({
                  id: rescheduleId,
                  workoutId: workout.id,
                  originalDayKey,
                  scheduledDayKey,
                })
              }
              className="min-h-[44px] text-[15px] font-extrabold text-ink underline underline-offset-4"
            >
              Voltar para {describeDay(originalDayKey)}
            </button>
          </div>
        )}

        {targetDays.length > 0 && (
          <fieldset>
            <legend className="mb-2 text-[15px] font-extrabold text-ink">Fazer em que dia?</legend>
            <div className="space-y-2">
              {targetDays.map((targetDay) => (
                <TargetDayOption
                  key={targetDay.dayKey}
                  targetDay={targetDay}
                  isChosen={targetDay.dayKey === chosenDayKey}
                  onChoose={() => setChosenDayKey(targetDay.dayKey)}
                />
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div className="space-y-3 border-t border-line px-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] pt-4">
        <FormError>{errorMessage}</FormError>
        <p className="text-sm font-medium text-muted">
          Só muda desta vez. Nas próximas semanas continua {describeOnWeekday(originalDayKey)}.
        </p>
        <button
          type="button"
          disabled={!chosenDayKey || isSaving}
          onClick={() => void confirm()}
          className="min-h-[56px] w-full rounded-2xl bg-brand px-4 text-[17px] font-extrabold text-white transition active:scale-[.98] disabled:opacity-50"
        >
          {isSaving
            ? 'Remarcando…'
            : chosenDayKey
              ? `Remarcar para ${describeUpcomingDay(chosenDayKey)}`
              : 'Escolha um dia'}
        </button>
      </div>
    </>
  );
}

function OccurrenceOption({
  occurrence,
  isChosen,
  onChoose,
}: {
  occurrence: RescheduleOccurrence;
  isChosen: boolean;
  onChoose: () => void;
}) {
  const { originalDayKey, scheduledDayKey, rescheduleId } = occurrence;
  const hasPassed = scheduledDayKey < toLocalDayKey(new Date());
  const status = [rescheduleId && 'remarcado', hasPassed && 'já passou'].filter(Boolean).join(', ');

  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      className={`min-h-[56px] rounded-2xl border-2 bg-card px-3.5 py-2 text-left ${
        isChosen ? 'border-brand' : 'border-line'
      }`}
    >
      <span className="block text-[15px] font-extrabold text-ink first-letter:uppercase">
        {describeUpcomingDay(originalDayKey)}
      </span>
      {status && <span className="block text-[13px] font-semibold text-muted">{status}</span>}
    </button>
  );
}

function TargetDayOption({
  targetDay: { dayKey, otherWorkoutNames },
  isChosen,
  onChoose,
}: {
  targetDay: RescheduleTargetDay;
  isChosen: boolean;
  onChoose: () => void;
}) {
  const nearbyLabel = describeUpcomingDay(dayKey);
  const fullLabel = describeDay(dayKey);

  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      className={`flex min-h-[56px] w-full items-center gap-3 rounded-2xl border-2 bg-card px-4 py-2 text-left transition ${
        isChosen ? 'border-brand' : 'border-line'
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold text-ink first-letter:uppercase">
          {nearbyLabel === fullLabel ? fullLabel : `${nearbyLabel}, ${fullLabel}`}
        </span>
        {otherWorkoutNames.length > 0 && (
          <span className="block text-sm font-semibold text-muted">
            Você já tem {otherWorkoutNames.join(' e ')} nesse dia
          </span>
        )}
      </span>
      {isChosen && (
        <NavIcon name="check" className="h-5 w-5 shrink-0 text-brand-ink" strokeWidth={3} />
      )}
    </button>
  );
}
