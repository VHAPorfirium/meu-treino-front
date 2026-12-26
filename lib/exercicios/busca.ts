import type { Exercise } from '@/lib/types';

export type CatalogViewState = 'loading' | 'error' | 'empty' | 'results';

/**
 * Remove espaços sobrando no começo, meio e fim da busca do catálogo,
 * garantindo que "  supino   reto  " retorne o mesmo resultado que "supino reto".
 */
export function normalizeExerciseSearch(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function matchesFixedExerciseSearch(
  exercise: Pick<
    Exercise,
    'name' | 'namePt' | 'target' | 'targetPt' | 'equipment' | 'equipmentPt' | 'bodyPart'
  >,
  rawQuery: string,
): boolean {
  const query = normalizeExerciseSearch(rawQuery).toLocaleLowerCase('pt-BR');
  if (!query) return true;
  const haystack = normalizeExerciseSearch(
    [
      exercise.name,
      exercise.namePt,
      exercise.target,
      exercise.targetPt,
      exercise.equipment,
      exercise.equipmentPt,
      exercise.bodyPart,
    ]
      .filter(Boolean)
      .join(' '),
  ).toLocaleLowerCase('pt-BR');
  return haystack.includes(query);
}

/**
 * Determina o estado visual honesto do catálogo.
 * Garante que o estado vazio ("Nenhum exercício encontrado") NUNCA apareça
 * antes da primeira carga, durante o debounce ou enquanto a busca está em voo.
 */
export function deriveCatalogViewState(input: {
  isFixedList: boolean;
  hasLoaded: boolean;
  isFetching: boolean;
  isDebouncing: boolean;
  error: string | null;
  itemCount: number;
}): CatalogViewState {
  if (!input.isFixedList && (!input.hasLoaded || input.isFetching || input.isDebouncing)) {
    return 'loading';
  }
  if (input.error) {
    return 'error';
  }
  if (input.itemCount === 0) {
    return 'empty';
  }
  return 'results';
}
