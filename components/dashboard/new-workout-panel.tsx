'use client';

import { type FormEvent, useState } from 'react';
import type { Assignee, Workout } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { describeExerciseCount, shortWeekdayLabel } from '@/lib/trainee/workout-history';
import { describeRecipients } from '@/lib/workout/recipient-changes';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { FormError, TextField } from '@/components/ui/form-field';
import { EmptyState } from '@/components/ui/screen-states';
import { FilterChip } from './filter-chip';

type StartingPoint = 'copy' | 'blank';

const INPUT_CLASS_NAME =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none';
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Começo de um treino novo: copiar um parecido (o caminho mais comum, um toque)
 * ou montar do zero.
 */
export function NewWorkoutPanel({
  workouts,
  recipient,
  onDuplicate,
  onUseExisting,
  onCreated,
  onCancel,
}: {
  workouts: Workout[];
  /** Aluno para quem o treino está sendo montado, quando já se sabe. */
  recipient: Assignee | null;
  onDuplicate: (workout: Workout) => Promise<void>;
  onUseExisting: (workout: Workout) => void;
  onCreated: (workout: Workout) => Promise<void>;
  onCancel: () => void;
}) {
  const reusableWorkouts = workouts.filter((workout) => (workout._count?.exercises ?? 0) > 0);
  const hasReusableWorkouts = reusableWorkouts.length > 0;
  const [startingPoint, setStartingPoint] = useState<StartingPoint>(
    hasReusableWorkouts ? 'copy' : 'blank',
  );

  return (
    <section className="space-y-3.5 rounded-2xl border border-line bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 text-lg font-extrabold">
          {recipient ? `Novo treino para ${describeRecipients([recipient])}` : 'Novo treino'}
        </h2>
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[40px] shrink-0 rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
        >
          Cancelar
        </button>
      </div>

      {hasReusableWorkouts && (
        <div className="flex flex-wrap gap-1.5">
          <FilterChip
            active={startingPoint === 'copy'}
            onClick={() => setStartingPoint('copy')}
            label="Copiar um parecido"
          />
          <FilterChip
            active={startingPoint === 'blank'}
            onClick={() => setStartingPoint('blank')}
            label="Montar do zero"
          />
        </div>
      )}

      {startingPoint === 'copy' ? (
        <WorkoutsToCopy
          workouts={reusableWorkouts}
          recipient={recipient}
          onDuplicate={onDuplicate}
          onUseExisting={onUseExisting}
        />
      ) : (
        <BlankWorkoutForm onCreated={onCreated} />
      )}
    </section>
  );
}

function WorkoutsToCopy({
  workouts,
  recipient,
  onDuplicate,
  onUseExisting,
}: {
  workouts: Workout[];
  recipient: Assignee | null;
  onDuplicate: (workout: Workout) => Promise<void>;
  onUseExisting: (workout: Workout) => void;
}) {
  const [searchText, setSearchText] = useState('');
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const normalizedSearch = searchText.trim().toLocaleLowerCase('pt-BR');
  const matchingWorkouts = workouts.filter((workout) =>
    [workout.name, workout.program?.name, ...(workout.assignees ?? []).map(({ name }) => name)]
      .join(' ')
      .toLocaleLowerCase('pt-BR')
      .includes(normalizedSearch),
  );

  async function duplicate(workout: Workout) {
    setDuplicatingId(workout.id);
    try {
      await onDuplicate(workout);
    } finally {
      setDuplicatingId(null);
    }
  }

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-medium text-muted">
        A cópia abre pronta para ajustar. O treino original não muda.
      </p>
      <input
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        placeholder="Buscar por treino, programa ou aluno"
        aria-label="Buscar treino para copiar"
        className={INPUT_CLASS_NAME}
      />
      {matchingWorkouts.length === 0 && (
        <EmptyState
          title="Nenhum treino com essa busca"
          action={{ label: 'Limpar busca', onClick: () => setSearchText('') }}
          isInline
        />
      )}
      <ul className="divide-y divide-line">
        {matchingWorkouts.map((workout) => (
          <li key={workout.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <div className="min-w-[150px] flex-1">
              <p className="break-words text-sm font-extrabold">{workout.name}</p>
              <p className="text-[13px] font-semibold text-muted">
                {describeExerciseCount(workout)}
                {workout.assignees?.length ? `, com ${describeRecipients(workout.assignees)}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              {recipient && (
                <button
                  type="button"
                  onClick={() => onUseExisting(workout)}
                  className="min-h-[40px] rounded-xl bg-chip px-3.5 text-[13px] font-extrabold text-ink"
                >
                  Usar este
                </button>
              )}
              <button
                type="button"
                disabled={duplicatingId !== null}
                onClick={() => void duplicate(workout)}
                className="min-h-[40px] rounded-xl bg-brand px-3.5 text-[13px] font-extrabold text-white disabled:opacity-60"
              >
                {duplicatingId === workout.id ? 'Copiando…' : 'Copiar'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function BlankWorkoutForm({ onCreated }: { onCreated: (workout: Workout) => Promise<void> }) {
  const { values, update, discard } = useFormDraft<{ name: string; dayOfWeek: number | null }>(
    'novo-treino',
    () => ({ name: '', dayOfWeek: null }),
  );
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<'name'>();
  const [isCreating, setIsCreating] = useState(false);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = values.name.trim();
    const hasErrors = showFieldErrors({ name: name ? undefined : 'Dê um nome ao treino.' });
    if (isCreating || hasErrors) return;

    setIsCreating(true);
    try {
      const createdWorkout = await workoutsApi.create({
        name,
        dayOfWeek: values.dayOfWeek ?? undefined,
      });
      discard();
      await onCreated(createdWorkout);
    } catch (error) {
      showRequestError(error, [{ pattern: /nome/i, field: 'name' }]);
      setIsCreating(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void create(event)}
      noValidate
      className="space-y-3"
    >
      <TextField
        label="Nome do treino"
        error={fieldErrors.name}
        value={values.name}
        onChange={(event) => {
          clearField('name');
          update({ name: event.target.value });
        }}
        placeholder="Inferiores A"
        maxLength={80}
      />
      <div className="flex flex-wrap gap-1.5">
        <FilterChip
          active={values.dayOfWeek === null}
          onClick={() => update({ dayOfWeek: null })}
          label="Sem dia"
        />
        {WEEKDAYS.map((weekday) => (
          <FilterChip
            key={weekday}
            active={values.dayOfWeek === weekday}
            onClick={() => update({ dayOfWeek: weekday })}
            label={shortWeekdayLabel(weekday)}
          />
        ))}
      </div>
      <FormError>{generalError}</FormError>
      <button
        type="submit"
        disabled={isCreating}
        className="min-h-[48px] w-full rounded-xl bg-brand text-sm font-extrabold text-white disabled:opacity-50"
      >
        {isCreating ? 'Criando…' : 'Criar e escolher exercícios'}
      </button>
    </form>
  );
}
