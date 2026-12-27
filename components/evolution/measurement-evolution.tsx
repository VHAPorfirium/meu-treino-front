'use client';

import { useState } from 'react';
import type { BodyMeasurement, BodyMeasurementType } from '@/lib/types';
import { ApiError } from '@/lib/api/client';
import { evolutionApi } from '@/lib/api/endpoints';
import { formatDay } from '@/lib/evolution/dates';
import { historyOf, MEASUREMENT_KINDS, type MeasurementKind } from '@/lib/evolution/measurements';
import { formatNumber, pluralize } from '@/lib/evolution/numbers';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { FilterChip } from '@/components/dashboard/filter-chip';
import { FormError } from '@/components/ui/form-field';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState } from '@/components/ui/screen-states';
import { ValueHistory } from './value-history';

/** Peso e medidas do corpo ao longo do tempo, uma de cada vez. */
export function MeasurementEvolution({
  measurements,
  reader,
  onRecord,
  onDeleted,
}: {
  measurements: BodyMeasurement[];
  reader: EvolutionReader;
  onRecord: () => void;
  onDeleted: () => Promise<void>;
}) {
  const [chosenType, setChosenType] = useState<BodyMeasurementType | null>(null);
  const recordedKinds = MEASUREMENT_KINDS.filter(
    ({ type }) => historyOf(measurements, type).length > 0,
  );

  if (recordedKinds.length === 0) {
    return (
      <EmptyState
        title="Nenhuma medida ainda"
        action={{ label: 'Registrar a primeira', onClick: onRecord }}
        isInline
      >
        {reader.isOwner
          ? 'Comece pelo peso ou pela cintura. Daqui a algumas semanas você compara.'
          : `Você e ${reader.subject} podem registrar. As duas pessoas veem o mesmo gráfico.`}
      </EmptyState>
    );
  }

  const shownKind = recordedKinds.find(({ type }) => type === chosenType) ?? recordedKinds[0];
  const history = historyOf(measurements, shownKind.type);

  return (
    <div>
      {recordedKinds.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {recordedKinds.map((kind) => (
            <FilterChip
              key={kind.type}
              active={kind === shownKind}
              onClick={() => setChosenType(kind.type)}
              label={kind.label}
            />
          ))}
        </div>
      )}
      {recordedKinds.length === 1 && (
        <p className="mb-3 text-sm font-extrabold text-ink">{shownKind.label}</p>
      )}
      <ValueHistory
        key={shownKind.type}
        name={shownKind.label}
        unit={shownKind.unit}
        points={history}
        singlePointHint="Meça de novo daqui a algumas semanas para ver a linha começar."
      />
      <RecordList
        key={`registros-${shownKind.type}`}
        kind={shownKind}
        history={history}
        onDeleted={onDeleted}
      />
    </div>
  );
}

/** Todos os registros da medida, para conferir e corrigir. */
function RecordList({
  kind,
  history,
  onDeleted,
}: {
  kind: MeasurementKind;
  history: BodyMeasurement[];
  onDeleted: () => Promise<void>;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const newestFirst = [...history].reverse();

  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-extrabold text-ink"
      >
        {isOpen ? 'Fechar registros' : `Ver ${pluralize(history.length, 'registro', 'registros')}`}
        <NavIcon name={isOpen ? 'chevron-up' : 'chevron-down'} />
      </button>
      {isOpen && (
        <ul className="divide-y divide-line border-t border-line">
          {newestFirst.map((measurement) => (
            <RecordItem
              key={measurement.id}
              measurement={measurement}
              unit={kind.unit}
              onDeleted={onDeleted}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RecordItem({
  measurement,
  unit,
  onDeleted,
}: {
  measurement: BodyMeasurement;
  unit: string;
  onDeleted: () => Promise<void>;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function remove() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await evolutionApi.removeMeasurement(measurement.id);
      await onDeleted();
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não deu para apagar. Tente de novo.',
      );
      setIsDeleting(false);
    }
  }

  return (
    <li className="py-1.5">
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-x-3">
        <p className="min-w-0 text-sm font-medium text-muted">
          <span className="font-extrabold text-ink">
            {formatNumber(measurement.value)} {unit}
          </span>{' '}
          em {formatDay(measurement.dayKey)}
          {measurement.recordedByTrainer && ', pelo personal'}
        </p>
        {measurement.canDelete && !isConfirming && (
          <button
            type="button"
            onClick={() => setIsConfirming(true)}
            className="min-h-[44px] px-1 text-sm font-bold text-muted underline"
          >
            Apagar
          </button>
        )}
        {isConfirming && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setIsConfirming(false)}
              className="min-h-[44px] rounded-xl bg-chip px-3.5 text-sm font-extrabold text-ink"
            >
              Manter
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void remove()}
              className="min-h-[44px] rounded-xl bg-inverse px-3.5 text-sm font-extrabold text-on-inverse disabled:opacity-60"
            >
              {isDeleting ? 'Apagando…' : 'Apagar mesmo'}
            </button>
          </div>
        )}
      </div>
      <FormError>{errorMessage}</FormError>
    </li>
  );
}
