'use client';

import { type FormEvent, useState } from 'react';
import type { CreateProgramPayload, ProgramType } from '@/lib/types';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import { ProgramTypeSelector } from './program-type-selector';
import {
  retryWhenFailed,
  SelectableChipList,
  type SelectableChipOption,
  toggleIdInSet,
} from './selectable-chip-list';
import { canApplyProgramWorkouts } from '@/lib/workout/empty-workout-guard';
import { FormError, FormField, TextField } from '@/components/ui/form-field';
import type { ErrorRule } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { newWorkoutHref } from '@/lib/navigation/dashboard-links';

type ProgramField = 'name' | 'duration' | 'workouts' | 'trainees';

const PROGRAM_ERROR_RULES: ErrorRule<ProgramField>[] = [
  { pattern: /duração|dias|semanas/i, field: 'duration' },
  { pattern: /nome/i, field: 'name' },
  { pattern: /aluno|participante/i, field: 'trainees' },
  { pattern: /treino|exercício/i, field: 'workouts' },
];

interface ProgramDraft {
  name: string;
  description: string;
  type: ProgramType;
  duration: string;
  workoutIds: Set<string>;
  traineeIds: Set<string>;
}

/** Formulário de criação: nome, tipo, duração (só quando o tipo pede), treinos e alunos. */
export function ProgramForm({
  workoutOptions: loadedWorkoutOptions,
  traineeOptions,
  suggestedTraineeId,
  onSubmit,
  onCancel,
}: {
  workoutOptions: AsyncResource<SelectableChipOption[]>;
  traineeOptions: AsyncResource<SelectableChipOption[]>;
  /** Aluno que já vem marcado, quando a pessoa veio da ficha dele. */
  suggestedTraineeId: string;
  onSubmit: (payload: CreateProgramPayload) => Promise<void>;
  onCancel: () => void;
}) {
  const workoutOptions = loadedWorkoutOptions.data;
  const { values, update, discard } = useFormDraft<ProgramDraft>(
    `novo-programa-${suggestedTraineeId}`,
    () => ({
      name: '',
      description: '',
      type: 'CONTINUOUS',
      duration: '',
      workoutIds: new Set(),
      traineeIds: new Set(suggestedTraineeId ? [suggestedTraineeId] : []),
    }),
  );
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<ProgramField>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectedTypeRule = PROGRAM_TYPE_RULES[values.type];

  function changeProgramType(programType: ProgramType) {
    clearField('duration');
    // a duração de um tipo não vale para o outro (o back recusaria)
    update({ type: programType, duration: '' });
  }

  function describeDurationProblem(): string | undefined {
    if (!selectedTypeRule.durationField) return undefined;
    const duration = Number(values.duration);
    const maximumDuration = selectedTypeRule.maximumDuration ?? Infinity;
    if (Number.isInteger(duration) && duration >= 1 && duration <= maximumDuration)
      return undefined;
    return `Escreva a duração em ${selectedTypeRule.durationUnitLabel}, de 1 a ${maximumDuration}.`;
  }

  function describeWorkoutsProblem(): string | undefined {
    if (values.traineeIds.size === 0) return undefined;
    const selectedWorkouts = (workoutOptions ?? [])
      .filter((option) => values.workoutIds.has(option.id))
      .map((option) => ({
        name: option.label.replace(/\s*·\s*sem exercícios$/i, ''),
        exerciseCount: option.exerciseCount ?? 1,
      }));
    return canApplyProgramWorkouts(selectedWorkouts).reason ?? undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hasErrors = showFieldErrors({
      name: values.name.trim() ? undefined : 'Dê um nome ao programa.',
      duration: describeDurationProblem(),
      workouts: describeWorkoutsProblem(),
    });
    if (isSubmitting || hasErrors) return;

    setIsSubmitting(true);
    try {
      await onSubmit({
        name: values.name.trim(),
        description: values.description.trim() || undefined,
        type: values.type,
        workoutIds: Array.from(values.workoutIds),
        userIds: Array.from(values.traineeIds),
        ...(selectedTypeRule.durationField
          ? { [selectedTypeRule.durationField]: Number(values.duration) }
          : {}),
      });
      discard();
    } catch (error) {
      showRequestError(error, PROGRAM_ERROR_RULES);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4"
    >
      <TextField
        label="Nome"
        error={fieldErrors.name}
        value={values.name}
        onChange={(event) => {
          clearField('name');
          update({ name: event.target.value });
        }}
        placeholder="Desafio 30 dias: pernas de aço"
      />
      <FormField label="Descrição (opcional)">
        {(controlProps) => (
          <textarea
            {...controlProps}
            value={values.description}
            onChange={(event) => update({ description: event.target.value })}
            rows={2}
          />
        )}
      </FormField>

      <ProgramTypeSelector selectedProgramType={values.type} onChange={changeProgramType} />

      {selectedTypeRule.durationField && (
        <TextField
          label={`Duração em ${selectedTypeRule.durationUnitLabel}`}
          error={fieldErrors.duration}
          type="number"
          inputMode="numeric"
          min={1}
          max={selectedTypeRule.maximumDuration ?? undefined}
          value={values.duration}
          onChange={(event) => {
            clearField('duration');
            update({ duration: event.target.value });
          }}
          placeholder={values.type === 'CHALLENGE' ? '30' : '4'}
        />
      )}

      <SelectableChipList
        title="Treinos do programa"
        options={workoutOptions}
        onRetry={retryWhenFailed(loadedWorkoutOptions)}
        selectedIds={values.workoutIds}
        onToggle={(workoutId) => {
          clearField('workouts');
          update({ workoutIds: toggleIdInSet(values.workoutIds, workoutId) });
        }}
        error={fieldErrors.workouts}
        emptyMessage="Nenhum treino criado ainda"
        emptyAction={{ label: 'Montar um treino', href: newWorkoutHref() }}
      />

      <SelectableChipList
        title="Alunos participantes"
        options={traineeOptions.data}
        onRetry={retryWhenFailed(traineeOptions)}
        selectedIds={values.traineeIds}
        onToggle={(traineeId) => {
          clearField('trainees');
          update({ traineeIds: toggleIdInSet(values.traineeIds, traineeId) });
        }}
        error={fieldErrors.trainees}
        emptyMessage="Você ainda não tem alunos"
        emptyAction={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
      />
      <p className="text-xs font-semibold text-muted2">
        Quem já estiver em outro programa sai dele e entra neste. Os treinos escolhidos aparecem na
        hora para os alunos.
      </p>

      <FormError>{generalError}</FormError>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => {
            discard();
            onCancel();
          }}
          className="flex-1 rounded-xl border-2 border-ink py-2.5 text-sm font-extrabold"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
        >
          {isSubmitting
            ? 'Salvando…'
            : selectedTypeRule.hasDeadline
              ? `Ativar ${selectedTypeRule.label.toLowerCase()}`
              : 'Criar programa'}
        </button>
      </div>
    </form>
  );
}
