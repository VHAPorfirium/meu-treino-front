'use client';

import { useState } from 'react';
import type { Evolution, TrainingRhythm } from '@/lib/types';
import { formatDay } from '@/lib/evolution/dates';
import { pluralize } from '@/lib/evolution/numbers';
import {
  describeFrequency,
  describeMonth,
  describeStreak,
  describeVerdict,
  type EvolutionReader,
} from '@/lib/evolution/rhythm-texts';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';
import { type StateAction, StateActionButton } from '@/components/ui/screen-states';

const DAYS_IN_WEEK = 7;

/** A resposta para "estou evoluindo?" em uma frase e, abaixo, o que a sustenta. */
export function EvolutionOverview({
  id,
  evolution,
  reader,
  startAction,
}: {
  id?: string;
  evolution: Evolution;
  reader: EvolutionReader;
  /** O que fazer quando ainda não há treino ou o aluno parou. */
  startAction: StateAction;
}) {
  const { rhythm, todayKey, verdict } = evolution;
  const { headline, detail } = describeVerdict(evolution, reader);
  const hasTrained = verdict !== 'not-started';

  return (
    <section
      id={id}
      aria-label="Resumo da evolução"
      className="min-w-0 scroll-mt-28 overflow-hidden rounded-2xl border border-line bg-card md:scroll-mt-6"
    >
      <div className="bg-inverse px-4 pb-4 pt-5 text-on-inverse sm:px-5">
        <h2 className="break-words font-display text-[28px] font-extrabold leading-[1.1] tracking-tight">
          {headline}
        </h2>
        <p className="mt-2 break-words text-[15px] font-medium leading-snug text-on-inverse-muted">
          {detail}
        </p>
        {hasTrained && <TrainedDaysByWeek weeks={rhythm.weeks} />}
        {(verdict === 'not-started' || verdict === 'paused') && (
          <div className="mt-4">
            <StateActionButton action={startAction} tone="highlight" />
          </div>
        )}
      </div>

      {hasTrained && (
        <ul className="divide-y divide-line px-4 sm:px-5">
          <Fact icon="history" {...describeMonth(rhythm, todayKey)} />
          <Fact icon="repeat" {...describeStreak(rhythm)} />
          <Fact icon="workouts" {...describeFrequency(rhythm)} />
        </ul>
      )}
    </section>
  );
}

function Fact({ icon, headline, detail }: { icon: NavIconName; headline: string; detail: string }) {
  return (
    <li className="flex items-center gap-3.5 py-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-chip text-ink">
        <NavIcon name={icon} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[17px] font-extrabold leading-tight text-ink">{headline}</p>
        <p className="mt-0.5 text-sm font-medium text-muted">{detail}</p>
      </div>
    </li>
  );
}

/** Uma coluna por semana e uma marca por dia treinado: dá para contar com o olho. */
function TrainedDaysByWeek({ weeks }: { weeks: TrainingRhythm['weeks'] }) {
  const [selectedIndex, setSelectedIndex] = useState(weeks.length - 1);
  const selectedWeek = weeks[selectedIndex];

  return (
    <div className="mt-5">
      <div role="group" aria-label="Dias treinados por semana" className="flex gap-1">
        {weeks.map((week, index) => {
          const isSelected = index === selectedIndex;
          return (
            <button
              key={week.weekStartKey}
              type="button"
              aria-pressed={isSelected}
              aria-label={describeWeek(week, index === weeks.length - 1)}
              onClick={() => setSelectedIndex(index)}
              onMouseEnter={() => setSelectedIndex(index)}
              className="flex min-w-0 flex-1 flex-col-reverse gap-[3px] py-1"
            >
              {Array.from({ length: DAYS_IN_WEEK }, (_, dayIndex) => (
                <span
                  key={dayIndex}
                  className={`h-2 w-full rounded-[3px] ${dayMarkClassName(
                    dayIndex < week.trainedDays,
                    isSelected,
                  )}`}
                />
              ))}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-2 text-sm font-semibold text-on-inverse">
        {describeWeek(selectedWeek, selectedIndex === weeks.length - 1)}
      </p>
    </div>
  );
}

function dayMarkClassName(isTrained: boolean, isSelected: boolean): string {
  if (!isTrained) return 'bg-on-inverse/10';
  return isSelected ? 'bg-brand' : 'bg-on-inverse/70';
}

function describeWeek(
  { weekStartKey, trainedDays }: TrainingRhythm['weeks'][number],
  isCurrentWeek: boolean,
): string {
  const when = isCurrentWeek ? 'Esta semana' : `Semana de ${formatDay(weekStartKey)}`;
  const amount =
    trainedDays === 0 ? 'nenhum treino' : pluralize(trainedDays, 'dia treinado', 'dias treinados');
  return `${when}: ${amount}`;
}
