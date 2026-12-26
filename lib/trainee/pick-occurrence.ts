import type { RescheduleOccurrence } from '@/lib/types';
import { toLocalDayKey } from './workout-history';

/**
 * Qual vez do treino a pessoa provavelmente quer remarcar: a que ela pediu, a de hoje,
 * a última que passou sem ser feita ou, por fim, a próxima.
 */
export function pickOccurrence(
  occurrences: RescheduleOccurrence[],
  requestedOriginalDayKey?: string,
  today: Date = new Date(),
): RescheduleOccurrence {
  const todayDayKey = toLocalDayKey(today);
  const lastMissed = occurrences
    .filter(({ scheduledDayKey }) => scheduledDayKey < todayDayKey)
    .at(-1);
  return (
    occurrences.find(({ originalDayKey }) => originalDayKey === requestedOriginalDayKey) ??
    occurrences.find(({ scheduledDayKey }) => scheduledDayKey === todayDayKey) ??
    lastMissed ??
    occurrences[0]
  );
}
