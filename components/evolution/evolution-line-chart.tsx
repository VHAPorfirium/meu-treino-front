'use client';

import { type KeyboardEvent, useState } from 'react';
import { buildChartScale, type ChartPoint } from '@/lib/evolution/chart-scale';
import { formatDay } from '@/lib/evolution/dates';
import { formatNumber } from '@/lib/evolution/numbers';

/** Acima disso as bolinhas se encostam e só atrapalham a linha. */
const MAXIMUM_VISIBLE_DOTS = 20;
/** Passos do controle invisível que acompanha o dedo; só define a suavidade. */
const SLIDER_STEPS = 1000;

/**
 * Linha de um valor ao longo do tempo. Arrastar o dedo, passar o mouse ou usar as setas
 * mostra o valor de cada dia; sem tocar, aparece o mais recente.
 */
export function EvolutionLineChart({
  label,
  unit,
  points,
}: {
  /** O que o gráfico mostra, para quem usa leitor de tela. */
  label: string;
  unit: string;
  points: ChartPoint[];
}) {
  const lastIndex = points.length - 1;
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const selectedIndex = Math.min(chosenIndex ?? lastIndex, lastIndex);
  const selectedPoint = points[selectedIndex];

  const { ticks, positionOf } = buildChartScale(points);
  const positions = points.map(positionOf);
  const selectedPosition = positions[selectedIndex];
  const line = positions.map(({ left, bottom }) => `${left},${100 - bottom}`).join(' ');
  const valueText = `${formatNumber(selectedPoint.value)} ${unit}, ${formatDay(selectedPoint.dayKey)}`;

  function selectNearest(percentage: number) {
    const distances = positions.map(({ left }) => Math.abs(left - percentage));
    setChosenIndex(distances.indexOf(Math.min(...distances)));
  }

  function selectWithKeyboard(event: KeyboardEvent) {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    setChosenIndex(Math.max(0, Math.min(lastIndex, selectedIndex + direction)));
  }

  return (
    <div className="flex gap-2">
      <div className="relative mb-6 mt-9 w-9 shrink-0" aria-hidden>
        {ticks.map((tick, tickIndex) => (
          <span
            key={tick}
            className="absolute right-0 translate-y-1/2 text-xs font-semibold tabular-nums text-muted2"
            style={{ bottom: `${(tickIndex / (ticks.length - 1)) * 100}%` }}
          >
            {formatNumber(tick)}
          </span>
        ))}
      </div>

      <div className="min-w-0 flex-1 px-2">
        <div className="relative h-52 pb-6 pt-9">
          {/* o balão desliza junto e, nas pontas, continua dentro do gráfico */}
          <p
            className="absolute top-0 whitespace-nowrap rounded-lg bg-inverse px-2.5 py-1 text-[13px] font-extrabold text-on-inverse"
            style={{
              left: `${selectedPosition.left}%`,
              transform: `translateX(-${selectedPosition.left}%)`,
            }}
          >
            {valueText}
          </p>

          <div className="relative h-full">
            {ticks.map((tick, tickIndex) => (
              <span
                key={tick}
                className="absolute inset-x-0 border-t border-line2"
                style={{ bottom: `${(tickIndex / (ticks.length - 1)) * 100}%` }}
              />
            ))}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible text-brand"
              aria-hidden
            >
              <polygon points={`0,100 ${line} 100,100`} fill="currentColor" opacity={0.12} />
              <polyline
                points={line}
                fill="none"
                stroke="currentColor"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            <span
              className="absolute -top-2 bottom-0 w-px bg-muted2/60"
              style={{ left: `${selectedPosition.left}%` }}
            />
            {positions.map((position, index) => {
              const isSelected = index === selectedIndex;
              if (!isSelected && points.length > MAXIMUM_VISIBLE_DOTS) return null;
              return (
                <span
                  key={points[index].dayKey}
                  className={`absolute -translate-x-1/2 translate-y-1/2 rounded-full bg-brand ring-2 ring-card ${
                    isSelected ? 'h-3.5 w-3.5' : 'h-2 w-2'
                  }`}
                  style={{ left: `${position.left}%`, bottom: `${position.bottom}%` }}
                />
              );
            })}
          </div>

          <div className="absolute inset-x-0 bottom-0 flex justify-between text-xs font-semibold text-muted2">
            <span>{formatDay(points[0].dayKey)}</span>
            <span>{formatDay(points[lastIndex].dayKey)}</span>
          </div>

          <input
            type="range"
            min={0}
            max={SLIDER_STEPS}
            value={(selectedPosition.left / 100) * SLIDER_STEPS}
            onChange={(event) => selectNearest((Number(event.target.value) / SLIDER_STEPS) * 100)}
            onMouseMove={(event) => {
              const { left, width } = event.currentTarget.getBoundingClientRect();
              selectNearest(((event.clientX - left) / width) * 100);
            }}
            onMouseLeave={() => setChosenIndex(null)}
            onKeyDown={selectWithKeyboard}
            aria-label={label}
            aria-valuetext={valueText}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-pan-y opacity-0"
          />
        </div>
      </div>
    </div>
  );
}
