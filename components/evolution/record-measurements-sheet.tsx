'use client';

import { type FormEvent, useId, useState } from 'react';
import type { BodyMeasurement, BodyMeasurementType, MeasurementsPayload } from '@/lib/types';
import type { FieldErrors } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { formatDay } from '@/lib/evolution/dates';
import {
  latestOf,
  MEASUREMENT_ERROR_RULES,
  MEASUREMENT_KINDS,
  type MeasurementField,
} from '@/lib/evolution/measurements';
import { formatNumber, parseNumber } from '@/lib/evolution/numbers';
import { FormError, TextField } from '@/components/ui/form-field';
import { SheetDialog } from '@/components/ui/sheet-dialog';

const EMPTY_VALUES = Object.fromEntries(MEASUREMENT_KINDS.map(({ type }) => [type, ''])) as Record<
  BodyMeasurementType,
  string
>;

/** Registrar o peso e as medidas de um dia. Só o que for preenchido é salvo. */
export function RecordMeasurementsSheet({
  draftKey,
  todayKey,
  measurements,
  save,
  onClose,
  onSaved,
}: {
  draftKey: string;
  todayKey: string;
  measurements: BodyMeasurement[];
  save: (payload: MeasurementsPayload) => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const formId = useId();
  const { values, update, discard } = useFormDraft(draftKey, () => ({
    ...EMPTY_VALUES,
    dayKey: todayKey,
  }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<MeasurementField>();
  const [nothingFilled, setNothingFilled] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const filledKinds = MEASUREMENT_KINDS.filter(({ type }) => values[type].trim() !== '');
    setNothingFilled(filledKinds.length === 0);
    const errors: FieldErrors<MeasurementField> = {
      dayKey: describeDayProblem(values.dayKey, todayKey),
    };
    for (const { type } of filledKinds) {
      if (parseNumber(values[type]) === null) errors[type] = 'Escreva só o número, como 71,5.';
    }
    if (showFieldErrors(errors) || filledKinds.length === 0) return;

    setIsSaving(true);
    try {
      await save({
        dayKey: values.dayKey,
        values: filledKinds.map(({ type }) => ({ type, value: parseNumber(values[type])! })),
      });
      discard();
      onSaved();
    } catch (error) {
      showRequestError(error, MEASUREMENT_ERROR_RULES);
      setIsSaving(false);
    }
  }

  return (
    <SheetDialog
      title="Registrar medidas"
      description="Preencha só o que você mediu."
      onClose={onClose}
      footer={
        <button
          type="submit"
          form={formId}
          disabled={isSaving}
          className="min-h-[48px] w-full rounded-xl bg-brand text-[15px] font-extrabold text-white disabled:opacity-60"
        >
          {isSaving ? 'Salvando…' : 'Salvar medidas'}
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
        <TextField
          label="Dia"
          type="date"
          max={todayKey}
          value={values.dayKey}
          error={fieldErrors.dayKey}
          onChange={(event) => {
            clearField('dayKey');
            update({ dayKey: event.target.value });
          }}
        />
        <div className="grid grid-cols-2 gap-x-3 gap-y-4">
          {MEASUREMENT_KINDS.map(({ type, label, unit }) => {
            const latest = latestOf(measurements, type);
            return (
              <TextField
                key={type}
                label={`${label} (${unit})`}
                inputMode="decimal"
                autoComplete="off"
                value={values[type]}
                error={fieldErrors[type]}
                hint={
                  latest && `Última: ${formatNumber(latest.value)} em ${formatDay(latest.dayKey)}`
                }
                onChange={(event) => {
                  clearField(type);
                  setNothingFilled(false);
                  update({ [type]: event.target.value });
                }}
              />
            );
          })}
        </div>
        <FormError>
          {nothingFilled ? 'Preencha pelo menos uma medida para salvar.' : generalError}
        </FormError>
      </form>
    </SheetDialog>
  );
}

function describeDayProblem(dayKey: string, todayKey: string): string | undefined {
  if (!dayKey) return 'Escolha o dia em que mediu.';
  return dayKey > todayKey ? 'O dia não pode ser no futuro.' : undefined;
}
