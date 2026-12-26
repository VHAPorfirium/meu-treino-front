'use client';

import { type FormEvent, useRef, useState } from 'react';
import type { Exercise } from '@/lib/types';
import { exercisesApi, muscleGroupsApi } from '@/lib/api/endpoints';
import {
  MediaUploadError,
  uploadExerciseMedia,
  type UploadedMediaPaths,
} from '@/lib/exercicios/enviar-midia';
import { pickExerciseMedia } from '@/lib/exercicios/midia';
import { nomeExercicio } from '@/lib/exercicios/modo';
import { useSimilarExercises } from '@/lib/exercicios/use-similar-exercises';
import type { ErrorRule } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { FormError, FormField, TextField } from '@/components/ui/form-field';
import { ExerciseMediaField, type MediaChoice } from './exercise-media-field';
import { ExerciseSuggestions } from './exercise-suggestions';

type ExerciseField = 'name' | 'muscleGroupId' | 'target' | 'equipment' | 'instructions' | 'media';

const EXERCISE_ERROR_RULES: ErrorRule<ExerciseField>[] = [
  { pattern: /foto|vídeo|armazenamento|upload/i, field: 'media' },
  { pattern: /grupo muscular/i, field: 'muscleGroupId' },
  { pattern: /músculo/i, field: 'target' },
  { pattern: /equipamento/i, field: 'equipment' },
  { pattern: /instruções/i, field: 'instructions' },
  { pattern: /nome|exercício/i, field: 'name' },
];

interface ExerciseFormProps {
  /** Exercício próprio que está sendo editado; sem ele, o formulário cria um. */
  exercise?: Exercise;
  onCancel: () => void;
  onSaved: (exercise: Exercise) => void;
  /** Um dos parecidos do catálogo resolve: não precisa criar. */
  onUseExisting?: (exercise: Exercise) => void;
}

