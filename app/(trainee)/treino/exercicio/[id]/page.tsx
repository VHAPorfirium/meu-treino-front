'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { equipamentoExercicio, musculoExercicio, nomeExercicio } from '@/lib/exercicios/modo';
import type { ExerciseStats } from '@/lib/types';
import { exercisesApi, workoutLogsApi } from '@/lib/api/endpoints';
import { triggerHaptic } from '@/lib/haptics';
import { SectionTitle } from '@/components/trainee/section-title';
import { StatTile } from '@/components/trainee/stat-tile';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { BackButton } from '@/components/navigation/back-button';
import { AsyncContent } from '@/components/ui/async-content';
import { NavIcon } from '@/components/ui/nav-icons';

const STRIPE =
  'repeating-linear-gradient(135deg,rgb(var(--color-chip)) 0 8px,rgb(var(--color-line)) 8px 16px)';
const COLLAPSED_STEPS_COUNT = 3;

/** Quebra as instruções em passos (uma linha ou frase por passo). */
function splitInstructionSteps(instructions: string): string[] {
  const lines = instructions
    .split(/\n+/)
    .map((line) => line.replace(/^\s*\d+[.)-]\s*/, '').trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  return instructions
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

/** Detalhe do exercício: GIF, chips, os números do aluno e o passo a passo. */
export default function ExercicioDetailPage() {
  const { id: exerciseId } = useParams<{ id: string }>();
  const loadExercise = useCallback(async () => {
    const [exercise, alternatives] = await Promise.all([
      exercisesApi.get(exerciseId),
      exercisesApi.alternatives(exerciseId),
    ]);
    return { exercise, alternatives };
  }, [exerciseId]);
  const loadedExercise = useAsyncData(loadExercise);
  const [exerciseStats, setExerciseStats] = useState<ExerciseStats | null>(null);
  // `null` até saber: o botão não pode mostrar "Favoritar" e virar "Favorito" sozinho
  const [isFavorite, setIsFavorite] = useState<boolean | null>(null);
  const [areAllStepsVisible, setAreAllStepsVisible] = useState(false);

  useEffect(() => {
    let cancelado = false;
    setExerciseStats(null);
    setIsFavorite(null);
    setAreAllStepsVisible(false);
    workoutLogsApi
      .exerciseStats(exerciseId)
      .then((stats) => !cancelado && setExerciseStats(stats))
      .catch(() => {});
    exercisesApi
      .favorites()
      .then(
        (favoriteExercises) =>
          !cancelado &&
          setIsFavorite(
            favoriteExercises.some((favoriteExercise) => favoriteExercise.id === exerciseId),
          ),
      )
      .catch(() => {});

    return () => {
      cancelado = true;
    };
  }, [exerciseId]);

  async function toggleFavorite() {
    triggerHaptic('light');
    const willBeFavorite = !isFavorite;
    setIsFavorite(willBeFavorite); // otimista
    try {
      if (willBeFavorite) await exercisesApi.favorite(exerciseId);
      else await exercisesApi.unfavorite(exerciseId);
    } catch {
      setIsFavorite(!willBeFavorite);
    }
  }

  const evolution = exerciseStats?.evolutionLast30DaysPercentage;

  return (
    <>
      <header className="safe-top sticky top-0 z-20 flex w-full items-center justify-between border-b border-line bg-paper/95 px-4 pb-3 backdrop-blur sm:px-5">
        <BackButton fallbackHref="/treino" />
        {isFavorite !== null && (
          <button
            type="button"
            onClick={toggleFavorite}
            aria-pressed={isFavorite}
            className={`flex h-11 items-center gap-1.5 rounded-full px-4 text-sm font-extrabold transition active:scale-95 ${
              isFavorite ? 'bg-gold-bg text-gold' : 'bg-chip text-muted'
            }`}
          >
            <NavIcon name={isFavorite ? 'star-filled' : 'star'} />
            {isFavorite ? 'Favorito' : 'Favoritar'}
          </button>
        )}
      </header>

      <div className="space-y-4 p-5 pb-28">
        <AsyncContent resource={loadedExercise} errorTitle="Não deu para carregar o exercício">
          {({ exercise, alternatives }) => {
            const instructionSteps = exercise.instructions ? splitInstructionSteps(exercise.instructions) : [];
            const visibleSteps = areAllStepsVisible ? instructionSteps : instructionSteps.slice(0, COLLAPSED_STEPS_COUNT);
            return (
          <>
            <div className="overflow-hidden rounded-3xl border border-line bg-white">
              {exercise.gifUrl ? (
                <Image
                  src={exercise.gifUrl}
                  alt={nomeExercicio(exercise)}
                  width={400}
                  height={320}
                  className="h-[240px] w-full object-contain"
                  unoptimized
                />
              ) : (
                <div className="h-[240px]" style={{ background: STRIPE }} />
              )}
            </div>

            <div>
              <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-ink">
                {nomeExercicio(exercise)}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Array.from(
                  new Set(
                    [exercise.bodyPart, musculoExercicio(exercise), equipamentoExercicio(exercise)].filter(
                      Boolean,
                    ),
                  ),
                ).map((chipLabel) => (
                  <span key={chipLabel} className="rounded-full bg-chip px-3 py-1.5 text-xs font-extrabold text-muted">
                    {chipLabel}
                  </span>
                ))}
              </div>
            </div>

            {exerciseStats && exerciseStats.timesPerformed > 0 && (
              <div className="grid grid-cols-3 gap-2">
                <StatTile
                  value={exerciseStats.bestWeight != null ? `${exerciseStats.bestWeight} kg` : '–'}
                  label="melhor carga"
                />
                <StatTile value={exerciseStats.timesPerformed} label="vezes feito" />
                <StatTile
                  value={evolution == null ? '–' : `${evolution >= 0 ? '+' : ''}${evolution}%`}
                  label="em 30 dias"
                  valueClassName={evolution != null && evolution > 0 ? '!text-done' : ''}
                />
              </div>
            )}

            {instructionSteps.length > 0 && (
              <section>
                <SectionTitle>Como fazer</SectionTitle>
                <div className="space-y-1.5 rounded-2xl border border-line bg-card p-4 text-sm font-semibold leading-relaxed text-ink2">
                  {visibleSteps.map((instructionStep, stepIndex) => (
                    <p key={stepIndex}>
                      <span className="font-extrabold text-brand-ink">{stepIndex + 1}.</span> {instructionStep}
                    </p>
                  ))}
                  {instructionSteps.length > COLLAPSED_STEPS_COUNT && (
                    <button
                      type="button"
                      onClick={() => setAreAllStepsVisible((isVisible) => !isVisible)}
                      className="text-sm font-extrabold text-brand-ink"
                    >
                      {areAllStepsVisible ? 'Ver menos' : 'Ver mais'}
                    </button>
                  )}
                </div>
              </section>
            )}

            {alternatives.length > 0 && (
              <section>
                <SectionTitle>Alternativas ({alternatives.length})</SectionTitle>
                <div className="space-y-2">
                  {alternatives.map((alternative) => (
                    <Link
                      key={alternative.id}
                      href={`/treino/exercicio/${alternative.id}`}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card p-3 text-left"
                    >
                      {alternative.thumbnailUrl ? (
                        <Image
                          src={alternative.thumbnailUrl}
                          alt={alternative.name}
                          width={48}
                          height={48}
                          className="h-12 w-12 rounded-xl bg-white object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl" style={{ background: STRIPE }} />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-extrabold text-ink">
                          {nomeExercicio(alternative)}
                        </span>
                        <span className="block text-xs font-semibold text-muted2">
                          {equipamentoExercicio(alternative)}
                        </span>
                      </span>
                      <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted" />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {exercise.attribution && <p className="text-center text-xs text-faint">{exercise.attribution}</p>}
          </>
            );
          }}
        </AsyncContent>
      </div>
    </>
  );
}
