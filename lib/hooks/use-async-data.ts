'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface AsyncResource<Data> {
  /** `null` = ainda não chegou. */
  data: Data | null;
  hasFailed: boolean;
  reload: () => Promise<void>;
}

/**
 * Carrega dados separando "ainda não sei" (`null`), "falhou" e "veio vazio".
 * Tratar falha ou espera como lista vazia fazia a tela piscar "nenhum resultado".
 *
 * `load` precisa ser estável (função do módulo ou `useCallback`): quando ela muda,
 * os dados anteriores são descartados e a resposta atrasada é ignorada.
 */
export function useAsyncData<Data>(load: () => Promise<Data>) {
  const [data, setData] = useState<Data | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const latestRequestId = useRef(0);

  const reload = useCallback(async () => {
    const requestId = ++latestRequestId.current;
    setHasFailed(false);
    try {
      const loadedData = await load();
      if (requestId === latestRequestId.current) setData(loadedData);
    } catch {
      if (requestId === latestRequestId.current) setHasFailed(true);
    }
  }, [load]);

  useEffect(() => {
    setData(null);
    void reload();
    return () => {
      latestRequestId.current += 1;
    };
  }, [reload]);

  return { data, setData, hasFailed, reload };
}
