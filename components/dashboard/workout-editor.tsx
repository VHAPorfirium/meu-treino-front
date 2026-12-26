'use client';

import { useEffect, useState } from 'react';
import type { Assignee, Exercise, WorkoutDetail, WorkoutExerciseItem } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useWorkoutRecipients } from '@/lib/workout/use-workout-recipients';
import { SwapExerciseDialog } from '@/components/exercises/swap-exercise-dialog';
import { EmptyState, Notice } from '@/components/ui/screen-states';
import { FilterChip } from './filter-chip';
import { RecipientChips } from './recipient-chips';
import { SendWorkoutActions } from './send-workout-actions';
import { SortableExerciseList } from './sortable-exercise-list';
import { WorkoutPreviewModal } from './workout-preview-modal';

const DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function msg(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback;
}

/**
 * Tudo de um treino num lugar: nome e dia, para quem vai, exercícios e, sempre à
 * mão embaixo, a prévia e o envio.
 */
export function WorkoutEditor({
  detail,
  suggestedRecipient,
  onChanged,
  onDuplicate,
  onDeleted,
  onAddExercise,
}: {
  detail: WorkoutDetail;
  /** Aluno que já vem marcado, quando o treino foi aberto a partir da ficha dele. */
  suggestedRecipient: Assignee | null;
  onChanged: (d: WorkoutDetail) => Promise<void>;
  onDuplicate: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onAddExercise: () => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [itemToSwap, setItemToSwap] = useState<WorkoutExerciseItem | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const recipients = useWorkoutRecipients({
    workout: detail,
    suggestedRecipient,
    onSent: (assignees) => {
      setIsPreviewOpen(false);
      void onChanged({ ...detail, assignees });
    },
  });
  const [name, setName] = useState(detail.name);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setName(detail.name);
    setConfirmDelete(false);
  }, [detail.id, detail.name]);

  async function reload() {
    await onChanged(await workoutsApi.get(detail.id));
  }

  async function run(fn: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setErrorMessage(null);
    try {
      await fn();
      await reload();
    } catch (e) {
      setErrorMessage(msg(e, fallback));
    } finally {
      setBusy(false);
    }
  }

  const saveName = () => {
    const n = name.trim();
    if (!n || n === detail.name) return;
    void run(() => workoutsApi.update(detail.id, { name: n }), 'Não deu para renomear');
  };
  const setDayOfWeek = (d: number | null) =>
    run(() => workoutsApi.update(detail.id, { dayOfWeek: d }), 'Não deu para mudar o dia');
  const toggleActive = () =>
    run(
      () => workoutsApi.update(detail.id, { active: !detail.active }),
      'Não deu para alterar o status',
    );
  async function duplicate() {
    setBusy(true);
    setErrorMessage(null);
    try {
      await onDuplicate();
    } catch (e) {
      setErrorMessage(msg(e, 'Não deu para duplicar'));
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    setBusy(true);
    try {
      await workoutsApi.remove(detail.id);
      setConfirmDelete(false);
      await onDeleted();
    } catch (e) {
      // 409: tem histórico → orienta a desativar
      setErrorMessage(msg(e, 'Não deu para excluir'));
    } finally {
      setBusy(false);
    }
  }

  const reorder = async (ordered: WorkoutExerciseItem[]) => {
    try {
      await workoutsApi.reorder(
        detail.id,
        ordered.map((we, i) => ({ workoutExerciseId: we.id, order: i + 1 })),
      );
      await reload();
    } catch (e) {
      setErrorMessage(msg(e, 'Não deu para reordenar os exercícios'));
    }
  };
  const updateEx = async (
    weId: string,
    data: {
      mode?: 'REPS' | 'TIME';
      sets?: number;
      reps?: string | null;
      durationSeconds?: number | null;
      restSeconds?: number | null;
    },
  ) => {
    try {
      await workoutsApi.updateExercise(detail.id, weId, data);
      await reload();
    } catch (e) {
      const m = msg(e, 'Não deu para atualizar o exercício');
      setErrorMessage(m);
      throw new Error(m);
    }
  };
  const swapExercise = async (item: WorkoutExerciseItem, newExercise: Exercise) => {
    await workoutsApi.swapExercise(detail.id, item.id, newExercise.id);
    await reload();
    setItemToSwap(null);
  };
  const removeEx = async (weId: string) => {
    try {
      await workoutsApi.removeExercise(detail.id, weId);
      await reload();
    } catch (e) {
      const m = msg(e, 'Não deu para remover o exercício');
      setErrorMessage(m);
      throw new Error(m);
    }
  };

  return (
    <div className="mt-3 min-w-0 space-y-4 border-t border-line pt-3">
      {/* nome + dia + ativo */}
      <div className="space-y-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          className="w-full rounded-xl border border-line bg-paper px-3.5 py-2 text-base font-extrabold text-ink focus:border-brand focus:outline-none"
          aria-label="Nome do treino"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterChip
            active={detail.dayOfWeek == null}
            onClick={() => setDayOfWeek(null)}
            label="Sem dia"
          />
          {DAYS.map((d, i) => (
            <FilterChip
              key={d}
              active={detail.dayOfWeek === i}
              onClick={() => setDayOfWeek(i)}
              label={d}
            />
          ))}
          <span className="mx-1 hidden h-5 w-px bg-line sm:inline-block" />
          <button
            onClick={toggleActive}
            disabled={busy}
            className={`rounded-full px-3 min-h-[40px] text-[13px] font-extrabold ${
              detail.active ? 'bg-done-bg text-done-ink' : 'bg-chip text-muted'
            }`}
          >
            {detail.active ? 'Ativo' : 'Inativo'}
          </button>
        </div>
      </div>

      <RecipientChips workout={detail} recipients={recipients} />

      {/* exercícios (E1/E2) */}
      <div className="min-w-0">
        <h3 className="mb-1.5 text-sm font-extrabold text-ink">
          Exercícios{detail.exercises.length > 1 ? ' (arraste para reordenar)' : ''}
        </h3>
        {detail.exercises.length === 0 && (
          <EmptyState title="Nenhum exercício ainda" isInline>
            Adicione pelo menos um para poder enviar o treino.
          </EmptyState>
        )}
        <SortableExerciseList
          items={detail.exercises}
          onReorder={reorder}
          onUpdate={updateEx}
          onSwap={setItemToSwap}
          onRemove={removeEx}
        />
        <button
          onClick={onAddExercise}
          className="mt-2 w-full rounded-xl border-2 border-ink py-2.5 text-sm font-extrabold"
        >
          Adicionar exercício
        </button>
      </div>

      {/* ações */}
      <div className="space-y-2 border-t border-line pt-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={duplicate}
            disabled={busy}
            className="min-w-[120px] flex-1 rounded-xl bg-chip py-2.5 text-sm font-extrabold text-ink disabled:opacity-50"
          >
            Duplicar treino
          </button>
          <button
            onClick={() => setConfirmDelete((v) => !v)}
            disabled={busy}
            className="min-w-[120px] flex-1 rounded-xl bg-chip py-2.5 text-sm font-extrabold text-brand-ink disabled:opacity-50"
          >
            Excluir treino
          </button>
        </div>
        {confirmDelete && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/30 bg-paper p-3">
            <p className="text-xs font-bold text-ink">
              Excluir &ldquo;{detail.name}&rdquo;? Essa ação não pode ser desfeita.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-line px-3 min-h-[40px] text-[13px] font-extrabold text-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmRemove()}
                className="rounded-lg bg-brand px-3.5 min-h-[40px] text-[13px] font-extrabold text-white disabled:opacity-50"
              >
                {busy ? 'Excluindo…' : 'Sim, excluir'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* fica presa embaixo: dá para conferir e enviar sem rolar um treino longo */}
      <div className="sticky bottom-0 z-10 -mx-3 space-y-2.5 border-t border-line bg-card px-3 py-3 pb-[calc(env(safe-area-inset-bottom,0px)+12px)]">
        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}
        <SendWorkoutActions recipients={recipients} onOpenPreview={() => setIsPreviewOpen(true)} />
      </div>

      {itemToSwap && (
        <SwapExerciseDialog
          exercise={itemToSwap.exercise}
          onSwap={(newExercise) => swapExercise(itemToSwap, newExercise)}
          onClose={() => setItemToSwap(null)}
        />
      )}

      {isPreviewOpen && (
        <WorkoutPreviewModal
          workout={{ data: detail, hasFailed: false, reload }}
          actions={<SendWorkoutActions recipients={recipients} />}
          onClose={() => setIsPreviewOpen(false)}
        />
      )}
    </div>
  );
}
