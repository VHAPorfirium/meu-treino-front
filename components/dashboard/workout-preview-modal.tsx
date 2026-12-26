'use client';

import { type ReactNode, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { WorkoutDetail } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { type AsyncResource, useAsyncData } from '@/lib/hooks/use-async-data';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { longWeekdayLabel } from '@/lib/trainee/workout-history';
import { AsyncContent } from '@/components/ui/async-content';
import { NavIcon } from '@/components/ui/nav-icons';
import { WorkoutPreview } from '@/components/workout/workout-preview';

/** Prévia do treino na largura de um celular, sem trocar de conta. */
export function WorkoutPreviewModal({
  workout,
  actions,
  onClose,
}: {
  workout: AsyncResource<WorkoutDetail>;
  /** O que dá para fazer depois de conferir (enviar). */
  actions?: ReactNode;
  onClose: () => void;
}) {
  useModalDismiss(onClose);

  // fora da árvore da tela: aqui dentro, margens e áreas fixas em volta deslocariam a janela
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Como o aluno vê"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 md:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-[94dvh] w-full max-w-[420px] flex-col overflow-hidden rounded-t-3xl bg-card md:h-[88dvh] md:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-extrabold leading-tight">Como o aluno vê</h2>
            <p className="mt-0.5 text-[13px] font-semibold text-muted">
              {describeSchedule(workout.data)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar prévia"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink"
          >
            <NavIcon name="close" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-paper">
          {workout.data ? (
            <WorkoutPreview workout={workout.data} />
          ) : (
            <div className="p-5">
              <AsyncContent resource={workout} errorTitle="Não deu para carregar a prévia">
                {() => null}
              </AsyncContent>
            </div>
          )}
        </div>

        <div className="space-y-2.5 border-t border-line p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
          <p className="text-[13px] font-semibold text-muted">
            A carga da última vez aparece no app de cada aluno, quando ele já tiver feito o
            exercício.
          </p>
          {actions}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A mesma prévia para quem só tem o id do treino (ficha do aluno, programa). */
export function WorkoutPreviewById({
  workoutId,
  onClose,
}: {
  workoutId: string;
  onClose: () => void;
}) {
  const workout = useAsyncData(useCallback(() => workoutsApi.get(workoutId), [workoutId]));
  return <WorkoutPreviewModal workout={workout} onClose={onClose} />;
}

function describeSchedule(workout: WorkoutDetail | null): string {
  if (!workout) return 'Carregando o treino';
  return workout.dayOfWeek === null
    ? 'Sem dia marcado, fica na lista de treinos'
    : `Treino de ${longWeekdayLabel(workout.dayOfWeek)}`;
}
