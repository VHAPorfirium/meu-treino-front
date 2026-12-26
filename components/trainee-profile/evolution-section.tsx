'use client';

import { useState } from 'react';
import type { ProgressSummary } from '@/lib/types';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { ExerciseRanking } from '@/components/dashboard/exercise-ranking';
import { FilterChip } from '@/components/dashboard/filter-chip';
import {
  LoadBars,
  TrainingHeatmap,
  TrainingHeatmapLegend,
} from '@/components/dashboard/training-charts';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

const EXERCISES_WITH_CHART = 4;

/** Frequência, carga por exercício e o que o aluno evita. */
export function EvolutionSection({
  id,
  progress,
  onSeeWorkouts,
  onAskForLoads,
}: {
  id: string;
  progress: AsyncResource<ProgressSummary>;
  onSeeWorkouts: () => void;
  onAskForLoads: () => void;
}) {
  return (
    <ProfileSection id={id} title="Evolução">
      <AsyncContent resource={progress} errorTitle="Não deu para carregar a evolução" isInline>
        {(summary) =>
          !hasTrained(summary) ? (
            <EmptyState
              title="Nada para comparar ainda"
              action={{ label: 'Ver treino atual', onClick: onSeeWorkouts }}
              isInline
            >
              A frequência e a carga aparecem depois do primeiro treino.
            </EmptyState>
          ) : (
            <div className="space-y-6">
              <div>
                <p className="mb-2.5 text-sm font-semibold text-muted">
                  {describeFrequency(summary)}
                </p>
                <TrainingHeatmap cells={summary.heatmap} />
                <TrainingHeatmapLegend />
              </div>
              <LoadProgression
                loadProgression={summary.loadProgression}
                onAskForLoads={onAskForLoads}
              />
              {summary.ranking.length > 0 && (
                <div>
                  <h4 className="mb-3 text-sm font-extrabold">Mais pulados e trocados</h4>
                  <ExerciseRanking ranking={summary.ranking} />
                </div>
              )}
            </div>
          )
        }
      </AsyncContent>
    </ProfileSection>
  );
}

function LoadProgression({
  loadProgression,
  onAskForLoads,
}: {
  loadProgression: ProgressSummary['loadProgression'];
  onAskForLoads: () => void;
}) {
  const [chosenExercise, setChosenExercise] = useState<string | null>(null);
  const exercises = loadProgression.slice(0, EXERCISES_WITH_CHART);
  const shownExercise: ProgressSummary['loadProgression'][number] | undefined =
    exercises.find(({ exercise }) => exercise === chosenExercise) ?? exercises[0];

  return (
    <div>
      <h4 className="mb-2.5 text-sm font-extrabold">Carga por sessão (kg)</h4>
      {exercises.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {exercises.map(({ exercise }) => (
            <FilterChip
              key={exercise}
              active={exercise === shownExercise.exercise}
              onClick={() => setChosenExercise(exercise)}
              label={exercise}
            />
          ))}
        </div>
      )}
      {shownExercise ? (
        <LoadBars
          points={shownExercise.points.map(({ date, loadUsed }) => ({
            label: new Date(date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
            kg: loadUsed,
          }))}
        />
      ) : (
        <EmptyState
          title="Nenhuma carga registrada ainda"
          action={{ label: 'Pedir por recado', onClick: onAskForLoads }}
          isInline
        >
          O gráfico aparece quando o aluno anotar o peso nas séries.
        </EmptyState>
      )}
    </div>
  );
}

const hasTrained = ({ sessions, loadProgression, heatmap }: ProgressSummary) =>
  sessions.last30days > 0 || loadProgression.length > 0 || heatmap.some(({ level }) => level > 0);

function describeFrequency({ streak, cardio }: ProgressSummary): string {
  const parts = [
    streak.current > 0
      ? `${streak.current} ${streak.current === 1 ? 'dia seguido' : 'dias seguidos'} treinando`
      : 'Sem sequência no momento',
    `melhor sequência: ${streak.best} ${streak.best === 1 ? 'dia' : 'dias'}`,
  ];
  if (cardio.minutes > 0) parts.push(`${cardio.minutes} min de cardio em 30 dias`);
  return parts.join(', ');
}
