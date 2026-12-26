'use client';

import { useEffect } from 'react';
import { ErrorState } from '@/components/ui/screen-states';

/** Boundary global de erros inesperados (evita tela branca do Next). */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Erro inesperado na interface:', error);
  }, [error]);

  return (
    <main className="app-shell safe-top safe-bottom justify-center px-5">
      <ErrorState
        title="Esta tela não abriu"
        message="Tente de novo. Se continuar, volte ao início."
        onRetry={reset}
        secondaryAction={{ label: 'Voltar ao início', href: '/' }}
      />
    </main>
  );
}
