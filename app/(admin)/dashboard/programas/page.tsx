'use client';

import { Suspense, useCallback, useState } from 'react';
import Link from 'next/link';
import type { CreateProgramPayload, ProgramType, TrainingProgram } from '@/lib/types';
import { programsApi, usersApi, workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import {
  PROGRAM_TYPE_RULES,
  PROGRAM_TYPES_IN_DISPLAY_ORDER,
  formatProgramDuration,
} from '@/lib/programs/program-type-rules';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import { PageHead } from '@/components/dashboard/page-head';
import { ProgramForm } from '@/components/dashboard/program-form';
import { ProgramDetailPanel } from '@/components/dashboard/program-detail-panel';
import type { SelectableChipOption } from '@/components/dashboard/selectable-chip-list';
import { ProgramTypeBadge } from '@/components/programs/program-type-badge';
import { formatWorkoutDisplayName } from '@/lib/trainee/weekly-goal';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useQueryState } from '@/lib/navigation/use-query-state';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';
import { AppLoading } from '@/components/layout/app-loading';
import { traineeProfileHref } from '@/lib/navigation/dashboard-links';

function describeErrorMessage(error: unknown, fallbackMessage: string) {
  return error instanceof ApiError ? error.message : fallbackMessage;
}

async function loadWorkoutOptions(): Promise<SelectableChipOption[]> {
  const workouts = await workoutsApi.list();
  return workouts.map((workout) => {
    const exerciseCount = workout._count?.exercises ?? 0;
    const cleanName = formatWorkoutDisplayName(workout.name);
    return {
      id: workout.id,
      label: exerciseCount === 0 ? `${cleanName} · sem exercícios` : cleanName,
      exerciseCount,
      hint:
        exerciseCount === 0
          ? 'Adicione pelo menos um exercício antes de aplicar este treino a alunos.'
          : workout.program
            ? `Atualmente no programa ${workout.program.name}`
            : undefined,
    };
  });
}

async function loadTraineeOptions(): Promise<SelectableChipOption[]> {
  const trainees = await usersApi.list({ role: 'TRAINEE' });
  return trainees.map(({ id, name }) => ({ id, label: name }));
}

/** Gestão de programas: treino contínuo, mesociclo ou desafio com prazo. */
export default function ProgramasPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <ProgramasContent />
    </Suspense>
  );
}

