'use client';

import { useCallback, useState } from 'react';
import { discardDraft, readDraft, saveDraft } from './draft-store';

/**
 * Valores de um formulário que não se perdem quando a pessoa sai da tela e volta.
 * Chamar `discard` ao salvar com sucesso ou quando ela cancela.
 */
export function useFormDraft<Values extends object>(
  draftKey: string,
  buildInitialValues: () => Values,
) {
  const [values, setValues] = useState<Values>(
    () => readDraft<Values>(draftKey) ?? buildInitialValues(),
  );

  const update = useCallback(
    (changes: Partial<Values>) =>
      setValues((currentValues) => {
        const nextValues = { ...currentValues, ...changes };
        saveDraft(draftKey, nextValues);
        return nextValues;
      }),
    [draftKey],
  );
  const discard = useCallback(() => discardDraft(draftKey), [draftKey]);

  return { values, update, discard };
}
