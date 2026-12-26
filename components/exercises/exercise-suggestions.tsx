'use client';

import { useState } from 'react';
import type { Exercise, ExerciseSummary } from '@/lib/types';
import { nomeExercicio, resumoExercicio } from '@/lib/exercicios/modo';
import { GifModal } from '@/components/dashboard/gif-modal';
import { NavIcon } from '@/components/ui/nav-icons';
import { ExerciseThumb } from './exercise-thumb';

/** Exercícios já prontos, com foto: a foto abre os detalhes e o botão escolhe. */
export function ExerciseSuggestions({
  exercises,
  actionLabel,
  onPick,
}: {
  exercises: ExerciseSummary[];
  actionLabel: string;
  onPick: (exercise: Exercise) => void;
}) {
  const [openedExercise, setOpenedExercise] = useState<ExerciseSummary | null>(null);

  return (
    <>
      <ul className="space-y-2">
        {exercises.map((exercise) => {
          const name = nomeExercicio(exercise);
          return (
            <li
              key={exercise.id}
              className="flex items-center gap-3 rounded-2xl border border-line bg-card p-2.5"
            >
              <button
                type="button"
                onClick={() => setOpenedExercise(exercise)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                aria-label={`Ver ${name}`}
              >
                <span className="relative shrink-0">
                  <ExerciseThumb url={exercise.thumbnailUrl} className="h-14 w-14 rounded-xl" />
                  {exercise.thumbnailUrl && (
                    <span className="absolute bottom-0.5 right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white">
                      <NavIcon name="play" className="h-2.5 w-2.5" />
                    </span>
                  )}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-3 text-sm font-extrabold leading-snug text-ink">
                    {name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-muted2">
                    {resumoExercicio(exercise)}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onPick(toExercise(exercise))}
                aria-label={`${actionLabel} ${name}`}
                className="min-h-[44px] shrink-0 rounded-xl bg-inverse px-3 sm:px-4 text-sm font-extrabold text-on-inverse"
              >
                {actionLabel}
              </button>
            </li>
          );
        })}
      </ul>
      {openedExercise && (
        <GifModal exercise={toExercise(openedExercise)} onClose={() => setOpenedExercise(null)} />
      )}
    </>
  );
}

/** As instruções só vêm quando alguém abre o exercício. */
const toExercise = (summary: ExerciseSummary): Exercise => ({ ...summary, instructions: null });
