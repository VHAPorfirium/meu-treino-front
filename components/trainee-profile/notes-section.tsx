'use client';

import { type RefObject, useState } from 'react';
import type { TrainerNote } from '@/lib/types';
import { notesApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import type { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { ProfileSection } from './profile-section';

const NOTES_SHOWN_AT_FIRST = 3;

const formatDateTime = (isoDate: string) =>
  new Date(isoDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Escrever para o aluno e ver o que já foi enviado e lido. */
export function NotesSection({
  id,
  traineeId,
  firstName,
  notes,
  noteText,
  onChangeNoteText,
  noteInputRef,
}: {
  id: string;
  traineeId: string;
  firstName: string;
  notes: ReturnType<typeof useAsyncData<TrainerNote[]>>;
  noteText: string;
  onChangeNoteText: (noteText: string) => void;
  noteInputRef: RefObject<HTMLTextAreaElement>;
}) {
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isShowingAll, setIsShowingAll] = useState(false);

  async function sendNote() {
    setIsSending(true);
    setErrorMessage(null);
    try {
      const sentNote = await notesApi.send(traineeId, noteText.trim());
      notes.setData((currentNotes) => [sentNote, ...(currentNotes ?? [])]);
      onChangeNoteText('');
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não deu para enviar. Tente de novo.',
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <ProfileSection id={id} title="Recados">
      <div className="flex flex-col gap-2 sm:flex-row">
        <textarea
          ref={noteInputRef}
          value={noteText}
          onChange={(event) => onChangeNoteText(event.target.value)}
          rows={2}
          maxLength={1000}
          aria-label={`Recado para ${firstName}`}
          placeholder={`Escreva um recado para ${firstName}…`}
          className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
        />
        <button
          type="button"
          onClick={() => void sendNote()}
          disabled={isSending || !noteText.trim()}
          className="min-h-[44px] shrink-0 self-end rounded-xl bg-brand px-5 text-sm font-extrabold text-white disabled:opacity-50"
        >
          {isSending ? 'Enviando…' : 'Enviar'}
        </button>
      </div>
      {errorMessage && (
        <p role="alert" className="mt-2 text-sm font-semibold text-skip">
          {errorMessage}
        </p>
      )}

      <div className="mt-3">
        <AsyncContent resource={notes} errorTitle="Não deu para carregar os recados" isInline>
          {(sentNotes) => {
            if (sentNotes.length === 0) {
              return (
                <p className="text-sm font-medium text-muted">
                  Nenhum recado enviado ainda. {firstName} recebe no app.
                </p>
              );
            }
            const visibleNotes = isShowingAll
              ? sentNotes
              : sentNotes.slice(0, NOTES_SHOWN_AT_FIRST);
            return (
              <>
                <ul className="divide-y divide-line">
                  {visibleNotes.map((note) => (
                    <li key={note.id} className="py-2.5">
                      <p className="select-text whitespace-pre-wrap break-words text-[15px] text-ink">
                        {note.text}
                      </p>
                      <p className="mt-0.5 text-[13px] font-semibold text-muted">
                        {formatDateTime(note.createdAt)}, {note.readAt ? 'lido' : 'ainda não lido'}
                      </p>
                    </li>
                  ))}
                </ul>
                {sentNotes.length > visibleNotes.length && (
                  <button
                    type="button"
                    onClick={() => setIsShowingAll(true)}
                    className="mt-2 min-h-[44px] w-full rounded-xl bg-chip text-sm font-extrabold text-ink"
                  >
                    Ver todos os {sentNotes.length} recados
                  </button>
                )}
              </>
            );
          }}
        </AsyncContent>
      </div>
    </ProfileSection>
  );
}
