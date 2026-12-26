import type { TrainerTraineeLink } from '@/lib/types';

/** Convite de um personal esperando resposta do aluno. */
export function TrainerInviteCard({
  link,
  isBusy,
  onAccept,
  onReject,
}: {
  link: TrainerTraineeLink;
  isBusy: boolean;
  onAccept: () => void;
  onReject: () => void;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4">
      <p className="text-base font-extrabold text-ink">
        {link.trainer?.name ?? 'Um personal'} quer ser seu personal
      </p>
      {link.trainer?.username && (
        <p className="text-sm font-semibold text-muted">@{link.trainer.username}</p>
      )}
      <p className="mt-2 text-sm font-medium text-muted">
        Ao aceitar, seus treinos e desafio atuais são portados para o novo personal. Fotos e recados
        anteriores ficam privados só com você.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={onReject}
          className="min-h-[48px] flex-1 rounded-xl border border-line2 text-[15px] font-extrabold text-muted disabled:opacity-50"
        >
          Recusar
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={onAccept}
          className="min-h-[48px] flex-1 rounded-xl bg-inverse text-[15px] font-extrabold text-on-inverse disabled:opacity-50"
        >
          {isBusy ? 'Confirmando…' : 'Aceitar'}
        </button>
      </div>
    </section>
  );
}
