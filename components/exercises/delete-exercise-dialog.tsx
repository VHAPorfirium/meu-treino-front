'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import type { Exercise } from '@/lib/types';
import { exercisesApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { nomeExercicio } from '@/lib/exercicios/modo';
import { workoutHref } from '@/lib/navigation/dashboard-links';
import { swapExerciseInWorkouts } from '@/lib/workout/swap-everywhere';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { FormError } from '@/components/ui/form-field';
import { NavIcon } from '@/components/ui/nav-icons';
import { StateActionButton } from '@/components/ui/screen-states';
import { SheetDialog } from '@/components/ui/sheet-dialog';
import { SwapExerciseDialog } from './swap-exercise-dialog';

/** Exclui um exercício próprio. Se ele está em algum treino, mostra onde e troca antes. */
export function DeleteExerciseDialog({
  exercise,
  onDeleted,
  onClose,
}: {
  exercise: Exercise;
  onDeleted: () => void;
  onClose: () => void;
}) {
  const name = nomeExercicio(exercise);
  const workoutsUsing = useAsyncData(
    useCallback(() => exercisesApi.workoutsUsing(exercise.id), [exercise.id]),
  );
  const workouts = workoutsUsing.data ?? [];
  const [replacementName, setReplacementName] = useState<string | null>(null);
  const [isChoosingReplacement, setIsChoosingReplacement] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function swapEverywhere(newExercise: Exercise) {
    try {
      await swapExerciseInWorkouts(
        workouts.map(({ id }) => id),
        exercise.id,
        newExercise.id,
      );
      setReplacementName(nomeExercicio(newExercise));
      setIsChoosingReplacement(false);
    } finally {
      // se parou no meio, a lista mostra só os treinos que ainda faltam
      await workoutsUsing.reload();
    }
  }

  async function deleteExercise() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await exercisesApi.remove(exercise.id);
      onDeleted();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não deu para excluir. Tente de novo.',
      );
      setIsDeleting(false);
      void workoutsUsing.reload();
    }
  }

  const isInUse = workouts.length > 0;
  return (
    <>
      <SheetDialog
        title={isInUse ? 'Este exercício está em uso' : 'Excluir exercício'}
        description={isInUse ? `Troque ${name} nos treinos abaixo para poder excluir.` : undefined}
        footer={
          workoutsUsing.data && (
            <div className="space-y-3">
              <FormError>{errorMessage}</FormError>
              <div className="flex flex-wrap gap-2 [&>*]:flex-1">
                <StateActionButton action={{ label: 'Cancelar', onClick: onClose }} tone="quiet" />
                <StateActionButton
                  action={
                    isInUse
                      ? { label: 'Escolher outro', onClick: () => setIsChoosingReplacement(true) }
                      : {
                          label: isDeleting ? 'Excluindo…' : 'Excluir',
                          onClick: () => void (isDeleting || deleteExercise()),
                        }
                  }
                  tone="highlight"
                />
              </div>
            </div>
          )
        }
        onClose={onClose}
      >
        <AsyncContent resource={workoutsUsing} errorTitle="Não deu para ver onde ele está" isInline>
          {() =>
            isInUse ? (
              <ul className="space-y-2">
                {workouts.map((workout) => (
                  <li key={workout.id}>
                    <Link
                      href={workoutHref(workout.id)}
                      className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-line bg-card px-4 py-2.5"
                    >
                      <span className="min-w-0 flex-1 break-words text-sm font-extrabold text-ink">
                        {workout.name}
                      </span>
                      {!workout.active && (
                        <span className="shrink-0 text-xs font-bold text-muted">Inativo</span>
                      )}
                      <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-2 text-sm font-medium leading-relaxed text-ink2">
                {replacementName && (
                  <p className="font-bold text-done-ink">
                    Trocado por {replacementName} nos treinos.
                  </p>
                )}
                <p>
                  <strong className="font-extrabold text-ink">{name}</strong> sai do seu catálogo e
                  não volta. Quem já treinou com ele continua vendo no histórico.
                </p>
              </div>
            )
          }
        </AsyncContent>
      </SheetDialog>
      {/* por cima, sem fechar a de baixo: fechar uma e abrir outra no mesmo instante volta de tela */}
      {isChoosingReplacement && (
        <SwapExerciseDialog
          exercise={exercise}
          onSwap={swapEverywhere}
          onClose={() => setIsChoosingReplacement(false)}
        />
      )}
    </>
  );
}
