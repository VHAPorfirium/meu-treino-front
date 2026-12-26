'use client';

import { createContext, type ReactNode, useContext } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { linksApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';

interface CurrentTrainer {
  /** `null` = aluno sem personal vinculado. */
  link: TrainerTraineeLink | null;
  /** false = ainda carregando ou sem rede: não dá para afirmar que não há vínculo. */
  isLoaded: boolean;
  isLoading: boolean;
  reload: () => Promise<void>;
}

const CurrentTrainerContext = createContext<CurrentTrainer | null>(null);

/** Personal vinculado ao aluno, carregado uma vez para todas as telas dele. */
export function CurrentTrainerProvider({ children }: { children: ReactNode }) {
  const { data, hasFailed, reload } = useAsyncData(linksApi.current);
  return (
    <CurrentTrainerContext.Provider
      value={{
        link: data?.link ?? null,
        isLoaded: data !== null,
        isLoading: data === null && !hasFailed,
        reload,
      }}
    >
      {children}
    </CurrentTrainerContext.Provider>
  );
}

export function useCurrentTrainer(): CurrentTrainer {
  const currentTrainer = useContext(CurrentTrainerContext);
  if (!currentTrainer) throw new Error('useCurrentTrainer fora de CurrentTrainerProvider');
  return currentTrainer;
}
