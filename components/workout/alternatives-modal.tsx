'use client';

import { useCallback } from 'react';
import { equipamentoExercicio, nomeExercicio } from '@/lib/exercicios/modo';
import type { AlternativeExercise } from '@/lib/types';
import { exercisesApi } from '@/lib/api/endpoints';
import { triggerHaptic } from '@/lib/haptics';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { ExerciseThumb } from '@/components/exercises/exercise-thumb';
import { NavIcon } from '@/components/ui/nav-icons';

export function AlternativesModal({
  exerciseId,
  exerciseName,
  onPick,
  onClose,
}: {
  exerciseId: string;
  exerciseName: string;
  onPick: (alt: AlternativeExercise) => void;
  onClose: () => void;
}) {
  const loadAlternatives = useCallback(() => exercisesApi.alternatives(exerciseId), [exerciseId]);
  const alternatives = useAsyncData(loadAlternatives);
  useModalDismiss(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trocar exercício"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm transition-opacity"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerHaptic('light');
          onClose();
        }
      }}
    >
      <div className="flex max-h-[85dvh] w-full max-w-[440px] flex-col rounded-t-3xl border-t border-line bg-paper p-5 pb-[calc(env(safe-area-inset-bottom,0px)+20px)] shadow-2xl">
        {/* Barra de arrasto (drag handle) */}
        <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-line3" />

        <div className="mb-3 flex shrink-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-tight">
              Trocar exercício
            </h2>
            <p className="mt-0.5 text-xs text-muted2">
              Substituir <span className="font-bold text-ink">{exerciseName}</span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-chip text-muted"
          >
            <NavIcon name="close" />
          </button>
        </div>

        <div className="overflow-y-auto space-y-2.5 pr-0.5">
          <AsyncContent resource={alternatives} errorTitle="Não deu para carregar as alternativas">
            {(loadedAlternatives) => loadedAlternatives.length === 0 ? (
              <EmptyState icon="search" title="Nenhuma alternativa para este exercício">
                Se não der para fazer, pule o exercício e conte o motivo ao seu personal.
              </EmptyState>
            ) : loadedAlternatives.map((alt) => (
            <button
              key={alt.id}
              onClick={() => {
                triggerHaptic('medium');
                onPick(alt);
              }}
              className="flex w-full items-center gap-3.5 rounded-2xl border border-line bg-card p-3 text-left transition active:scale-[0.98]"
            >
              <ExerciseThumb url={alt.thumbnailUrl} className="h-14 w-14 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-extrabold leading-tight text-ink">
                  {nomeExercicio(alt)}
                </p>
                <p className="mt-1 text-xs font-semibold text-muted2">
                  {equipamentoExercicio(alt)}
                </p>
              </div>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-replace-bg text-replace">
                <NavIcon name="switch" />
              </span>
            </button>
          ))}
          </AsyncContent>
        </div>
      </div>
    </div>
  );
}
