'use client';

import { useState } from 'react';
import type { Exercise, ExerciseMode } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { modoSugerido, nomeExercicio } from '@/lib/exercicios/modo';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

const INPUT_CLASS_NAME =
  'w-full rounded-xl border border-line bg-paper px-3 py-2 text-center text-base font-bold text-ink focus:border-brand focus:outline-none';

/** "+ Treino" do catálogo: escolhe o treino e a prescrição e adiciona o exercício no fim. */
export function AddToWorkoutModal({
  exercise,
  onClose,
  onAdded,
}: {
  exercise: Exercise;
  onClose: () => void;
  onAdded: (workoutName: string) => void;
}) {
  const loadedWorkouts = useAsyncData(workoutsApi.list);
  const workouts = loadedWorkouts.data;
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>(() => modoSugerido(exercise));
  const [setsCount, setSetsCount] = useState('3');
  const [repetitions, setRepetitions] = useState('10-12');
  const [durationMinutes, setDurationMinutes] = useState('20');
  const [restSeconds, setRestSeconds] = useState('60');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function confirmAddition() {
    const selectedWorkout = workouts?.find((workout) => workout.id === selectedWorkoutId);
    if (!selectedWorkout) return setErrorMessage('Escolha um treino.');
    setIsSaving(true);
    setErrorMessage(null);
    const restTrimmed = restSeconds.trim();
    const parsedRestSeconds = restTrimmed === '' ? NaN : Number(restTrimmed);
    const restSecondsOrUndefined =
      Number.isFinite(parsedRestSeconds) && parsedRestSeconds >= 0
        ? Math.round(parsedRestSeconds)
        : undefined;
    const parsedSets = Math.round(Number(setsCount));
    const parsedMinutes = Number(durationMinutes);
    try {
      await workoutsApi.addExercisesBatch(selectedWorkout.id, [
        exerciseMode === 'TIME'
          ? {
              exerciseId: exercise.id,
              mode: 'TIME',
              durationSeconds: Math.round(
                (Number.isFinite(parsedMinutes) && parsedMinutes > 0 ? parsedMinutes : 20) * 60,
              ),
              restSeconds: restSecondsOrUndefined,
            }
          : {
              exerciseId: exercise.id,
              mode: 'REPS',
              sets: Number.isFinite(parsedSets) && parsedSets >= 1 ? parsedSets : 3,
              reps: repetitions.trim() || '10-12',
              restSeconds: restSecondsOrUndefined,
            },
      ]);
      onAdded(selectedWorkout.name);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Não foi possível adicionar');
    } finally {
      setIsSaving(false);
    }
  }

  useModalDismiss(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar a um treino"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 md:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl bg-paper md:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-muted2">Adicionar a um treino</p>
            <h2 className="truncate font-display text-[20px] font-extrabold">{nomeExercicio(exercise)}</h2>
          </div>
          <button onClick={onClose} className="shrink-0 rounded-full bg-chip px-3 min-h-[40px] text-[13px] font-bold text-muted">
            Fechar
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 pb-4">
          <div className="space-y-1.5">
            <AsyncContent resource={loadedWorkouts} errorTitle="Não deu para carregar os treinos" isInline>
              {(availableWorkouts) =>
                availableWorkouts.length > 0 ? null : (
                  <EmptyState
                    title="Nenhum treino criado ainda"
                    action={{ label: 'Ir para Treinos', href: '/dashboard/treinos' }}
                    isInline
                  >
                    Crie um treino para receber este exercício.
                  </EmptyState>
                )
              }
            </AsyncContent>
            {workouts?.map((workout) => (
              <button
                key={workout.id}
                type="button"
                onClick={() => setSelectedWorkoutId(workout.id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${
                  selectedWorkoutId === workout.id ? 'border-2 border-brand bg-card' : 'border-line bg-card'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-extrabold">{workout.name}</span>
                  <span className="block truncate text-xs font-bold text-muted2">
                    {workout.program ? (
                      <>
                        <ProgramTypeIcon programType={workout.program.type} />
                        {workout.program.name}
                      </>
                    ) : (
                      'Avulso'
                    )}
                    {workout._count ? ` · ${workout._count.exercises} exercícios` : ''}
                  </span>
                </span>
                {selectedWorkoutId === workout.id && (
                  <NavIcon name="check" className="h-5 w-5 shrink-0 text-brand-ink" strokeWidth={3} />
                )}
              </button>
            ))}
          </div>

          <div className="space-y-2 rounded-2xl border border-line bg-card p-3">
            {exerciseMode === 'TIME' ? (
              <div className="grid grid-cols-2 gap-2">
                <PrescriptionField label="Minutos" value={durationMinutes} onChange={setDurationMinutes} />
                <PrescriptionField label="Descanso (s)" value={restSeconds} onChange={setRestSeconds} />
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <PrescriptionField label="Séries" value={setsCount} onChange={setSetsCount} />
                <PrescriptionField label="Reps" value={repetitions} onChange={setRepetitions} isText />
                <PrescriptionField label="Descanso (s)" value={restSeconds} onChange={setRestSeconds} />
              </div>
            )}
            <button
              type="button"
              onClick={() => setExerciseMode((currentMode) => (currentMode === 'TIME' ? 'REPS' : 'TIME'))}
              className="text-xs font-bold text-muted2 underline"
            >
              {exerciseMode === 'TIME' ? 'medir por séries e repetições' : 'medir por tempo'}
            </button>
          </div>
          {errorMessage && <p className="text-sm font-semibold text-brand-ink">{errorMessage}</p>}
        </div>

        <div className="border-t border-line p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
          <button
            type="button"
            onClick={confirmAddition}
            disabled={isSaving || !selectedWorkoutId}
            className="w-full rounded-2xl bg-brand py-3 text-sm font-extrabold text-white shadow-brand disabled:opacity-50"
          >
            {isSaving ? 'Adicionando…' : 'Adicionar ao treino'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PrescriptionField({
  label,
  value,
  onChange,
  isText = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isText?: boolean;
}) {
  return (
    <label className="block text-xs font-extrabold text-muted2">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={isText ? 'text' : 'numeric'}
        className={`mt-1 ${INPUT_CLASS_NAME}`}
      />
    </label>
  );
}
