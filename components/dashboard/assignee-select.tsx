'use client';

import { useEffect, useState } from 'react';
import type { Assignee, UserSummary } from '@/lib/types';
import { usersApi, workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { canSendWorkoutToTrainees } from '@/lib/workout/empty-workout-guard';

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
  const [trainees, setTrainees] = useState<UserSummary[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    usersApi
      .list({ role: 'TRAINEE' })
      .then(setTrainees)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Falha ao carregar alunos'));
  }, []);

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
      <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-muted2">
        Pra quem é este treino
      </p>
      {!sendGuard.allowed && (
        <p className="mb-2 rounded-xl border border-gold/40 bg-gold-bg px-3 py-2 text-xs font-bold text-gold">
          {sendGuard.reason}
        </p>
      )}
      {trainees === null && !error && (
        <p className="text-sm text-muted2">Carregando alunos…</p>
      )}
      {trainees && trainees.length === 0 && (
        <p className="text-sm text-muted2">Nenhum aluno vinculado ainda.</p>
      )}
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
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                on ? 'bg-brand text-white shadow-brand' : 'bg-chip text-muted'
              }`}
            >
              {on ? '✓ ' : ''}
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
