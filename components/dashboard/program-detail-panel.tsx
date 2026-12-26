'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { ProgramAssignmentDetail, ProgramStatus, TrainingProgram } from '@/lib/types';
import { programsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { PROGRAM_TYPE_RULES } from '@/lib/programs/program-type-rules';
import {
  retryWhenFailed,
  SelectableChipList,
  type SelectableChipOption,
  toggleIdInSet,
} from './selectable-chip-list';
import { canApplyProgramWorkouts } from '@/lib/workout/empty-workout-guard';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { EmptyState } from '@/components/ui/screen-states';
import { newWorkoutHref, traineeProfileHref } from '@/lib/navigation/dashboard-links';
import { WorkoutPreviewById } from './workout-preview-modal';
import { NavIcon } from '@/components/ui/nav-icons';

const STATUS_LABEL: Record<ProgramStatus, string> = {
  ACTIVE: 'Em andamento',
  COMPLETED: 'Concluído',
  ARCHIVED: 'Encerrado',
};

const STATUS_CLASS_NAME: Record<ProgramStatus, string> = {
  ACTIVE: 'bg-done-bg text-done-ink',
  COMPLETED: 'bg-gold-bg text-gold',
  ARCHIVED: 'bg-chip text-muted',
};

function describeErrorMessage(error: unknown, fallbackMessage: string) {
  return error instanceof ApiError ? error.message : fallbackMessage;
}

/** Painel expandido de um programa: participantes e progresso, treinos, excluir. */
export function ProgramDetailPanel({
  program,
  workoutOptions: loadedWorkoutOptions,
  traineeOptions: loadedTraineeOptions,
  suggestedTraineeId,
  onChanged,
  onDeleted,
}: {
  program: TrainingProgram;
  workoutOptions: AsyncResource<SelectableChipOption[]>;
  traineeOptions: AsyncResource<SelectableChipOption[]>;
  /** Aluno que já vem marcado, quando a pessoa veio da ficha dele. */
  suggestedTraineeId: string;
  onChanged: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const workoutOptions = loadedWorkoutOptions.data;
  const traineeOptions = loadedTraineeOptions.data;
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewedWorkoutId, setPreviewedWorkoutId] = useState<string | null>(null);
  const [traineeIdsToAdd, setTraineeIdsToAdd] = useState<Set<string>>(() => {
    const isAlreadyIn = program.assignments.some(
      ({ userId, status }) => userId === suggestedTraineeId && status !== 'ARCHIVED',
    );
    return new Set(suggestedTraineeId && !isAlreadyIn ? [suggestedTraineeId] : []);
  });
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const programWorkoutIds = new Set(program.workouts.map((workout) => workout.id));
  const currentParticipants = program.assignments.filter(
    (assignment) => assignment.status !== 'ARCHIVED',
  );
  const activeParticipants = currentParticipants.filter(
    (assignment) => assignment.status === 'ACTIVE',
  );
  const pastParticipants = program.assignments.filter(
    (assignment) => assignment.status === 'ARCHIVED',
  );
  const currentParticipantIds = new Set(currentParticipants.map((assignment) => assignment.userId));
  const traineesAvailableToAdd =
    traineeOptions?.filter((trainee) => !currentParticipantIds.has(trainee.id)) ?? null;

  const exerciseCountByWorkoutId = new Map(
    (workoutOptions ?? []).map((opt) => [opt.id, opt.exerciseCount]),
  );
  const applyGuard = canApplyProgramWorkouts(
    program.workouts.map((workout) => ({
      name: workout.name,
      exerciseCount:
        workout._count?.exercises ?? exerciseCountByWorkoutId.get(workout.id) ?? 1,
    })),
  );
  const scopedWorkoutOptions = workoutOptions
    ? workoutOptions.map((opt) =>
        activeParticipants.length > 0 && opt.exerciseCount === 0
          ? { ...opt, disabled: true }
          : opt,
      )
    : null;

  async function runAction(action: () => Promise<unknown>, fallbackMessage: string) {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      await action();
      await onChanged();
    } catch (error) {
      setErrorMessage(describeErrorMessage(error, fallbackMessage));
    } finally {
      setIsBusy(false);
    }
  }

  function toggleProgramWorkout(workoutId: string) {
    const isAdding = !programWorkoutIds.has(workoutId);
    const targetOption = workoutOptions?.find((opt) => opt.id === workoutId);
    if (isAdding && activeParticipants.length > 0 && targetOption?.exerciseCount === 0) {
      setErrorMessage(
        'Adicione pelo menos um exercício antes de aplicar este treino aos alunos do programa.',
      );
      return;
    }
    const nextWorkoutIds = toggleIdInSet(programWorkoutIds, workoutId);
    void runAction(
      () => programsApi.update(program.id, { workoutIds: Array.from(nextWorkoutIds) }),
      'Não foi possível salvar os treinos',
    );
  }

  function addSelectedTrainees() {
    if (traineeIdsToAdd.size === 0) return;
    if (!applyGuard.allowed) {
      setErrorMessage(applyGuard.reason);
      return;
    }
    void runAction(async () => {
      await programsApi.assign(program.id, Array.from(traineeIdsToAdd));
      setTraineeIdsToAdd(new Set());
    }, 'Não foi possível adicionar os alunos');
  }

  function confirmArchiveParticipant(assignment: ProgramAssignmentDetail) {
    setConfirmArchiveId(null);
    void runAction(
      () => programsApi.archiveAssignment(assignment.id),
      'Não foi possível encerrar a participação',
    );
  }

  async function confirmDeleteProgram() {
    setIsBusy(true);
    setErrorMessage(null);
    try {
      await programsApi.remove(program.id);
      setConfirmDelete(false);
      await onDeleted();
    } catch (error) {
      setErrorMessage(describeErrorMessage(error, 'Não foi possível excluir'));
      setIsBusy(false);
    }
  }

  const hasNoTrainees = traineeOptions?.length === 0;

  return (
    <div className="mt-4 space-y-5 border-t border-line pt-4">
      {program.description && <p className="text-sm text-muted">{program.description}</p>}

      {program.workouts.length > 0 && (
        <section>
          <h3 className="mb-1.5 text-sm font-extrabold">Ver como o aluno vê</h3>
          <div className="flex flex-wrap gap-1.5">
            {program.workouts.map((workout) => (
              <button
                key={workout.id}
                type="button"
                onClick={() => setPreviewedWorkoutId(workout.id)}
                className="inline-flex min-h-[40px] max-w-full items-center gap-1 rounded-xl border border-line bg-paper px-3.5 text-left text-[13px] font-bold text-ink"
              >
                {workout.name}
                <NavIcon name="chevron-right" className="h-3.5 w-3.5 shrink-0 text-muted" />
              </button>
            ))}
          </div>
        </section>
      )}
      {previewedWorkoutId && (
        <WorkoutPreviewById
          workoutId={previewedWorkoutId}
          onClose={() => setPreviewedWorkoutId(null)}
        />
      )}

      <section className="space-y-2">
        <p className="text-xs font-extrabold text-muted2">Participantes</p>
        {currentParticipants.length === 0 && (
          <EmptyState title="Nenhum aluno neste programa" isInline>
            Escolha abaixo quem vai participar.
          </EmptyState>
        )}
        {currentParticipants.map((assignment) => (
          <ParticipantRow
            key={assignment.id}
            assignment={assignment}
            programName={program.name}
            hasDeadline={PROGRAM_TYPE_RULES[program.type].hasDeadline}
            disabled={isBusy}
            confirming={confirmArchiveId === assignment.id}
            onRequestArchive={() =>
              setConfirmArchiveId((prev) => (prev === assignment.id ? null : assignment.id))
            }
            onCancelArchive={() => setConfirmArchiveId(null)}
            onConfirmArchive={() => confirmArchiveParticipant(assignment)}
          />
        ))}
        {pastParticipants.length > 0 && (
          <p className="text-xs font-semibold text-muted2">
            Já participaram: {pastParticipants.map((assignment) => assignment.user.name).join(', ')}
          </p>
        )}
      </section>

      <section className="space-y-2">
        {!applyGuard.allowed && (
          <p className="rounded-xl border border-gold/40 bg-gold-bg px-3 py-2 text-xs font-bold text-gold">
            {applyGuard.reason}
          </p>
        )}
        <SelectableChipList
          title="Adicionar alunos"
          options={traineesAvailableToAdd}
          onRetry={retryWhenFailed(loadedTraineeOptions)}
          selectedIds={traineeIdsToAdd}
          onToggle={(traineeId) => setTraineeIdsToAdd((current) => toggleIdInSet(current, traineeId))}
          emptyMessage={
            hasNoTrainees ? 'Você ainda não tem alunos' : 'Todos os seus alunos já estão aqui'
          }
          emptyAction={
            hasNoTrainees ? { label: 'Cadastrar ou convidar', href: '/dashboard/alunos' } : undefined
          }
          disabled={isBusy || !applyGuard.allowed}
        />
        {traineeIdsToAdd.size > 0 && (
          <button
            type="button"
            disabled={isBusy || !applyGuard.allowed}
            onClick={addSelectedTrainees}
            className="rounded-xl bg-brand px-4 min-h-[40px] text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Colocar {traineeIdsToAdd.size} aluno{traineeIdsToAdd.size > 1 ? 's' : ''} no programa
          </button>
        )}
      </section>

      <SelectableChipList
        title="Treinos do programa (salva ao tocar)"
        options={scopedWorkoutOptions}
        onRetry={retryWhenFailed(loadedWorkoutOptions)}
        selectedIds={programWorkoutIds}
        onToggle={toggleProgramWorkout}
        emptyMessage="Nenhum treino criado ainda"
        emptyAction={{ label: 'Montar um treino', href: newWorkoutHref() }}
        disabled={isBusy}
      />

      {errorMessage && <p className="text-sm font-semibold text-brand-ink">{errorMessage}</p>}

      {confirmDelete ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand/30 bg-paper p-3">
          <p className="text-xs font-bold text-ink">
            Excluir &ldquo;{program.name}&rdquo;? Os treinos e medalhas já conquistadas continuam preservados.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl border border-line px-3 min-h-[40px] text-[13px] font-extrabold text-muted"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void confirmDeleteProgram()}
              className="rounded-xl bg-brand px-3.5 min-h-[40px] text-[13px] font-extrabold text-white disabled:opacity-60"
            >
              {isBusy ? 'Excluindo…' : 'Sim, excluir'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => setConfirmDelete(true)}
          className="text-sm font-extrabold text-brand-ink underline disabled:opacity-60"
        >
          Excluir programa
        </button>
      )}
    </div>
  );
}

