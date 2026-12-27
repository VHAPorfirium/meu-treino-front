'use client';

import { useState } from 'react';
import type { ExerciseLoadProgress } from '@/lib/types';
import { nomeExercicio } from '@/lib/exercicios/modo';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { EmptyState, type StateAction } from '@/components/ui/screen-states';
import { ValueHistory } from './value-history';

/** A carga usada em cada exercício principal, ao longo das sessões. */
export function LoadEvolution({
  loads,
  reader,
  registerAction,
}: {
  loads: ExerciseLoadProgress[];
  reader: EvolutionReader;
  /** Como começar a registrar carga, quando ainda não há nenhuma. */
  registerAction: StateAction;
}) {
  const [chosenExerciseId, setChosenExerciseId] = useState<string | null>(null);

  if (loads.length === 0) {
    return (
      <EmptyState title="Nenhuma carga anotada ainda" action={registerAction} isInline>
        {reader.isOwner
          ? 'Durante o treino, anote o peso de cada série. O gráfico de cada exercício começa aí.'
          : `O gráfico começa quando ${reader.subject} anotar o peso das séries no treino.`}
      </EmptyState>
    );
  }

  const shownExercise = loads.find(({ exerciseId }) => exerciseId === chosenExerciseId) ?? loads[0];

  return (
    <div>
      {loads.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {loads.map((exercise) => (
            <FilterChip
              key={exercise.exerciseId}
              active={exercise === shownExercise}
              onClick={() => setChosenExerciseId(exercise.exerciseId)}
              label={nomeExercicio(exercise)}
            />
          ))}
        </div>
      )}
      {loads.length === 1 && (
        <p className="mb-3 text-sm font-extrabold text-ink">{nomeExercicio(shownExercise)}</p>
      )}
      <ValueHistory
        key={shownExercise.exerciseId}
        name={`Carga em ${nomeExercicio(shownExercise)}`}
        unit="kg"
        points={shownExercise.points.map(({ dayKey, load }) => ({ dayKey, value: load }))}
        singlePointHint="No próximo treino com o peso anotado, a linha começa."
      />
    </div>
  );
}
