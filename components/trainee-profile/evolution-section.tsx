'use client';

import type { Evolution, MeasurementsPayload, ProgressSummary } from '@/lib/types';
import { evolutionApi } from '@/lib/api/endpoints';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { EvolutionReport } from '@/components/evolution/evolution-report';
import { ExerciseRanking } from '@/components/dashboard/exercise-ranking';
import { AsyncContent } from '@/components/ui/async-content';
import { ProfileSection } from './profile-section';

/** A mesma evolução que o aluno vê no app dele e, só para o personal, o que ele evita. */
export function EvolutionSection({
  id,
  traineeId,
  firstName,
  evolution,
  ranking,
  onWriteNote,
}: {
  id: string;
  traineeId: string;
  firstName: string;
  evolution: AsyncResource<Evolution>;
  ranking: ProgressSummary['ranking'];
  onWriteNote: (suggestedText: string) => void;
}) {
  const askByNote = (suggestedText: string) => ({
    label: 'Pedir por recado',
    onClick: () => onWriteNote(suggestedText),
  });

  return (
    <div id={id} className="min-w-0 scroll-mt-28 space-y-4 md:scroll-mt-6">
      <AsyncContent resource={evolution} errorTitle="Não deu para carregar a evolução">
        {(loadedEvolution) => (
          <EvolutionReport
            evolution={loadedEvolution}
            reader={{ isOwner: false, subject: firstName }}
            startAction={{
              label: 'Escrever recado',
              onClick: () => onWriteNote('Oi! Seu treino está no app. Bora marcar um esta semana?'),
            }}
            registerLoadAction={askByNote(
              'Oi! Anota no app o peso que você usa em cada série? Assim acompanho sua carga.',
            )}
            askForProfile={askByNote(
              'Oi! Preenche o seu resumo na aba Evolução do app? Com o seu objetivo eu ajusto melhor o treino.',
            )}
            recordMeasurements={(payload: MeasurementsPayload) =>
              evolutionApi.recordMeasurementsOf(traineeId, payload)
            }
            measurementsDraftKey={`medidas-${traineeId}`}
            onChanged={evolution.reload}
          />
        )}
      </AsyncContent>
      {ranking.length > 0 && (
        <ProfileSection id={`${id}-evitados`} title="Mais pulados e trocados">
          <ExerciseRanking ranking={ranking} />
        </ProfileSection>
      )}
    </div>
  );
}