function ParticipantRow({
  assignment,
  programName,
  hasDeadline,
  disabled,
  confirming,
  onRequestArchive,
  onCancelArchive,
  onConfirmArchive,
}: {
  assignment: ProgramAssignmentDetail;
  programName: string;
  hasDeadline: boolean;
  disabled: boolean;
  confirming: boolean;
  onRequestArchive: () => void;
  onCancelArchive: () => void;
  onConfirmArchive: () => void;
}) {
  const startDateLabel = new Date(assignment.startDate).toLocaleDateString('pt-BR');
  return (
    <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={traineeProfileHref(assignment.userId)}
          className="min-w-0 flex-1 truncate text-sm font-extrabold underline-offset-2 hover:underline"
        >
          {assignment.user.name}
        </Link>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${STATUS_CLASS_NAME[assignment.status]}`}
        >
          {STATUS_LABEL[assignment.status]}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={onRequestArchive}
          className="shrink-0 text-xs font-bold text-muted2 underline disabled:opacity-60"
        >
          Encerrar
        </button>
      </div>
      <p className="mt-0.5 text-xs font-semibold text-muted2">
        Desde {startDateLabel}
        {hasDeadline && assignment.progress &&
          ` · Dia ${assignment.progress.currentDayNumber} de ${assignment.progress.totalDays} · ${assignment.progress.completedWorkoutsCount} ${
            assignment.progress.completedWorkoutsCount === 1 ? 'treino feito' : 'treinos feitos'
          }`}
        {assignment.reportData &&
          ` · ${assignment.reportData.completedWorkoutsCount} treinos${
            assignment.reportData.loadEvolutionPercentage != null
              ? ` · ${assignment.reportData.loadEvolutionPercentage >= 0 ? '+' : ''}${assignment.reportData.loadEvolutionPercentage}% de carga`
              : ''
          }`}
      </p>
      {hasDeadline && assignment.progress && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-chip">
          <div
            className="h-full rounded-full bg-gold"
            style={{ width: `${assignment.progress.progressPercentage}%` }}
          />
        </div>
      )}
      {confirming && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
          <p className="text-xs font-bold text-ink">
            Tirar {assignment.user.name} de &ldquo;{programName}&rdquo;?
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={onCancelArchive}
              className="rounded-lg border border-line px-2.5 min-h-[40px] text-[13px] font-extrabold text-muted"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={onConfirmArchive}
              className="rounded-lg bg-brand px-3 min-h-[40px] text-[13px] font-extrabold text-white disabled:opacity-60"
            >
              Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
