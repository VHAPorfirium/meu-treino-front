'use client';

import { useCallback, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { canGoBack, recordVisit } from './visited-paths';

const VISITED_PATHS_KEY = 'ritmo:visited-paths';

function readVisitedPaths(): string[] {
  try {
    const storedPaths: unknown = JSON.parse(sessionStorage.getItem(VISITED_PATHS_KEY) ?? '[]');
    return Array.isArray(storedPaths) ? storedPaths : [];
  } catch {
    return []; // navegação privada: o voltar cai na tela de origem padrão
  }
}

/** Registra cada tela visitada. Fica uma vez só, no layout raiz. */
export function NavigationTracker() {
  const pathname = usePathname();

  useEffect(() => {
    try {
      const visitedPaths = recordVisit(readVisitedPaths(), pathname);
      sessionStorage.setItem(VISITED_PATHS_KEY, JSON.stringify(visitedPaths));
    } catch {
      /* navegação privada */
    }
  }, [pathname]);

  return null;
}

/** Volta para a tela de onde a pessoa veio; se ela abriu direto nesta, vai para `fallbackHref`. */
export function useGoBack(fallbackHref: string) {
  const router = useRouter();
  return useCallback(() => {
    if (canGoBack(readVisitedPaths())) router.back();
    else router.replace(fallbackHref);
  }, [router, fallbackHref]);
}
