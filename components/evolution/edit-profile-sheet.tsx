'use client';

import { type FormEvent, useId, useState } from 'react';
import type { TraineeGoal, TraineeProfileSummary } from '@/lib/types';
import { evolutionApi } from '@/lib/api/endpoints';
import type { FieldErrors } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { formatNumber, parseNumber } from '@/lib/evolution/numbers';
import {
  formatHeight,
  GOAL_OPTIONS,
  parseHeight,
  PROFILE_ERROR_RULES,
  type ProfileField,
} from '@/lib/evolution/profile';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { FormError, FormField, TextField } from '@/components/ui/form-field';
import { SheetDialog } from '@/components/ui/sheet-dialog';

const MAXIMUM_GOAL_LENGTH = 200;

/** O aluno conta e corrige o próprio resumo, sem depender do personal. */
export function EditProfileSheet({
  profile,
  currentWeight,
  onClose,
  onSaved,
}: {
  profile: TraineeProfileSummary;
  currentWeight?: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const formId = useId();
  const currentWeightText = currentWeight === undefined ? '' : formatNumber(currentWeight);
  const { values, update, discard } = useFormDraft('meu-resumo', () => ({
    goal: profile.goal,
    goalDetails: profile.goalDetails ?? '',
    height:
      profile.heightInCentimeters === null
        ? ''
        : formatHeight(profile.heightInCentimeters).replace(' m', ''),
    currentWeight: currentWeightText,
    targetWeight: profile.targetWeight === null ? '' : formatNumber(profile.targetWeight),
  }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<ProfileField>();
  const [isSaving, setIsSaving] = useState(false);

  function changeNumber(field: ProfileField, text: string) {
    clearField(field);
    update({ [field]: text });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const errors: FieldErrors<ProfileField> = {
      height: describeNumberProblem(values.height, '1,70'),
      currentWeight: describeNumberProblem(values.currentWeight, '71,5'),
      targetWeight: describeNumberProblem(values.targetWeight, '68'),
    };
    if (showFieldErrors(errors)) return;

    const newWeight = parseNumber(values.currentWeight);
    setIsSaving(true);
    try {
      await evolutionApi.updateProfile({
        goal: values.goal,
        goalDetails: values.goalDetails.trim() || null,
        heightInCentimeters: parseHeight(values.height),
        targetWeight: parseNumber(values.targetWeight),
        // peso igual ao de antes não vira uma medida nova
        ...(newWeight !== null && values.currentWeight !== currentWeightText
          ? { currentWeight: newWeight }
          : {}),
      });
      discard();
      onSaved();
    } catch (error) {
      showRequestError(error, PROFILE_ERROR_RULES);
      setIsSaving(false);
    }
  }

  return (
    <SheetDialog
      title="Meu resumo"
      description="Só você e o seu personal veem."
      onClose={onClose}
      footer={
        <button
          type="submit"
          form={formId}
          disabled={isSaving}
          className="min-h-[48px] w-full rounded-xl bg-brand text-[15px] font-extrabold text-white disabled:opacity-60"
        >
          {isSaving ? 'Salvando…' : 'Salvar resumo'}
        </button>
      }
    >
      <form
        id={formId}
        ref={formRef}
        onSubmit={(event) => void submit(event)}
        noValidate
        className="space-y-4"
      >
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-ink">Objetivo</legend>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_OPTIONS.map(({ value, label }) => (
              <FilterChip
                key={value}
                active={values.goal === value}
                onClick={() => update({ goal: toggleGoal(values.goal, value) })}
                label={label}
              />
            ))}
          </div>
        </fieldset>
        <FormField label="Com suas palavras (opcional)">
          {({ className, ...controlProps }) => (
            <textarea
              {...controlProps}
              rows={2}
              maxLength={MAXIMUM_GOAL_LENGTH}
              value={values.goalDetails}
              onChange={(event) => update({ goalDetails: event.target.value })}
              placeholder="Ex.: correr 5 km em maio"
              className={`${className} resize-none`}
            />
          )}
        </FormField>
        <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4">
          <TextField
            label="Peso atual (kg)"
            inputMode="decimal"
            autoComplete="off"
            value={values.currentWeight}
            error={fieldErrors.currentWeight}
            onChange={(event) => changeNumber('currentWeight', event.target.value)}
          />
          <TextField
            label="Peso desejado (kg)"
            inputMode="decimal"
            autoComplete="off"
            value={values.targetWeight}
            error={fieldErrors.targetWeight}
            onChange={(event) => changeNumber('targetWeight', event.target.value)}
          />
          <TextField
            label="Altura (m)"
            inputMode="decimal"
            autoComplete="off"
            value={values.height}
            error={fieldErrors.height}
            onChange={(event) => changeNumber('height', event.target.value)}
          />
        </div>
        <FormError>{generalError}</FormError>
      </form>
    </SheetDialog>
  );
}

/** Tocar de novo no objetivo escolhido desmarca. */
const toggleGoal = (currentGoal: TraineeGoal | null, tappedGoal: TraineeGoal) =>
  currentGoal === tappedGoal ? null : tappedGoal;

function describeNumberProblem(text: string, example: string): string | undefined {
  if (text.trim() === '' || parseNumber(text) !== null) return undefined;
  return `Escreva só o número, como ${example}.`;
}
