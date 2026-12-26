'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { Workout } from '@/lib/types';
import { usersApi, workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { PageHead } from '@/components/dashboard/page-head';
import { AddExerciseModal } from '@/components/dashboard/add-exercise-modal';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { NewWorkoutPanel } from '@/components/dashboard/new-workout-panel';
import { WorkoutEditor } from '@/components/dashboard/workout-editor';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { useQueryState } from '@/lib/navigation/use-query-state';
import { describeRecipients } from '@/lib/workout/recipient-changes';
import { shortWeekdayLabel, workoutLetter } from '@/lib/trainee/workout-history';
import { ProgramTypeIcon } from '@/components/programs/program-type-icon';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';
import { AppLoading } from '@/components/layout/app-loading';

type WorkoutListFilter = 'all' | 'in-program' | 'standalone';

const WORKOUT_LIST_FILTERS: { value: WorkoutListFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'in-program', label: 'Em programa' },
  { value: 'standalone', label: 'Avulsos' },
];

const listTrainees = () => usersApi.list({ role: 'TRAINEE' });

export default function TreinosPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <TreinosContent />
    </Suspense>
  );
}

function TreinosContent() {
  const loadedWorkouts = useAsyncData(workoutsApi.list);
  const { reload: refresh } = loadedWorkouts;
  const workouts = loadedWorkouts.data ?? [];
  const { data: trainees } = useAsyncData(listTrainees);

  // no endereço: treino aberto, painel de treino novo e aluno para quem ele vai
  const { getQuery, setQuery } = useQueryState();
  const selectedWorkoutId = getQuery('treino');
  const isCreating = getQuery('novo') === '1';
  const suggestedRecipient = trainees?.find(({ id }) => id === getQuery('para')) ?? null;

  const loadedDetail = useAsyncData(
    useCallback(
      () => (selectedWorkoutId ? workoutsApi.get(selectedWorkoutId) : Promise.resolve(null)),
      [selectedWorkoutId],
    ),
  );
  const detail = loadedDetail.data?.id === selectedWorkoutId ? loadedDetail.data : null;

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [listFilter, setListFilter] = useState<WorkoutListFilter>('all');
  // no desktop o editor fica ao lado da lista; no celular, abre embaixo do treino
  const isWideScreen = useMediaQuery('(min-width: 1024px)');

  const visibleWorkouts = workouts.filter((workout) => {
    const matchesSearch = workout.name
      .toLocaleLowerCase('pt-BR')
      .includes(searchText.trim().toLocaleLowerCase('pt-BR'));
    const matchesFilter =
      listFilter === 'all' ||
      (listFilter === 'in-program' ? Boolean(workout.program) : !workout.program);
    return matchesSearch && matchesFilter;
  });

  // ao abrir um treino, ele vem para o topo da vista (no celular a lista é longa)
  const openedWorkoutRef = useRef<HTMLDivElement>(null);
  const isDetailReady = detail !== null;
  useEffect(() => {
    if (!isDetailReady) return;
    openedWorkoutRef.current?.scrollIntoView({ block: isWideScreen ? 'nearest' : 'start' });
  }, [isDetailReady, isWideScreen, selectedWorkoutId]);

  function clearFilters() {
    setSearchText('');
    setListFilter('all');
  }

  /** Abre na lista um treino que acabou de nascer, mantendo o aluno já escolhido. */
  async function openCreatedWorkout(workout: Workout) {
    clearFilters();
    await refresh();
    setQuery({ novo: null, treino: workout.id });
  }

  async function duplicateWorkout(source: Workout) {
    setErrorMessage(null);
    // sem o "(cópia)" que a API põe: o nome é o que o aluno vai ler
    const copy = await workoutsApi.duplicate(source.id, { name: source.name });
    await openCreatedWorkout(copy);
    setConfirmation(`Cópia de “${source.name}” criada. Ajuste o que precisar e envie.`);
  }

  async function duplicateFromPanel(source: Workout) {
    try {
      await duplicateWorkout(source);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Não deu para copiar o treino.');
    }
  }

  const editor = detail && (
    <WorkoutEditor
      key={detail.id}
      detail={detail}
      suggestedRecipient={suggestedRecipient}
      onChanged={async (changedDetail) => {
        setConfirmation(null);
        loadedDetail.setData(changedDetail);
        await refresh();
      }}
      onDuplicate={() => duplicateWorkout(detail)}
      onDeleted={async () => {
        setQuery({ treino: null, para: null });
        await refresh();
        setConfirmation('Treino excluído.');
      }}
      onAddExercise={() => setIsPickerOpen(true)}
    />
  );
  const isOpeningDetail = Boolean(selectedWorkoutId) && !detail && !loadedDetail.hasFailed;

  return (
    <>
      <PageHead
        eyebrow="Programação"
        title="Treinos"
        actions={
          !isCreating && (
            <button
              type="button"
              onClick={() => {
                setConfirmation(null);
                setQuery({ novo: '1', treino: null, para: null });
              }}
              className="min-h-[44px] rounded-xl bg-brand px-4 text-sm font-extrabold text-white shadow-brand"
            >
              Novo treino
            </button>
          )
        }
      />

      <div className="mx-auto max-w-6xl space-y-3 p-4 sm:p-6 md:p-8">
        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}

        {confirmation && !selectedWorkoutId && !isWideScreen && (
          <Notice tone="success" onDismiss={() => setConfirmation(null)}>
            {confirmation}
          </Notice>
        )}

        {isCreating && loadedWorkouts.data && (
          <NewWorkoutPanel
            workouts={workouts}
            recipient={suggestedRecipient}
            onDuplicate={duplicateFromPanel}
            onUseExisting={(workout) => setQuery({ novo: null, treino: workout.id })}
            onCreated={async (workout) => {
              await openCreatedWorkout(workout);
              setIsPickerOpen(true);
            }}
            onCancel={() => setQuery({ novo: null, para: null })}
          />
        )}

        {loadedDetail.hasFailed && (
          <ErrorState
            title="Não deu para abrir este treino"
            message="Ele pode ter sido excluído, ou a conexão caiu."
            onRetry={() => void loadedDetail.reload()}
            secondaryAction={{
              label: 'Ver todos os treinos',
              onClick: () => setQuery({ treino: null, para: null }),
            }}
          />
        )}

        {/* escolhendo de onde começar, a lista de treinos embaixo só confundiria */}
        <div
          className={`min-w-0 gap-4 lg:grid-cols-[340px_1fr] ${isCreating && loadedWorkouts.data ? 'hidden' : 'grid'}`}
        >
          <div className="min-w-0 space-y-2.5 lg:self-start">
            {workouts.length > 0 && (
              <>
                <input
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="Buscar treino"
                  className="w-full rounded-xl border border-line bg-card px-3.5 py-2.5 text-sm font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {WORKOUT_LIST_FILTERS.map((workoutListFilter) => (
                    <FilterChip
                      key={workoutListFilter.value}
                      active={listFilter === workoutListFilter.value}
                      onClick={() => setListFilter(workoutListFilter.value)}
                      label={workoutListFilter.label}
                    />
                  ))}
                </div>
              </>
            )}

            {visibleWorkouts.map((workout) => {
              const isSelected = selectedWorkoutId === workout.id;
              return (
                <div
                  key={workout.id}
                  ref={isSelected ? openedWorkoutRef : undefined}
                  className={`min-w-0 scroll-mt-28 rounded-2xl border bg-card p-3 lg:scroll-mt-6 ${
                    isSelected ? 'border-2 border-brand' : 'border-line'
                  }`}
                >
                  <button
                    type="button"
                    className="flex w-full min-w-0 items-center gap-3 text-left"
                    aria-expanded={isSelected}
                    onClick={() => {
                      setConfirmation(null);
                      setQuery({ treino: isSelected ? null : workout.id, novo: null, para: null });
                    }}
                  >
                    <WorkoutSummary
                      workout={workout}
                      letter={workoutLetter(workouts.indexOf(workout))}
                    />
                  </button>

                  {isSelected && !isWideScreen && (
                    <>
                      {confirmation && detail && (
                        <div className="mt-3">
                          <Notice tone="success" onDismiss={() => setConfirmation(null)}>
                            {confirmation}
                          </Notice>
                        </div>
                      )}
                      {isOpeningDetail && (
                        <div className="mt-3">
                          <LoadingState isInline />
                        </div>
                      )}
                      {editor}
                    </>
                  )}
                </div>
              );
            })}

            <AsyncContent resource={loadedWorkouts} errorTitle="Não deu para carregar os treinos">
              {() => {
                if (workouts.length === 0) {
                  return isCreating ? null : (
                    <EmptyState
                      icon="workouts"
                      title="Nenhum treino criado ainda"
                      action={{ label: 'Novo treino', onClick: () => setQuery({ novo: '1' }) }}
                    >
                      Monte o primeiro e escolha para quais alunos ele vai.
                    </EmptyState>
                  );
                }
                return visibleWorkouts.length > 0 ? null : (
                  <EmptyState
                    icon="search"
                    title="Nenhum treino com esse filtro"
                    action={{ label: 'Limpar filtros', onClick: clearFilters }}
                  />
                );
              }}
            </AsyncContent>
          </div>

          {isWideScreen && (
            <div className="sticky top-6 min-w-0 space-y-3 self-start">
              {confirmation && (
                <Notice tone="success" onDismiss={() => setConfirmation(null)}>
                  {confirmation}
                </Notice>
              )}
              {isOpeningDetail && <LoadingState rowCount={4} />}
              {detail && (
                <div className="max-h-[calc(100dvh-3rem)] min-w-0 overflow-y-auto rounded-2xl border border-line bg-card px-5 pt-5">
                  <p className="text-[13px] font-bold text-muted">
                    {detail.program ? (
                      <>
                        <ProgramTypeIcon programType={detail.program.type} />
                        {detail.program.name}
                      </>
                    ) : (
                      'Treino avulso (fora de programa)'
                    )}
                    {detail.clonedFromId ? ', portado de personal anterior' : ''}
                  </p>
                  {editor}
                </div>
              )}
              {!selectedWorkoutId && workouts.length > 0 && !isCreating && (
                <EmptyState
                  icon="workouts"
                  title="Escolha um treino"
                  action={{ label: 'Novo treino', onClick: () => setQuery({ novo: '1' }) }}
                >
                  Toque em um treino da lista para editar, duplicar ou enviar. Ou comece um novo.
                </EmptyState>
              )}
            </div>
          )}
        </div>
      </div>

      {isPickerOpen && detail && (
        <AddExerciseModal
          workout={detail}
          onClose={() => setIsPickerOpen(false)}
          onAdded={async () => {
            setIsPickerOpen(false);
            await Promise.all([loadedDetail.reload(), refresh()]);
          }}
        />
      )}
    </>
  );
}

function WorkoutSummary({ workout, letter }: { workout: Workout; letter: string }) {
  return (
    <>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-chip font-display text-base font-extrabold text-ink">
        {letter}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-extrabold">{workout.name}</span>
          {workout.clonedFromId && (
            <span className="shrink-0 rounded-full bg-chip px-2 py-0.5 text-xs font-extrabold text-muted">
              Portado
            </span>
          )}
        </span>
        <span className="block truncate text-xs font-bold text-muted2">
          {workout.program ? (
            <>
              <ProgramTypeIcon programType={workout.program.type} />
              {workout.program.name}
            </>
          ) : (
            'Avulso'
          )}
          {workout._count ? ` · ${workout._count.exercises} ex.` : ''}
          {workout.dayOfWeek !== null ? ` · ${shortWeekdayLabel(workout.dayOfWeek)}` : ''}
          {workout.assignees?.length
            ? ` · ${describeRecipients(workout.assignees)}`
            : ' · sem aluno'}
        </span>
      </span>
      <span
        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-extrabold ${
          workout.active ? 'bg-done-bg text-done-ink' : 'bg-chip text-muted'
        }`}
      >
        {workout.active ? 'Ativo' : 'Inativo'}
      </span>
    </>
  );
}
