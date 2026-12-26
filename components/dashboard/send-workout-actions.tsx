'use client';

import Link from 'next/link';
import type { WorkoutRecipients } from '@/lib/workout/use-workout-recipients';
import { describeRecipients } from '@/lib/workout/recipient-changes';
import { traineeProfileHref } from '@/lib/navigation/dashboard-links';
import { NavIcon } from '@/components/ui/nav-icons';

/** Confirma o envio e, depois dele, mostra para onde ir. Usado no editor e na prévia. */
export function SendWorkoutActions({
  recipients,
  onOpenPreview,
}: {
  recipients: WorkoutRecipients;
  /** Ausente dentro da própria prévia. */
  onOpenPreview?: () => void;
}) {
  const { changes, lastSent, isSending, errorMessage, send } = recipients;

  return (
    <div className="space-y-2.5">
      {errorMessage && (
        <p role="alert" className="text-sm font-semibold text-skip">
          {errorMessage}
        </p>
      )}
      {lastSent.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-done-bg px-3.5 py-2.5 text-sm font-bold text-done-ink"
        >
          <span className="inline-flex min-w-0 flex-1 items-center gap-2">
            <NavIcon name="check" className="h-4 w-4 shrink-0" strokeWidth={3} />
            Enviado para {describeRecipients(lastSent)}
          </span>
          {lastSent.length === 1 && (
            <Link
              href={traineeProfileHref(lastSent[0].id)}
              className="inline-flex min-h-[32px] items-center underline"
            >
              Abrir ficha
            </Link>
          )}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {onOpenPreview && (
          <button
            type="button"
            onClick={onOpenPreview}
            className="min-h-[48px] flex-1 whitespace-nowrap rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
          >
            Ver como o aluno vê
          </button>
        )}
        {changes.actionLabel && (
          <button
            type="button"
            onClick={() => void send()}
            disabled={isSending}
            className="min-h-[48px] flex-1 whitespace-nowrap rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
          >
            {isSending ? 'Enviando…' : changes.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
