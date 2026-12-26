'use client';

import { useEffect, useState } from 'react';
import type { ExerciseSummary } from '@/lib/types';
import { exercisesApi } from '@/lib/api/endpoints';
import { normalizeExerciseSearch } from './busca';

const TYPING_PAUSE_MS = 350;
const SHORTEST_NAME = 3;

/** Parecidos do catálogo enquanto a pessoa digita o nome do exercício novo. */
export function useSimilarExercises(typedName: string) {
  const name = normalizeExerciseSearch(typedName);
  const isLongEnough = name.length >= SHORTEST_NAME;
  const [checked, setChecked] = useState<{ name: string; exercises: ExerciseSummary[] } | null>(
    null,
  );

  useEffect(() => {
    if (!isLongEnough) {
      setChecked(null);
      return;
    }
    let isOutdated = false;
    const typingPause = setTimeout(() => {
      exercisesApi
        .similar(name)
        // sem resposta, criar continua possível: a sugestão é ajuda, não trava
        .catch((): ExerciseSummary[] => [])
        .then((exercises) => !isOutdated && setChecked({ name, exercises }));
    }, TYPING_PAUSE_MS);
    return () => {
      isOutdated = true;
      clearTimeout(typingPause);
    };
  }, [name, isLongEnough]);

  return {
    /** Os da última conferência ficam na tela enquanto a próxima não chega. */
    similarExercises: checked?.exercises ?? [],
    hasChecked: checked !== null,
    isUpToDate: checked?.name === name,
  };
}
