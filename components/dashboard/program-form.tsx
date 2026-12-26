'use client';

import { useState } from 'react';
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
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { newWorkoutHref } from '@/lib/navigation/dashboard-links';

const INPUT_CLASS_NAME =
  'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none';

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
  const [programName, setProgramName] = useState('');
  const [programDescription, setProgramDescription] = useState('');
  const [selectedProgramType, setSelectedProgramType] = useState<ProgramType>('CONTINUOUS');
  const [durationValue, setDurationValue] = useState('');
  const [selectedWorkoutIds, setSelectedWorkoutIds] = useState<Set<string>>(new Set());
  const [selectedTraineeIds, setSelectedTraineeIds] = useState<Set<string>>(
    new Set(suggestedTraineeId ? [suggestedTraineeId] : []),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const selectedTypeRule = PROGRAM_TYPE_RULES[selectedProgramType];

  function handleProgramTypeChange(programType: ProgramType) {
    setSelectedProgramType(programType);
    // a duração de um tipo não vale para o outro (o back recusaria)
    setDurationValue('');
  }

  function buildPayload(): CreateProgramPayload | string {
    if (!programName.trim()) return 'Dê um nome ao programa.';

    const payload: CreateProgramPayload = {
      name: programName.trim(),
      description: programDescription.trim() || undefined,
      type: selectedProgramType,
      workoutIds: Array.from(selectedWorkoutIds),
      userIds: Array.from(selectedTraineeIds),
    };

    if (selectedTraineeIds.size > 0) {
      const selectedWorkoutDetails = (workoutOptions ?? [])
        .filter((opt) => selectedWorkoutIds.has(opt.id))
        .map((opt) => ({
          name: opt.label.replace(/\s*·\s*sem exercícios$/i, ''),
          exerciseCount: opt.exerciseCount ?? 1,
        }));
      const applyGuard = canApplyProgramWorkouts(selectedWorkoutDetails);
      if (!applyGuard.allowed) {
        return applyGuard.reason!;
      }
    }

    if (selectedTypeRule.durationField) {
      const parsedDuration = Number(durationValue);
      const maximumDuration = selectedTypeRule.maximumDuration ?? Infinity;
      if (!Number.isInteger(parsedDuration) || parsedDuration < 1 || parsedDuration > maximumDuration) {
        return `Informe a duração em ${selectedTypeRule.durationUnitLabel} (1 a ${maximumDuration}).`;
      }
      payload[selectedTypeRule.durationField] = parsedDuration;
    }
    return payload;
  }

  async function handleSubmit() {
    const payloadOrMessage = buildPayload();
    if (typeof payloadOrMessage === 'string') {
      setValidationMessage(payloadOrMessage);
      return;
    }
    setValidationMessage(null);
    setIsSubmitting(true);
    try {
      await onSubmit(payloadOrMessage);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-line bg-card p-4">
      <input
        value={programName}
        onChange={(event) => setProgramName(event.target.value)}
        placeholder="Nome (ex: Desafio 30 Dias: Pernas de Aço)"
        className={INPUT_CLASS_NAME}
      />
      <textarea
        value={programDescription}
        onChange={(event) => setProgramDescription(event.target.value)}
        placeholder="Descrição (opcional)"
        rows={2}
        className={INPUT_CLASS_NAME}
      />

      <ProgramTypeSelector
        selectedProgramType={selectedProgramType}
        onChange={handleProgramTypeChange}
      />

      {selectedTypeRule.durationField && (
        <label className="block">
          <span className="mb-1.5 block text-xs font-extrabold text-muted2">
            Duração ({selectedTypeRule.durationUnitLabel})
          </span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={selectedTypeRule.maximumDuration ?? undefined}
            value={durationValue}
            onChange={(event) => setDurationValue(event.target.value)}
            placeholder={selectedProgramType === 'CHALLENGE' ? '30' : '4'}
            className={`${INPUT_CLASS_NAME} max-w-[160px]`}
          />
        </label>
      )}

      <SelectableChipList
        title="Treinos do programa"
        options={workoutOptions}
        onRetry={retryWhenFailed(loadedWorkoutOptions)}
        selectedIds={selectedWorkoutIds}
        onToggle={(workoutId) => setSelectedWorkoutIds((current) => toggleIdInSet(current, workoutId))}
        emptyMessage="Nenhum treino criado ainda"
        emptyAction={{ label: 'Montar um treino', href: newWorkoutHref() }}
      />

      <SelectableChipList
        title="Alunos participantes"
        options={traineeOptions.data}
        onRetry={retryWhenFailed(traineeOptions)}
        selectedIds={selectedTraineeIds}
        onToggle={(traineeId) => setSelectedTraineeIds((current) => toggleIdInSet(current, traineeId))}
        emptyMessage="Você ainda não tem alunos"
        emptyAction={{ label: 'Cadastrar ou convidar', href: '/dashboard/alunos' }}
      />
      <p className="text-xs font-semibold text-muted2">
        Quem já estiver em outro programa sai dele e entra neste. Os treinos escolhidos aparecem
        na hora para os alunos.
      </p>

      {validationMessage && (
        <p className="text-sm font-semibold text-brand-ink">{validationMessage}</p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-xl border-2 border-ink py-2.5 text-sm font-extrabold"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={handleSubmit}
          className="flex-1 rounded-xl bg-brand py-2.5 text-sm font-extrabold text-white disabled:opacity-60"
        >
          {isSubmitting
            ? 'Salvando…'
            : selectedTypeRule.hasDeadline
              ? `Ativar ${selectedTypeRule.label.toLowerCase()}`
              : 'Criar programa'}
        </button>
      </div>
    </div>
  );
}
