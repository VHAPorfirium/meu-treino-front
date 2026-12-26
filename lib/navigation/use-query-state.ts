'use client';

import { useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { applyQueryChanges } from './query-string';

/**
 * Seleção da tela guardada no endereço (`?aluno=…&aba=…`): o voltar desfaz a
 * seleção, e recarregar a página mantém a pessoa onde estava.
 *
 * A página que usar precisa estar dentro de `<Suspense>` (exigência do Next).
 */
export function useQueryState() {
  const searchParams = useSearchParams();

  const setQuery = useCallback((changes: Record<string, string | null>) => {
    const { pathname, search } = window.location;
    const nextSearch = applyQueryChanges(search, changes);
    if (nextSearch !== search) window.history.pushState(null, '', `${pathname}${nextSearch}`);
  }, []);

  return { getQuery: (name: string) => searchParams.get(name) ?? '', setQuery };
}
