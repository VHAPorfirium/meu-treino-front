'use client';

import { evolutionApi } from '@/lib/api/endpoints';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { EVOLUTION_SECTION_IDS, EvolutionReport } from '@/components/evolution/evolution-report';
import { MyPhotos } from '@/components/evolution/my-photos';
import { AppHeader } from '@/components/layout/app-header';
import { AsyncContent } from '@/components/ui/async-content';
import { SectionShortcuts } from '@/components/ui/section-shortcuts';

const READER: EvolutionReader = { isOwner: true, subject: 'Você' };

const SHORTCUTS = [
  { id: EVOLUTION_SECTION_IDS.profile, label: 'Resumo' },
  { id: EVOLUTION_SECTION_IDS.loads, label: 'Carga' },
  { id: EVOLUTION_SECTION_IDS.measurements, label: 'Medidas' },
  { id: EVOLUTION_SECTION_IDS.photos, label: 'Fotos' },
];

/** Aba "Evolução": estou evoluindo? Frequência, objetivo, carga, medidas e fotos. */
export default function EvolucaoPage() {
  const evolution = useAsyncData(evolutionApi.mine);

  return (
    <>
      <AppHeader title="Evolução" />
      <div className="space-y-3.5 p-4 pb-28">
        <SectionShortcuts label="Partes da evolução" sections={SHORTCUTS} />
        <AsyncContent resource={evolution} errorTitle="Não deu para carregar sua evolução">
          {(loadedEvolution) => (
            <EvolutionReport
              evolution={loadedEvolution}
              reader={READER}
              startAction={{ label: 'Ver treino de hoje', href: '/treino' }}
              registerLoadAction={{ label: 'Ver meus treinos', href: '/treino/meus' }}
              recordMeasurements={evolutionApi.recordMeasurements}
              measurementsDraftKey="minhas-medidas"
              onChanged={evolution.reload}
            />
          )}
        </AsyncContent>
        <MyPhotos id={EVOLUTION_SECTION_IDS.photos} />
      </div>
    </>
  );
}
