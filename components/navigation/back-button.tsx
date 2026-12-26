'use client';

import { triggerHaptic } from '@/lib/haptics';
import { useGoBack } from '@/lib/navigation/use-go-back';
import { NavIcon } from '@/components/ui/nav-icons';

/** Botão de voltar do topo da tela: sempre volta para onde a pessoa estava. */
export function BackButton({ fallbackHref }: { fallbackHref: string }) {
  const goBack = useGoBack(fallbackHref);
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light');
        goBack();
      }}
      aria-label="Voltar"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-chip text-ink transition active:scale-95"
    >
      <NavIcon name="arrow-left" className="h-5 w-5" />
    </button>
  );
}
