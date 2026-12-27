'use client';

import { useState } from 'react';
import type { Evolution, MeasurementsPayload } from '@/lib/types';
import { latestOf } from '@/lib/evolution/measurements';
import { isProfileEmpty } from '@/lib/evolution/profile';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { ProfileSection } from '@/components/trainee-profile/profile-section';
import { Notice, type StateAction } from '@/components/ui/screen-states';
import { EditProfileSheet } from './edit-profile-sheet';
import { EvolutionOverview } from './evolution-overview';
import { LoadEvolution } from './load-evolution';
import { MeasurementEvolution } from './measurement-evolution';
import { ProfileSummary } from './profile-summary';
import { RecordMeasurementsSheet } from './record-measurements-sheet';

type OpenSheet = 'measurements' | 'profile';

export const EVOLUTION_SECTION_IDS = {
  overview: 'evolucao-geral',
  profile: 'evolucao-resumo',
  loads: 'evolucao-carga',
  measurements: 'evolucao-medidas',
  photos: 'evolucao-fotos',
};

/** A evolução inteira. O aluno e o personal dele veem esta mesma tela. */
export function EvolutionReport({
  evolution,
  reader,
  startAction,
  registerLoadAction,
  askForProfile,
  recordMeasurements,
  measurementsDraftKey,
  onChanged,
}: {
  evolution: Evolution;
  reader: EvolutionReader;
  startAction: StateAction;
  registerLoadAction: StateAction;
  /** Para o personal: pedir que o aluno preencha. O próprio aluno abre o formulário. */
  askForProfile?: StateAction;
  recordMeasurements: (payload: MeasurementsPayload) => Promise<void>;
  measurementsDraftKey: string;
  onChanged: () => Promise<void>;
}) {
  const [openSheet, setOpenSheet] = useState<OpenSheet | null>(null);
  // o aviso aparece na própria seção: no topo, quem salvou lá embaixo não veria
  const [savedSheet, setSavedSheet] = useState<OpenSheet | null>(null);
  const latestWeight = latestOf(evolution.measurements, 'WEIGHT');
  // em branco, o próprio cartão já chama para preencher
  const canEditProfile = reader.isOwner && !isProfileEmpty(evolution.profile);
  const openProfile = () => setOpenSheet('profile');
  const openMeasurements = () => setOpenSheet('measurements');

  function finishSaving(sheet: OpenSheet) {
    setOpenSheet(null);
    setSavedSheet(sheet);
    void onChanged();
  }

  return (
    <>
      <EvolutionOverview
        id={EVOLUTION_SECTION_IDS.overview}
        evolution={evolution}
        reader={reader}
        startAction={startAction}
      />

      <ProfileSection
        id={EVOLUTION_SECTION_IDS.profile}
        title={reader.isOwner ? 'Meu resumo' : 'Objetivo e resumo'}
        action={canEditProfile && <SectionButton label="Editar" onClick={openProfile} />}
      >
        {savedSheet === 'profile' && (
          <SavedNotice onDismiss={() => setSavedSheet(null)}>Resumo salvo</SavedNotice>
        )}
        <ProfileSummary
          profile={evolution.profile}
          latestWeight={latestWeight}
          reader={reader}
          fillAction={askForProfile ?? { label: 'Preencher resumo', onClick: openProfile }}
        />
      </ProfileSection>

      <ProfileSection id={EVOLUTION_SECTION_IDS.loads} title="Carga nos exercícios">
        <LoadEvolution
          loads={evolution.loads}
          reader={reader}
          registerAction={registerLoadAction}
        />
      </ProfileSection>

      <ProfileSection
        id={EVOLUTION_SECTION_IDS.measurements}
        title="Medidas do corpo"
        action={
          evolution.measurements.length > 0 && (
            <SectionButton label="Registrar" onClick={openMeasurements} />
          )
        }
      >
        {savedSheet === 'measurements' && (
          <SavedNotice onDismiss={() => setSavedSheet(null)}>Medidas salvas</SavedNotice>
        )}
        <MeasurementEvolution
          measurements={evolution.measurements}
          reader={reader}
          onRecord={openMeasurements}
          onDeleted={onChanged}
        />
      </ProfileSection>

      {openSheet === 'measurements' && (
        <RecordMeasurementsSheet
          draftKey={measurementsDraftKey}
          todayKey={evolution.todayKey}
          measurements={evolution.measurements}
          save={recordMeasurements}
          onClose={() => setOpenSheet(null)}
          onSaved={() => finishSaving('measurements')}
        />
      )}
      {openSheet === 'profile' && (
        <EditProfileSheet
          profile={evolution.profile}
          currentWeight={latestWeight?.value}
          onClose={() => setOpenSheet(null)}
          onSaved={() => finishSaving('profile')}
        />
      )}
    </>
  );
}

function SavedNotice({ children, onDismiss }: { children: string; onDismiss: () => void }) {
  return (
    <div className="mb-3">
      <Notice tone="success" onDismiss={onDismiss}>
        {children}
      </Notice>
    </div>
  );
}

function SectionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-[40px] rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
    >
      {label}
    </button>
  );
}
