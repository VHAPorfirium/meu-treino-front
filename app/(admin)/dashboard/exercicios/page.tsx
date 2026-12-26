'use client';

import { useState } from 'react';
import type { Exercise } from '@/lib/types';
import { exercisesApi } from '@/lib/api/endpoints';
import { PageHead } from '@/components/dashboard/page-head';
import { ExerciseBrowser } from '@/components/dashboard/exercise-browser';
import { FormToggleButton } from '@/components/dashboard/form-toggle-button';
import { DeleteExerciseDialog } from '@/components/exercises/delete-exercise-dialog';
import { ExerciseForm } from '@/components/exercises/exercise-form';
import { AddToWorkoutModal } from '@/components/dashboard/add-to-workout-modal';
import { nomeExercicio } from '@/lib/exercicios/modo';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState, Notice } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

type CatalogFilterMode = 'all' | 'favorites' | 'own';

/** Catálogo: busca, grupos musculares, favoritos, exercícios próprios e "+ Treino". */
export default function ExerciciosPage() {
  const favorites = useAsyncData(exercisesApi.favorites);
  const favoriteExercises = favorites.data ?? [];
  const [filterMode, setFilterMode] = useState<CatalogFilterMode>('all');
  const [isCreatingExercise, setIsCreatingExercise] = useState(false);
  const [exerciseToEdit, setExerciseToEdit] = useState<Exercise | null>(null);
  const [exerciseToDelete, setExerciseToDelete] = useState<Exercise | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [exerciseToAdd, setExerciseToAdd] = useState<Exercise | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);

  const favoriteExerciseIds = new Set(
    favoriteExercises.map((favoriteExercise) => favoriteExercise.id),
  );

  async function toggleFavorite(exercise: Exercise) {
    const willBeFavorite = !favoriteExerciseIds.has(exercise.id);
    favorites.setData(
      willBeFavorite
        ? [exercise, ...favoriteExercises]
        : favoriteExercises.filter((favoriteExercise) => favoriteExercise.id !== exercise.id),
    );
    try {
      if (willBeFavorite) await exercisesApi.favorite(exercise.id);
      else await exercisesApi.unfavorite(exercise.id);
    } catch {
      void favorites.reload();
    }
  }

  /** Um exercício próprio mudou: a lista e os favoritos precisam mostrar a versão nova. */
  function refreshCatalog(message: string) {
    setReloadKey((currentKey) => currentKey + 1);
    void favorites.reload();
    setConfirmationMessage(message);
  }

  function startEditing(exercise: Exercise) {
    setIsCreatingExercise(false);
    setConfirmationMessage(null);
    setExerciseToEdit(exercise);
    window.scrollTo({ top: 0 });
  }

  const isShowingOnlyFavorites = filterMode === 'favorites';
  const isShowingOnlyOwn = filterMode === 'own';

  return (
    <>
      <PageHead
        eyebrow="Programação"
        title="Catálogo de exercícios"
        actions={
          <>
            <button
              type="button"
              onClick={() => setFilterMode((current) => (current === 'own' ? 'all' : 'own'))}
              aria-pressed={isShowingOnlyOwn}
              className={`rounded-xl px-3.5 min-h-[40px] text-sm font-extrabold ${
                isShowingOnlyOwn ? 'bg-inverse text-on-inverse' : 'bg-chip text-ink'
              }`}
            >
              Meus exercícios
            </button>
            <button
              type="button"
              onClick={() =>
                setFilterMode((current) => (current === 'favorites' ? 'all' : 'favorites'))
              }
              aria-pressed={isShowingOnlyFavorites}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 min-h-[40px] text-sm font-extrabold ${
                isShowingOnlyFavorites ? 'bg-gold-bg text-gold' : 'bg-chip text-ink'
              }`}
            >
              <NavIcon name={isShowingOnlyFavorites ? 'star-filled' : 'star'} />
              Favoritos{favorites.data ? ` (${favoriteExercises.length})` : ''}
            </button>
            <div className="order-first md:order-none">
              <FormToggleButton
                label="Novo exercício"
                isOpen={isCreatingExercise}
                onToggle={() => {
                  setExerciseToEdit(null);
                  setIsCreatingExercise((isOpen) => !isOpen);
                }}
              />
            </div>
          </>
        }
      />
      <div className="mx-auto max-w-6xl space-y-3 p-4 sm:p-6 md:p-8">
        {confirmationMessage && (
          <Notice tone="success" onDismiss={() => setConfirmationMessage(null)}>
            {confirmationMessage}
          </Notice>
        )}

        {isCreatingExercise && (
          <ExerciseForm
            onCancel={() => setIsCreatingExercise(false)}
            onSaved={(createdExercise) => {
              setIsCreatingExercise(false);
              refreshCatalog(
                `“${nomeExercicio(createdExercise)}” criado. Já dá para usar nos treinos.`,
              );
            }}
            onUseExisting={(existingExercise) => {
              setIsCreatingExercise(false);
              setExerciseToAdd(existingExercise);
            }}
          />
        )}

        {exerciseToEdit && (
          <ExerciseForm
            key={exerciseToEdit.id}
            exercise={exerciseToEdit}
            onCancel={() => setExerciseToEdit(null)}
            onSaved={(savedExercise) => {
              setExerciseToEdit(null);
              refreshCatalog(`“${nomeExercicio(savedExercise)}” atualizado.`);
            }}
          />
        )}

        {isShowingOnlyFavorites && favoriteExercises.length === 0 ? (
          <AsyncContent resource={favorites} errorTitle="Não deu para carregar os favoritos">
            {() => (
              <EmptyState
                icon="star"
                title="Nenhum favorito ainda"
                action={{ label: 'Ver o catálogo', onClick: () => setFilterMode('all') }}
              >
                Toque na estrela de um exercício para guardar ele aqui.
              </EmptyState>
            )}
          </AsyncContent>
        ) : (
          <ExerciseBrowser
            onlyTheseExercises={isShowingOnlyFavorites ? favoriteExercises : null}
            onlyOwn={isShowingOnlyOwn}
            reloadKey={reloadKey}
            emptyState={
              isShowingOnlyOwn && (
                <EmptyState
                  icon="catalog"
                  title="Você ainda não criou exercícios"
                  action={{ label: 'Novo exercício', onClick: () => setIsCreatingExercise(true) }}
                  secondaryAction={{ label: 'Ver o catálogo', onClick: () => setFilterMode('all') }}
                >
                  Crie os que não existem no catálogo. Só você e seus alunos veem.
                </EmptyState>
              )
            }
            cardActions={(exercise) => {
              const isFavorite = favoriteExerciseIds.has(exercise.id);
              return (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setExerciseToAdd(exercise)}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-brand px-3 text-xs font-extrabold text-white"
                    >
                      <NavIcon name="plus" className="h-3.5 w-3.5" strokeWidth={3} />
                      Treino
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(exercise)}
                      aria-pressed={isFavorite}
                      aria-label={isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                      className={`ml-auto flex h-9 w-9 items-center justify-center rounded-full ${
                        isFavorite ? 'bg-gold-bg text-gold' : 'bg-chip text-muted2'
                      }`}
                    >
                      <NavIcon name={isFavorite ? 'star-filled' : 'star'} />
                    </button>
                  </div>
                  {exercise.createdById && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditing(exercise)}
                        aria-label={`Editar ${nomeExercicio(exercise)}`}
                        className="min-h-[40px] flex-1 rounded-xl bg-chip px-1 text-[13px] font-bold text-ink"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setExerciseToDelete(exercise)}
                        aria-label={`Excluir ${nomeExercicio(exercise)}`}
                        className="min-h-[40px] flex-1 rounded-xl bg-chip px-1 text-[13px] font-bold text-brand-ink"
                      >
                        Excluir
                      </button>
                    </div>
                  )}
                </div>
              );
            }}
          />
        )}
      </div>

      {exerciseToDelete && (
        <DeleteExerciseDialog
          exercise={exerciseToDelete}
          onDeleted={() => {
            if (exerciseToEdit?.id === exerciseToDelete.id) setExerciseToEdit(null);
            refreshCatalog(`“${nomeExercicio(exerciseToDelete)}” excluído.`);
            setExerciseToDelete(null);
          }}
          onClose={() => setExerciseToDelete(null)}
        />
      )}

      {exerciseToAdd && (
        <AddToWorkoutModal
          exercise={exerciseToAdd}
          onClose={() => setExerciseToAdd(null)}
          onAdded={(workoutName) => {
            setConfirmationMessage(`Adicionado ao treino “${workoutName}”.`);
            setExerciseToAdd(null);
          }}
        />
      )}
    </>
  );
}
