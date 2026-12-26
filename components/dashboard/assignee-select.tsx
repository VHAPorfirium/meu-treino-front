'use client';

import { useState } from 'react';
import type { Assignee, UserSummary } from '@/lib/types';
import { usersApi, workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { canSendWorkoutToTrainees } from '@/lib/workout/empty-workout-guard';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

const listTrainees = () => usersApi.list({ role: 'TRAINEE' });

/**
 * E1.1 — "Pra quem é este treino?" Multi-select de alunos (TRAINEE) com salvamento
 * imediato via PUT /workouts/:id/assignees (conjunto inteiro, idempotente).
 */
export function AssigneeSelect({
  workoutId,
  value,
  exerciseCount,
  onChange,
}: {
  workoutId: string;
  value: Assignee[];
  /** Quantidade de exercícios no treino; 0 bloqueia envio a alunos. */
  exerciseCount: number;
  onChange: (assignees: Assignee[]) => void;
}) {
  const loadedTrainees = useAsyncData(listTrainees);
  const trainees = loadedTrainees.data;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = new Set(value.map((a) => a.id));
  const sendGuard = canSendWorkoutToTrainees(exerciseCount);

  async function toggle(u: UserSummary) {
    const isRemoving = selected.has(u.id);
    const next = isRemoving
      ? value.filter((a) => a.id !== u.id)
      : [...value, { id: u.id, name: u.name }];
    if (!sendGuard.allowed && next.length > 0) {
      setError(sendGuard.reason);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await workoutsApi.setAssignees(workoutId, next.map((a) => a.id));
      onChange(res.assignees);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível salvar');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-xs font-extrabold text-muted2">
        Para quem é este treino
      </p>
      {!sendGuard.allowed && (
        <p className="mb-2 rounded-xl border border-gold/40 bg-gold-bg px-3 py-2 text-xs font-bold text-gold">
          {sendGuard.reason}
        </p>
      )}
      <AsyncContent resource={loadedTrainees} errorTitle="Não deu para carregar os alunos" isInline>
        {(linkedTrainees) =>
          linkedTrainees.length > 0 ? null : (
            <EmptyState
              title="Você ainda não tem alunos"
              action={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
              isInline
            >
              Quando tiver, escolha aqui quem recebe este treino.
            </EmptyState>
          )
        }
      </AsyncContent>
      <div className="flex flex-wrap gap-1.5">
        {trainees?.map((u) => {
          const on = selected.has(u.id);
          const chipDisabled = busy || (!sendGuard.allowed && !on);
          return (
            <button
              key={u.id}
              type="button"
              disabled={chipDisabled}
              onClick={() => toggle(u)}
              aria-pressed={on}
              title={!sendGuard.allowed && !on ? (sendGuard.reason ?? undefined) : undefined}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                on ? 'bg-brand text-white shadow-brand' : 'bg-chip text-muted'
              }`}
            >
              {on && <NavIcon name="check" className="h-3.5 w-3.5" strokeWidth={3} />}
              {u.name}
            </button>
          );
        })}
      </div>
      {sendGuard.allowed && value.length === 0 && trainees && trainees.length > 0 && (
        <p className="mt-1.5 text-xs font-semibold text-brand-ink">
          Sem destinatário: nenhum aluno vê este treino.
        </p>
      )}
      {error && <p className="mt-1.5 text-xs font-semibold text-brand-ink">{error}</p>}
    </div>
  );
}
