'use client';

import { useCallback, useState } from 'react';
import { copyText } from '@/lib/clipboard';

const FEEDBACK_IN_MILLISECONDS = 2000;

/** Copia um texto e conta o resultado no próprio botão por alguns segundos. */
export function useCopyWithFeedback(text: string, idleLabel: string) {
  const [label, setLabel] = useState(idleLabel);

  const copy = useCallback(async () => {
    const wasCopied = await copyText(text);
    setLabel(wasCopied ? 'Copiado' : 'Copie manualmente');
    setTimeout(() => setLabel(idleLabel), FEEDBACK_IN_MILLISECONDS);
  }, [text, idleLabel]);

  return { label, copy };
}
