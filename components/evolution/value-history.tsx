import type { ChartPoint } from '@/lib/evolution/chart-scale';
import { formatDay } from '@/lib/evolution/dates';
import { describeDifference, formatNumber } from '@/lib/evolution/numbers';
import { EvolutionLineChart } from './evolution-line-chart';

/** Um valor ao longo do tempo: a primeira e a última lado a lado e a linha entre elas. */
export function ValueHistory({
  name,
  unit,
  points,
  singlePointHint,
}: {
  name: string;
  unit: string;
  points: ChartPoint[];
  /** Com um registro só não há linha: diz quando ela começa. */
  singlePointHint: string;
}) {
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];

  if (points.length === 1) {
    return (
      <div className="rounded-xl bg-chip p-4">
        <p className="font-display text-[26px] font-extrabold leading-tight text-ink">
          {formatNumber(firstPoint.value)} {unit}
        </p>
        <p className="mt-0.5 text-sm font-semibold text-muted">
          Primeiro registro, em {formatDay(firstPoint.dayKey)}
        </p>
        <p className="mt-2 text-sm font-medium text-muted">{singlePointHint}</p>
      </div>
    );
  }

  return (
    <div>
      <dl className="mb-4 rounded-xl bg-chip px-4 py-3">
        <div className="flex justify-between gap-3">
          <ValueOnDay label="Primeira" point={firstPoint} unit={unit} />
          <ValueOnDay label="Última" point={lastPoint} unit={unit} isAtEnd />
        </div>
        <div className="mt-2.5 border-t border-line3 pt-2.5 text-center text-sm font-extrabold text-ink">
          <dt className="sr-only">Diferença</dt>
          <dd>{describeDifference(firstPoint.value, lastPoint.value, unit)}</dd>
        </div>
      </dl>
      <EvolutionLineChart label={`${name} ao longo do tempo`} unit={unit} points={points} />
    </div>
  );
}

function ValueOnDay({
  label,
  point,
  unit,
  isAtEnd = false,
}: {
  label: string;
  point: ChartPoint;
  unit: string;
  isAtEnd?: boolean;
}) {
  return (
    <div className={`shrink-0 ${isAtEnd ? 'text-right' : ''}`}>
      <dt className="text-[13px] font-semibold text-muted">
        {label}, {formatDay(point.dayKey)}
      </dt>
      <dd className="font-display text-[22px] font-extrabold leading-tight text-ink">
        {formatNumber(point.value)} {unit}
      </dd>
    </div>
  );
}
