'use client';

import { useCallback, useState } from 'react';
import type { Exercise } from '@/lib/types';
import { ApiError } from '@/lib/api/client';
import { exercisesApi } from '@/lib/api/endpoints';
import { nomeExercicio } from '@/lib/exercicios/modo';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { ExerciseBrowser } from '@/components/dashboard/exercise-browser';
import { SheetDialog } from '@/components/ui/sheet-dialog';
import { FormError } from '@/components/ui/form-field';
import { ExerciseSuggestions } from './exercise-suggestions';

const NOTHING_SELECTED = new Map();
const doNothing = () => {};

/** Escolhe quem entra no lugar de um exercício: os parecidos primeiro, depois o catálogo. */
export function SwapExerciseDialog({
  exercise,
  onSwap,
  onClose,
}: {
  exercise: Exercise;
  /** Falhou? A mensagem do erro aparece aqui e a janela continua aberta. */
  onSwap: (newExercise: Exercise) => Promise<void>;
  onClose: () => void;
}) {
  const name = nomeExercicio(exercise);
  const similarExercises = useAsyncData(useCallback(() => exercisesApi.similar(name), [name]));
  const suggestions = (similarExercises.data ?? []).filter(({ id }) => id !== exercise.id);
  const [isSwapping, setIsSwapping] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function swapFor(newExercise: Exercise) {
    if (isSwapping) return;
    setIsSwapping(true);
    setErrorMessage(null);
    try {
      await onSwap(newExercise);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Não deu para trocar. Confira a internet e tente de novo.',
      );
      setIsSwapping(false);
    }
  }

  return (
    <SheetDialog
      title={`Trocar ${name}`}
      description="Séries, repetições, descanso e posição continuam os mesmos."
      footer={
        (isSwapping || errorMessage) && (
          <>
            {isSwapping && (
              <p role="status" className="text-sm font-bold text-muted">
                Trocando
              </p>
            )}
            <FormError>{errorMessage}</FormError>
          </>
        )
      }
      onClose={onClose}
    >
      {suggestions.length > 0 && (
        <section className="mb-6">
          <h3 className="mb-2 text-sm font-extrabold text-ink">Mais parecidos</h3>
          <ExerciseSuggestions
            exercises={suggestions}
            actionLabel="Trocar"
            onPick={(newExercise) => void swapFor(newExercise)}
          />
        </section>
      )}
      <section>
        <h3 className="mb-2 text-sm font-extrabold text-ink">Todo o catálogo</h3>
        <ExerciseBrowser
          selecao={{
            itens: NOTHING_SELECTED,
            onToggle: (newExercise) => void swapFor(newExercise),
            onConfig: doNothing,
          }}
        />
      </section>
    </SheetDialog>
  );
}
