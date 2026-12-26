'use client';

import { useState } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { copyText } from '@/lib/clipboard';

const COPIED_FEEDBACK_IN_MILLISECONDS = 2000;

/** Personal atual do aluno ou, sem vínculo, o apelido para receber um convite. */
export function CurrentTrainerCard({
  currentLink,
  username,
  isBusy,
  onEndLink,
}: {
  currentLink: TrainerTraineeLink | null;
  username: string | undefined;
  isBusy: boolean;
  onEndLink: (link: TrainerTraineeLink) => Promise<boolean>;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      {currentLink?.trainer ? (
        <LinkedTrainer
          link={currentLink}
          trainer={currentLink.trainer}
          isBusy={isBusy}
          onEndLink={onEndLink}
        />
      ) : (
        <OwnUsername username={username} />
      )}
    </section>
  );
}

function LinkedTrainer({
  link,
  trainer,
  isBusy,
  onEndLink,
}: {
  link: TrainerTraineeLink;
  trainer: NonNullable<TrainerTraineeLink['trainer']>;
  isBusy: boolean;
  onEndLink: (link: TrainerTraineeLink) => Promise<boolean>;
}) {
  const [isConfirmingEnd, setIsConfirmingEnd] = useState(false);

  async function confirmEnd() {
    const wasEnded = await onEndLink(link);
    if (wasEnded) setIsConfirmingEnd(false);
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-muted">Seu personal</p>
          <p className="truncate text-base font-extrabold text-ink">{trainer.name}</p>
          <p className="truncate text-sm font-semibold text-muted">@{trainer.username}</p>
        </div>
        <button
          type="button"
          aria-expanded={isConfirmingEnd}
          onClick={() => setIsConfirmingEnd((isOpen) => !isOpen)}
          className="min-h-[44px] shrink-0 px-1 text-sm font-bold text-muted underline underline-offset-4"
        >
          Encerrar vínculo
        </button>
      </div>

      {isConfirmingEnd && (
        <div className="mt-3 rounded-xl bg-chip p-3">
          <p className="text-sm font-medium text-ink">
            Seus treinos, fotos e histórico continuam salvos com você. Depois de encerrar, outro
            personal poderá te enviar convite pelo seu @apelido.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setIsConfirmingEnd(false)}
              className="min-h-[44px] flex-1 rounded-xl border border-line3 text-sm font-extrabold text-ink"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirmEnd()}
              className="min-h-[44px] flex-1 rounded-xl bg-inverse text-sm font-extrabold text-on-inverse disabled:opacity-50"
            >
              {isBusy ? 'Encerrando…' : 'Encerrar vínculo'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function OwnUsername({ username }: { username: string | undefined }) {
  const [copyLabel, setCopyLabel] = useState('Copiar apelido');

  async function copyUsername() {
    if (!username) return;
    const wasCopied = await copyText(`@${username}`);
    setCopyLabel(wasCopied ? 'Copiado' : 'Copie manualmente');
    setTimeout(() => setCopyLabel('Copiar apelido'), COPIED_FEEDBACK_IN_MILLISECONDS);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-muted">
          Sem personal vinculado. Passe seu apelido para receber o convite:
        </p>
        <p className="mt-1 select-text font-display text-lg font-extrabold text-ink">@{username}</p>
      </div>
      <button
        type="button"
        onClick={() => void copyUsername()}
        className="min-h-[44px] shrink-0 rounded-xl bg-chip px-4 text-sm font-extrabold text-ink active:scale-95"
      >
        {copyLabel}
      </button>
    </div>
  );
}
