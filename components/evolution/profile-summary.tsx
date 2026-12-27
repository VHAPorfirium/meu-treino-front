import type { ReactNode } from 'react';
import type { BodyMeasurement, TraineeProfileSummary } from '@/lib/types';
import { formatDay } from '@/lib/evolution/dates';
import { formatNumber } from '@/lib/evolution/numbers';
import {
  describeTargetWeight,
  formatHeight,
  goalLabel,
  isProfileEmpty,
} from '@/lib/evolution/profile';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { EmptyState, type StateAction } from '@/components/ui/screen-states';

/** Objetivo, altura e peso: o que o aluno conta sobre si. */
export function ProfileSummary({
  profile,
  latestWeight,
  reader,
  fillAction,
}: {
  profile: TraineeProfileSummary;
  latestWeight?: BodyMeasurement;
  reader: EvolutionReader;
  /** Como preencher o resumo, quando ele ainda está em branco. */
  fillAction: StateAction;
}) {
  if (isProfileEmpty(profile)) {
    return (
      <EmptyState
        title={reader.isOwner ? 'Qual é o seu objetivo?' : 'Resumo ainda em branco'}
        action={fillAction}
        isInline
      >
        {reader.isOwner
          ? 'Conte o que você quer alcançar. O seu personal vê e monta o treino pensando nisso.'
          : `Objetivo, altura e peso aparecem aqui quando ${reader.subject} preencher no app.`}
      </EmptyState>
    );
  }

  const { goal, goalDetails, heightInCentimeters, targetWeight } = profile;
  return (
    <div>
      {(goal || goalDetails) && (
        <div className="mb-3">
          {goal && (
            <p className="font-display text-[22px] font-extrabold leading-tight text-ink">
              {goalLabel(goal)}
            </p>
          )}
          {goalDetails && (
            <p className="mt-1 whitespace-pre-line break-words text-[15px] font-medium text-muted">
              {goalDetails}
            </p>
          )}
        </div>
      )}
      <dl className="divide-y divide-line">
        {latestWeight && (
          <SummaryRow label="Peso atual">
            {formatNumber(latestWeight.value)} kg em {formatDay(latestWeight.dayKey)}
          </SummaryRow>
        )}
        {targetWeight !== null && (
          <SummaryRow label="Peso desejado">
            {describeTargetWeight(targetWeight, latestWeight?.value)}
          </SummaryRow>
        )}
        {heightInCentimeters !== null && (
          <SummaryRow label="Altura">{formatHeight(heightInCentimeters)}</SummaryRow>
        )}
      </dl>
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 py-2.5">
      <dt className="text-sm font-semibold text-muted">{label}</dt>
      <dd className="text-[15px] font-extrabold text-ink">{children}</dd>
    </div>
  );
}
