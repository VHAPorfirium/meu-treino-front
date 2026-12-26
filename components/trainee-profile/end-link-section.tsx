'use client';

import { useState } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { linksApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';

/** Encerrar o vínculo fica no fim da ficha e sempre pede confirmação. */
export function EndLinkSection({
  activeLink,
  firstName,
  onLinkEnded,
}: {
  activeLink: TrainerTraineeLink;
  firstName: string;
  onLinkEnded: () => Promise<void>;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isEnding, setIsEnding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function endLink() {
    setIsEnding(true);
    setErrorMessage(null);
    try {
      await linksApi.end(activeLink.id);
      await onLinkEnded();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : 'Não deu para encerrar o vínculo. Tente de novo.',
      );
      setIsEnding(false);
    }
  }

  if (!isConfirming) {
    return (
      <button
        type="button"
        onClick={() => setIsConfirming(true)}
        className="min-h-[44px] self-start px-1 text-sm font-bold text-muted underline"
      >
        Encerrar vínculo com {firstName}
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card p-4">
      <p className="text-sm font-semibold text-ink">
        Encerrar vínculo com {firstName}? Os treinos e o histórico continuam com o aluno, mas ele
        sai da sua lista e pode se vincular a outro personal.
      </p>
      {errorMessage && (
        <p role="alert" className="text-sm font-semibold text-skip">
          {errorMessage}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setIsConfirming(false)}
          className="min-h-[44px] rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={isEnding}
          onClick={() => void endLink()}
          className="min-h-[44px] rounded-xl bg-brand px-4 text-sm font-extrabold text-white disabled:opacity-60"
        >
          {isEnding ? 'Encerrando…' : 'Encerrar vínculo'}
        </button>
      </div>
    </div>
  );
}
