'use client';

import type { TrainerNote } from '@/lib/types';
import { notesApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { toLocalDayKey } from '@/lib/trainee/workout-history';
import { AppHeader } from '@/components/layout/app-header';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';

const formatTime = (isoDate: string) =>
  new Date(isoDate).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** "Hoje", "Ontem" ou "Quinta, 19 nov". */
function formatDayLabel(isoDate: string): string {
  const noteDate = new Date(isoDate);
  const todayDayKey = toLocalDayKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (toLocalDayKey(noteDate) === todayDayKey) return 'Hoje';
  if (toLocalDayKey(noteDate) === toLocalDayKey(yesterday)) return 'Ontem';
  const dayLabel = noteDate.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' });
  return dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1).replace('.', '');
}

interface LoadedNotes {
  notes: TrainerNote[];
  /** Guardados ANTES de marcar como lido, para o destaque de "novo" continuar visível. */
  unreadNoteIds: Set<string>;
}

async function loadNotesAndMarkAsRead(): Promise<LoadedNotes> {
  const { items: notes } = await notesApi.mine();
  const unreadNotes = notes.filter((note) => !note.readAt);
  void Promise.all(unreadNotes.map((note) => notesApi.markRead(note.id).catch(() => {})));
  return { notes, unreadNoteIds: new Set(unreadNotes.map((note) => note.id)) };
}

function groupNotesByDay(notes: TrainerNote[]) {
  const notesGroupedByDay: { dayKey: string; dayLabel: string; dayNotes: TrainerNote[] }[] = [];
  for (const note of notes) {
    const dayKey = toLocalDayKey(new Date(note.createdAt));
    const lastGroup = notesGroupedByDay[notesGroupedByDay.length - 1];
    if (lastGroup?.dayKey === dayKey) lastGroup.dayNotes.push(note);
    else notesGroupedByDay.push({ dayKey, dayLabel: formatDayLabel(note.createdAt), dayNotes: [note] });
  }
  return notesGroupedByDay;
}

/** Recados do personal em formato de conversa, agrupados por dia. Marca como lido ao abrir. */
export default function RecadosPage() {
  const loadedNotes = useAsyncData(loadNotesAndMarkAsRead);

  return (
    <>
      <AppHeader title="Recados" />
      <div className="p-4 pb-28">
        <AsyncContent resource={loadedNotes} errorTitle="Não deu para carregar seus recados">
          {({ notes, unreadNoteIds }) =>
            notes.length === 0 ? (
              <EmptyState icon="notes" title="Nenhum recado ainda">
                Quando seu personal mandar um recado, ele aparece aqui.
              </EmptyState>
            ) : (
              groupNotesByDay(notes).map(({ dayKey, dayLabel, dayNotes }) => (
                <section key={dayKey} className="mb-3">
                  <h2 className="my-2 text-center text-[13px] font-bold text-muted">{dayLabel}</h2>
                  {dayNotes.map((note) => (
                    <NoteBubble key={note.id} note={note} isUnread={unreadNoteIds.has(note.id)} />
                  ))}
                </section>
              ))
            )
          }
        </AsyncContent>
      </div>
    </>
  );
}

function NoteBubble({ note, isUnread }: { note: TrainerNote; isUnread: boolean }) {
  return (
    <div className="mb-3">
      <div
        className={`max-w-[88%] select-text whitespace-pre-wrap rounded-[18px] rounded-bl-md border bg-card px-3.5 py-2.5 text-[15px] font-medium leading-snug text-ink ${
          isUnread ? 'border-2 border-brand' : 'border-line'
        }`}
      >
        {note.text}
      </div>
      <p className="ml-1 mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted">
        {isUnread && <span className="font-extrabold text-brand-ink">Novo</span>}
        <span>
          {note.from.name}, {formatTime(note.createdAt)}
        </span>
        {note.isCurrentTrainer === false && (
          <span className="rounded-full bg-chip px-2 py-0.5 font-bold">Personal anterior</span>
        )}
      </p>
    </div>
  );
}