/** Exercício próprio do personal: primeiro confere se o catálogo já tem, depois cria. */
export function ExerciseForm({ exercise, onCancel, onSaved, onUseExisting }: ExerciseFormProps) {
  const { values, update, discard } = useFormDraft(
    exercise ? `exercicio-${exercise.id}` : 'novo-exercicio',
    () => ({
      name: exercise ? nomeExercicio(exercise) : '',
      muscleGroupId: exercise?.muscleGroupId ?? '',
      target: exercise?.targetPt ?? exercise?.target ?? '',
      equipment: exercise?.equipmentPt ?? exercise?.equipment ?? '',
      instructions: exercise?.instructions ?? '',
      /** Parecidos que a pessoa viu e decidiu que não são o que ela quer. */
      refusedExerciseIds: [] as string[],
    }),
  );
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<ExerciseField>();
  const muscleGroups = useAsyncData(muscleGroupsApi.list);
  const [mediaChoice, setMediaChoice] = useState<MediaChoice>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  // se salvar falhar depois do envio, a próxima tentativa não manda o arquivo de novo
  const uploadedMedia = useRef<{ file: File; paths: UploadedMediaPaths } | null>(null);

  const { similarExercises, hasChecked, isUpToDate } = useSimilarExercises(
    exercise ? '' : values.name,
  );
  const newSuggestions = similarExercises.filter(
    ({ id }) => !values.refusedExerciseIds.includes(id),
  );
  const isNameChecked = Boolean(exercise) || (hasChecked && isUpToDate);
  const canDescribe = Boolean(exercise) || (hasChecked && newSuggestions.length === 0);

  function changeField(field: Exclude<ExerciseField, 'media'>, value: string) {
    clearField(field);
    update({ [field]: value });
  }

  async function resolveMedia(): Promise<Partial<UploadedMediaPaths>> {
    if (mediaChoice === undefined) return {};
    if (mediaChoice === null) return { photoPath: null, videoPath: null };
    if (uploadedMedia.current?.file !== mediaChoice) {
      uploadedMedia.current = {
        file: mediaChoice,
        paths: await uploadExerciseMedia(mediaChoice),
      };
    }
    return uploadedMedia.current.paths;
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || !canDescribe || !isNameChecked) return;
    const name = values.name.trim();
    const target = values.target.trim();
    const hasErrors = showFieldErrors({
      name: name.length < 2 ? 'Escreva o nome do exercício.' : undefined,
      muscleGroupId: values.muscleGroupId ? undefined : 'Escolha o grupo muscular.',
      target: target.length < 2 ? 'Escreva o músculo principal, como quadríceps.' : undefined,
    });
    if (hasErrors) return;

    setIsSaving(true);
    try {
      const payload = {
        name,
        muscleGroupId: values.muscleGroupId,
        target,
        equipment: values.equipment.trim() || undefined,
        instructions: values.instructions.trim() || undefined,
        ...(await resolveMedia()),
      };
      const savedExercise = exercise
        ? await exercisesApi.update(exercise.id, payload)
        : await exercisesApi.create(payload);
      discard();
      onSaved(savedExercise);
    } catch (error) {
      if (error instanceof MediaUploadError) showFieldErrors({ media: error.message });
      else showRequestError(error, EXERCISE_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  function describeSaveButton(): string {
    if (isSaving) return mediaChoice ? 'Enviando arquivo…' : 'Salvando…';
    if (!isNameChecked) return 'Conferindo o nome…';
    return exercise ? 'Salvar alterações' : 'Salvar exercício';
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void save(event)}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <h2 className="text-lg font-extrabold text-ink">
          {exercise ? 'Editar exercício' : 'Novo exercício'}
        </h2>
        <p className="mt-0.5 text-sm font-medium text-muted">
          {exercise
            ? 'A mudança aparece para os alunos que têm ele no treino.'
            : 'Só você e seus alunos veem.'}
        </p>
      </div>

      <TextField
        label="Nome"
        error={fieldErrors.name}
        hint={hasChecked || exercise ? undefined : 'Se já existir no catálogo, ele aparece aqui.'}
        value={values.name}
        onChange={(event) => changeField('name', event.target.value)}
        placeholder="Agachamento búlgaro com halteres"
        maxLength={120}
        autoComplete="off"
      />

      {newSuggestions.length > 0 && (
        <section aria-label="Parecidos no catálogo" className="rounded-2xl bg-paper p-3 sm:p-4">
          <h3 className="text-base font-extrabold text-ink">É um destes?</h3>
          <p className="mb-3 mt-0.5 text-sm font-medium text-muted">
            Já estão no catálogo, com demonstração e passo a passo.
          </p>
          <ExerciseSuggestions
            exercises={newSuggestions}
            actionLabel="Usar"
            onPick={(existingExercise) => {
              discard();
              onUseExisting?.(existingExercise);
            }}
          />
          <button
            type="button"
            onClick={() =>
              update({
                refusedExerciseIds: [
                  ...values.refusedExerciseIds,
                  ...newSuggestions.map(({ id }) => id),
                ],
              })
            }
            className="mt-3 min-h-[44px] w-full rounded-xl border-2 border-line2 px-4 text-sm font-extrabold text-ink"
          >
            Nenhum destes, criar novo
          </button>
        </section>
      )}

      {/* escondido em vez de desmontado: mudar o nome não pode apagar o arquivo já escolhido */}
      <div hidden={!canDescribe} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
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
        <ExerciseMediaField
          currentMedia={exercise ? pickExerciseMedia(exercise) : null}
          choice={mediaChoice}
          error={fieldErrors.media}
          onChange={(choice) => {
            clearField('media');
            setMediaChoice(choice);
          }}
          onProblem={(problem) => showFieldErrors({ media: problem })}
        />
        <FormField
          label="Como executar (opcional)"
          error={fieldErrors.instructions}
          hint="Uma frase por linha vira o passo a passo do aluno."
        >
          {(controlProps) => (
            <textarea
              {...controlProps}
              value={values.instructions}
              onChange={(event) => changeField('instructions', event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Postura, cadência ou amplitude"
            />
          )}
        </FormField>
      </div>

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
        {canDescribe && (
          <button
            type="submit"
            disabled={isSaving || !isNameChecked}
            className="min-h-[48px] flex-1 rounded-xl bg-brand px-6 text-sm font-extrabold text-white shadow-brand disabled:opacity-60 sm:flex-none"
          >
            {describeSaveButton()}
          </button>
        )}
      </div>
    </form>
  );
}
