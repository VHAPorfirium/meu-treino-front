'use client';

import { type FormEvent, useState } from 'react';
import type { Exercise } from '@/lib/types';
import { exercisesApi, muscleGroupsApi } from '@/lib/api/endpoints';
import type { ErrorRule } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { FormError, FormField, TextField } from '@/components/ui/form-field';

type ExerciseField = 'name' | 'muscleGroupId' | 'target' | 'equipment' | 'instructions';

const EXERCISE_ERROR_RULES: ErrorRule<ExerciseField>[] = [
  { pattern: /grupo muscular/i, field: 'muscleGroupId' },
  { pattern: /músculo/i, field: 'target' },
  { pattern: /equipamento/i, field: 'equipment' },
  { pattern: /instruções/i, field: 'instructions' },
  { pattern: /nome|exercício/i, field: 'name' },
];

/** Exercício próprio do personal, que não existe no catálogo. */
export function CreateExerciseForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (exercise: Exercise) => void;
}) {
  const { values, update, discard } = useFormDraft('novo-exercicio', () => ({
    name: '',
    muscleGroupId: '',
    target: '',
    equipment: '',
    instructions: '',
  }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<ExerciseField>();
  const muscleGroups = useAsyncData(muscleGroupsApi.list);
  const [isSaving, setIsSaving] = useState(false);

  function changeField(field: ExerciseField, value: string) {
    clearField(field);
    update({ [field]: value });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = values.name.trim();
    const target = values.target.trim();
    const hasErrors = showFieldErrors({
      name: name.length < 2 ? 'Escreva o nome do exercício.' : undefined,
      muscleGroupId: values.muscleGroupId ? undefined : 'Escolha o grupo muscular.',
      target: target.length < 2 ? 'Escreva o músculo principal, como quadríceps.' : undefined,
    });
    if (isSaving || hasErrors) return;

    setIsSaving(true);
    try {
      const createdExercise = await exercisesApi.create({
        name,
        muscleGroupId: values.muscleGroupId,
        target,
        equipment: values.equipment.trim() || undefined,
        instructions: values.instructions.trim() || undefined,
      });
      discard();
      onCreated(createdExercise);
    } catch (error) {
      showRequestError(error, EXERCISE_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void save(event)}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <h2 className="text-lg font-extrabold text-ink">Novo exercício</h2>
        <p className="mt-0.5 text-sm font-medium text-muted">Só você e seus alunos veem.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome"
          error={fieldErrors.name}
          value={values.name}
          onChange={(event) => changeField('name', event.target.value)}
          placeholder="Agachamento búlgaro com halteres"
          maxLength={120}
        />
        <FormField
          label="Grupo muscular"
          error={
            fieldErrors.muscleGroupId ??
            (muscleGroups.hasFailed ? 'Os grupos não carregaram. Tente de novo.' : undefined)
          }
          labelAction={
            muscleGroups.hasFailed && (
              <button
                type="button"
                onClick={() => void muscleGroups.reload()}
                className="text-sm font-bold text-brand-ink"
              >
                Tentar de novo
              </button>
            )
          }
        >
          {(controlProps) => (
            <select
              {...controlProps}
              value={values.muscleGroupId}
              onChange={(event) => changeField('muscleGroupId', event.target.value)}
            >
              <option value="">{muscleGroups.data ? 'Escolha um grupo' : 'Carregando'}</option>
              {muscleGroups.data?.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.displayName}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <TextField
          label="Músculo principal"
          error={fieldErrors.target}
          value={values.target}
          onChange={(event) => changeField('target', event.target.value)}
          placeholder="Quadríceps"
          maxLength={80}
        />
        <TextField
          label="Equipamento (opcional)"
          error={fieldErrors.equipment}
          value={values.equipment}
          onChange={(event) => changeField('equipment', event.target.value)}
          placeholder="Halteres"
          maxLength={80}
        />
      </div>
      <FormField label="Como executar (opcional)" error={fieldErrors.instructions}>
        {(controlProps) => (
          <textarea
            {...controlProps}
            value={values.instructions}
            onChange={(event) => changeField('instructions', event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Postura, cadência ou amplitude"
          />
        )}
      </FormField>

      <FormError>{generalError}</FormError>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <button
          type="button"
          onClick={() => {
            discard();
            onCancel();
          }}
          className="min-h-[48px] rounded-xl bg-chip px-5 text-sm font-extrabold text-ink"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-[48px] flex-1 rounded-xl bg-brand px-6 text-sm font-extrabold text-white shadow-brand disabled:opacity-60 sm:flex-none"
        >
          {isSaving ? 'Salvando…' : 'Salvar exercício'}
        </button>
      </div>
    </form>
  );
}
