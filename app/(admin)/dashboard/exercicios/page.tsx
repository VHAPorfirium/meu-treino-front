'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Exercise, MuscleGroup } from '@/lib/types';
import { exercisesApi, muscleGroupsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { PageHead } from '@/components/dashboard/page-head';
import { ExerciseBrowser } from '@/components/dashboard/exercise-browser';
import { AddToWorkoutModal } from '@/components/dashboard/add-to-workout-modal';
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
              className={`rounded-xl px-3.5 py-2.5 text-sm font-extrabold ${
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
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-extrabold ${
                isShowingOnlyFavorites ? 'bg-gold-bg text-gold' : 'bg-chip text-ink'
              }`}
            >
              <NavIcon name={isShowingOnlyFavorites ? 'star-filled' : 'star'} />
              Favoritos{favorites.data ? ` (${favoriteExercises.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => setIsCreatingExercise((open) => !open)}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand"
            >
              {isCreatingExercise ? 'Fechar' : 'Novo exercício'}
            </button>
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
          <CreateExerciseForm
            onCancel={() => setIsCreatingExercise(false)}
            onCreated={(created) => {
              setIsCreatingExercise(false);
              setReloadKey((k) => k + 1);
              setConfirmationMessage(
                `Exercício próprio “${created.namePt ?? created.name}” adicionado ao seu catálogo.`,
              );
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
              );
            }}
          />
        )}
      </div>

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

function CreateExerciseForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (exercise: Exercise) => void;
}) {
  const [muscleGroups, setMuscleGroups] = useState<MuscleGroup[]>([]);
  const [name, setName] = useState('');
  const [muscleGroupId, setMuscleGroupId] = useState('');
  const [target, setTarget] = useState('');
  const [equipment, setEquipment] = useState('');
  const [instructions, setInstructions] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    muscleGroupsApi
      .list()
      .then((groups) => {
        setMuscleGroups(groups);
        if (groups.length > 0) {
          setMuscleGroupId((current) => current || groups[0].id);
        }
      })
      .catch(() => {
        setFormError('Não foi possível carregar os grupos musculares.');
      });
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving) return;

    const cleanName = name.trim();
    const cleanTarget = target.trim();
    const cleanEquipment = equipment.trim();
    const cleanInstructions = instructions.trim();

    if (cleanName.length < 2) {
      setFormError('Informe o nome do exercício (mínimo 2 caracteres).');
      return;
    }
    if (!muscleGroupId) {
      setFormError('Selecione o grupo muscular.');
      return;
    }
    if (cleanTarget.length < 2) {
      setFormError('Informe o músculo alvo (mínimo 2 caracteres).');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const created = await exercisesApi.create({
        name: cleanName,
        muscleGroupId,
        target: cleanTarget,
        ...(cleanEquipment ? { equipment: cleanEquipment } : {}),
        ...(cleanInstructions ? { instructions: cleanInstructions } : {}),
      });
      onCreated(created);
    } catch (error) {
      setFormError(
        error instanceof ApiError ? error.message : 'Não foi possível salvar o exercício.',
      );
    } finally {
      setIsSaving(false);
    }
  }

  const inputClass =
    'w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none';

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <p className="text-base font-extrabold text-ink">Cadastrar exercício próprio</p>
        <p className="mt-0.5 text-xs font-semibold text-muted2">
          Fica disponível apenas no seu catálogo e para os seus alunos vinculados.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="new-ex-name" className="block text-xs font-extrabold text-muted">
            Nome do exercício
          </label>
          <input
            id="new-ex-name"
            value={name}
            onChange={(e) => {
              setFormError(null);
              setName(e.target.value);
            }}
            placeholder="Ex.: Agachamento búlgaro com halteres"
            maxLength={120}
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="new-ex-group" className="block text-xs font-extrabold text-muted">
            Grupo muscular
          </label>
          <select
            id="new-ex-group"
            value={muscleGroupId}
            onChange={(e) => {
              setFormError(null);
              setMuscleGroupId(e.target.value);
            }}
            className={inputClass}
          >
            {muscleGroups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.displayName}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="new-ex-target" className="block text-xs font-extrabold text-muted">
            Músculo alvo
          </label>
          <input
            id="new-ex-target"
            value={target}
            onChange={(e) => {
              setFormError(null);
              setTarget(e.target.value);
            }}
            placeholder="Ex.: Quadríceps e glúteos"
            maxLength={80}
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="new-ex-equipment" className="block text-xs font-extrabold text-muted">
            Equipamento (opcional)
          </label>
          <input
            id="new-ex-equipment"
            value={equipment}
            onChange={(e) => setEquipment(e.target.value)}
            placeholder="Ex.: Halteres, Cabo, Peso corporal"
            maxLength={80}
            className={inputClass}
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="new-ex-instructions" className="block text-xs font-extrabold text-muted">
          Orientações de execução (opcional)
        </label>
        <textarea
          id="new-ex-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Dicas de postura, cadência ou amplitude…"
          className={inputClass}
        />
      </div>

      {formError && (
        <p role="alert" className="text-sm font-semibold text-brand-ink">
          {formError}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-line px-4 py-2.5 text-sm font-extrabold text-muted"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-extrabold text-white shadow-brand disabled:opacity-60"
        >
          {isSaving ? 'Salvando…' : 'Salvar exercício'}
        </button>
      </div>
    </form>
  );
}