function ProgramasContent() {
  const loadedPrograms = useAsyncData(programsApi.list);
  const { data: programs, reload: refreshPrograms } = loadedPrograms;
  const { getQuery, setQuery } = useQueryState();
  const expandedProgramId = getQuery('programa');
  const loadedExpandedProgram = useAsyncData(
    useCallback(
      () => (expandedProgramId ? programsApi.get(expandedProgramId) : Promise.resolve(null)),
      [expandedProgramId],
    ),
  );
  const expandedProgram =
    loadedExpandedProgram.data?.id === expandedProgramId ? loadedExpandedProgram.data : null;
  const [isCreatingProgram, setIsCreatingProgram] = useState(false);
  const workoutOptions = useAsyncData(loadWorkoutOptions);
  const traineeOptions = useAsyncData(loadTraineeOptions);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<ProgramType | 'ALL'>('ALL');

  // aluno para quem a pessoa está escolhendo um programa (veio da ficha dele)
  const suggestedTraineeId = getQuery('para');
  const suggestedTrainee = traineeOptions.data?.find(({ id }) => id === suggestedTraineeId);

  async function reloadAfterChange() {
    await Promise.all([loadedExpandedProgram.reload(), refreshPrograms(), workoutOptions.reload()]);
  }

  async function createProgram(payload: CreateProgramPayload) {
    try {
      const createdProgram = await programsApi.create(payload);
      setIsCreatingProgram(false);
      await Promise.all([refreshPrograms(), workoutOptions.reload()]);
      setQuery({ programa: createdProgram.id });
    } catch (error) {
      setErrorMessage(describeErrorMessage(error, 'Não foi possível criar o programa'));
    }
  }

  function toggleProgram(programId: string) {
    setQuery({ programa: expandedProgramId === programId ? null : programId });
  }

  return (
    <>
      <PageHead
        eyebrow="Programação"
        title="Programas e desafios"
        actions={
          <button
            onClick={() => setIsCreatingProgram((isOpen) => !isOpen)}
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand"
          >
            Novo programa
          </button>
        }
      />

      <div className="mx-auto max-w-6xl space-y-3.5 p-4 sm:p-6 md:p-8">
        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}

        {suggestedTrainee && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-card px-4 py-3">
            <p className="min-w-[200px] flex-1 text-sm font-semibold text-ink">
              Escolha um programa para {suggestedTrainee.label}. O nome já vem marcado.
            </p>
            <Link
              href={traineeProfileHref(suggestedTrainee.id)}
              className="inline-flex min-h-[40px] items-center rounded-xl bg-chip px-3.5 text-[13px] font-extrabold text-ink"
            >
              Voltar para a ficha
            </Link>
          </div>
        )}

        {loadedExpandedProgram.hasFailed && (
          <ErrorState
            title="Não deu para abrir este programa"
            message="Ele pode ter sido excluído, ou a conexão caiu."
            onRetry={() => void loadedExpandedProgram.reload()}
            secondaryAction={{
              label: 'Ver todos os programas',
              onClick: () => setQuery({ programa: null }),
            }}
          />
        )}

        {isCreatingProgram && (
          <ProgramForm
            workoutOptions={workoutOptions}
            traineeOptions={traineeOptions}
            suggestedTraineeId={suggestedTraineeId}
            onSubmit={createProgram}
            onCancel={() => setIsCreatingProgram(false)}
          />
        )}

        {programs === null && loadedPrograms.hasFailed && (
          <ErrorState
            title="Não deu para carregar os programas"
            onRetry={() => void refreshPrograms()}
          />
        )}
        {programs === null && !loadedPrograms.hasFailed && <LoadingState rowCount={4} />}

        {programs && programs.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', ...PROGRAM_TYPES_IN_DISPLAY_ORDER] as const).map((filterValue) => {
              const filterCount =
                filterValue === 'ALL'
                  ? programs.length
                  : programs.filter((program) => program.type === filterValue).length;
              if (filterValue !== 'ALL' && filterCount === 0) return null;
              return (
                <button
                  key={filterValue}
                  type="button"
                  onClick={() => setTypeFilter(filterValue)}
                  className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    typeFilter === filterValue
                      ? 'bg-brand text-white shadow-brand'
                      : 'bg-chip text-muted'
                  }`}
                >
                  {filterValue === 'ALL' ? 'Todos' : PROGRAM_TYPE_RULES[filterValue].label} (
                  {filterCount})
                </button>
              );
            })}
          </div>
        )}

        <div className="grid min-w-0 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {programs
            ?.filter((program) => typeFilter === 'ALL' || program.type === typeFilter)
            .map((program) => {
              const isExpanded = expandedProgramId === program.id;
              const currentParticipations = program.assignments.filter(
                (assignment) => assignment.status !== 'ARCHIVED',
              );
              const isDeadlineProgram = PROGRAM_TYPE_RULES[program.type].hasDeadline;
              return (
                <div
                  key={program.id}
                  className={`min-w-0 rounded-2xl border bg-card p-4 ${
                    isExpanded ? 'md:col-span-2 xl:col-span-3' : ''
                  } ${program.type === 'CHALLENGE' ? 'border-gold/60' : 'border-line'}`}
                >
                  <button
                    className="block w-full text-left"
                    aria-expanded={isExpanded}
                    onClick={() => toggleProgram(program.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ProgramTypeBadge programType={program.type} />
                        {program.clonedFromId && (
                          <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-extrabold text-muted">
                            Portado
                          </span>
                        )}
                      </div>
                      <NavIcon
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        className="h-5 w-5 shrink-0 text-muted"
                      />
                    </div>
                    <p className="mt-2.5 truncate text-base font-extrabold">{program.name}</p>
                    <p className="text-[13px] font-semibold text-muted2">
                      {formatProgramDuration(program)} · {program.workouts.length} treino
                      {program.workouts.length === 1 ? '' : 's'} · {currentParticipations.length}{' '}
                      participante
                      {currentParticipations.length === 1 ? '' : 's'}
                    </p>
                    {currentParticipations.length > 0 && <div className="my-2.5 h-px bg-line" />}
                    {isDeadlineProgram ? (
                      <div className="space-y-2">
                        {currentParticipations.slice(0, 4).map((assignment) => (
                          <div key={assignment.id} className="flex items-center gap-2.5">
                            <TraineeAvatar name={assignment.user.name} size={26} />
                            <span className="min-w-0 flex-1 truncate text-[13px] font-bold">
                              {assignment.user.name.split(' ')[0]}
                            </span>
                            {assignment.status === 'COMPLETED' ? (
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-gold">
                                <NavIcon name="achievements" className="h-3.5 w-3.5" />
                                Concluído
                              </span>
                            ) : assignment.progress ? (
                              <>
                                <span className="text-xs font-bold text-muted2">
                                  {assignment.progress.currentDayNumber}/
                                  {assignment.progress.totalDays}
                                </span>
                                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-chip">
                                  <span
                                    className="block h-full rounded-full bg-gold"
                                    style={{ width: `${assignment.progress.progressPercentage}%` }}
                                  />
                                </span>
                              </>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex">
                        {currentParticipations.map((assignment, participantIndex) => (
                          <span key={assignment.id} className={participantIndex > 0 ? '-ml-2' : ''}>
                            <TraineeAvatar name={assignment.user.name} size={28} />
                          </span>
                        ))}
                      </div>
                    )}
                  </button>

                  {isExpanded && !expandedProgram && !loadedExpandedProgram.hasFailed && (
                    <div className="mt-4">
                      <LoadingState isInline />
                    </div>
                  )}
                  {isExpanded && expandedProgram && (
                    <ProgramDetailPanel
                      program={expandedProgram}
                      workoutOptions={workoutOptions}
                      traineeOptions={traineeOptions}
                      suggestedTraineeId={suggestedTraineeId}
                      onChanged={reloadAfterChange}
                      onDeleted={async () => {
                        setQuery({ programa: null });
                        setTypeFilter('ALL');
                        await Promise.all([refreshPrograms(), workoutOptions.reload()]);
                      }}
                    />
                  )}
                </div>
              );
            })}
        </div>

        <RecentlyCompletedPrograms programs={programs ?? []} />

        {programs?.length === 0 && !isCreatingProgram && (
          <EmptyState
            icon="programs"
            title="Nenhum programa criado ainda"
            action={{ label: 'Novo programa', onClick: () => setIsCreatingProgram(true) }}
          >
            Crie um treino contínuo, um mesociclo ou um desafio de 30 dias.
          </EmptyState>
        )}
      </div>
    </>
  );
}

/** Relatórios das jornadas concluídas mais recentes. */
function RecentlyCompletedPrograms({ programs }: { programs: TrainingProgram[] }) {
  const completedParticipations = programs
    .flatMap((program) =>
      program.assignments
        .filter(
          (assignment) =>
            (assignment.status === 'COMPLETED' || assignment.status === 'ARCHIVED') &&
            Boolean(assignment.reportData),
        )
        .map((assignment) => ({ program, assignment })),
    )
    .sort(
      (first, second) =>
        new Date(second.assignment.endDate ?? 0).getTime() -
        new Date(first.assignment.endDate ?? 0).getTime(),
    )
    .slice(0, 5);

  if (completedParticipations.length === 0) return null;

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="mb-2 text-base font-extrabold">Concluídos recentemente</p>
      <div className="divide-y divide-line">
        {completedParticipations.map(({ program, assignment }) => {
          const programReport = assignment.reportData!;
          return (
            <div key={assignment.id} className="flex items-center gap-3 py-2.5">
              <TraineeAvatar name={assignment.user.name} size={30} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold">
                  {program.name} · {assignment.user.name.split(' ')[0]}
                </p>
                <p className="truncate text-xs font-bold text-muted2">
                  {programReport.totalDays} dias · {programReport.completedWorkoutsCount} treinos
                  {programReport.loadEvolutionPercentage != null
                    ? ` · ${programReport.loadEvolutionPercentage >= 0 ? '+' : ''}${programReport.loadEvolutionPercentage}% de carga`
                    : ''}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
