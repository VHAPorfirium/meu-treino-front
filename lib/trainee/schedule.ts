import type { HistoryEntry, Reschedule, Workout } from '@/lib/types';
import { longWeekdayLabel, shortWeekdayLabel, toLocalDayKey } from './workout-history';

type RoutineWorkout = Pick<Workout, 'id' | 'dayOfWeek'>;

/** 'YYYY-MM-DD' no fuso do aparelho, sem passar por UTC. */
export function parseDayKey(dayKey: string): Date {
  const [year, month, day] = dayKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date: Date, dayCount: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + dayCount);
}

/** O treino é deste dia? Vale a remarcação; sem ela, vale a rotina da semana. */
export function isScheduledOn(
  workout: RoutineWorkout,
  date: Date,
  reschedules: Reschedule[],
): boolean {
  const dayKey = toLocalDayKey(date);
  const ownReschedules = reschedules.filter(({ workoutId }) => workoutId === workout.id);
  if (ownReschedules.some(({ scheduledDayKey }) => scheduledDayKey === dayKey)) return true;
  return (
    workout.dayOfWeek === date.getDay() &&
    !ownReschedules.some(({ originalDayKey }) => originalDayKey === dayKey)
  );
}

/** Remarcação que traz o treino para este dia, se houver. */
export function findRescheduleTo(
  workoutId: string,
  date: Date,
  reschedules: Reschedule[],
): Reschedule | undefined {
  const dayKey = toLocalDayKey(date);
  return reschedules.find(
    (reschedule) => reschedule.workoutId === workoutId && reschedule.scheduledDayKey === dayKey,
  );
}

/** Remarcações que ainda vão acontecer: de hoje em diante e sem sessão começada no dia novo. */
export function listOpenReschedules(
  reschedules: Reschedule[],
  historyEntries: Pick<HistoryEntry, 'date' | 'workout'>[],
  today: Date = new Date(),
): Reschedule[] {
  const todayDayKey = toLocalDayKey(today);
  return reschedules.filter(
    ({ workoutId, scheduledDayKey }) =>
      scheduledDayKey >= todayDayKey &&
      !historyEntries.some(
        ({ date, workout }) =>
          workout.id === workoutId && toLocalDayKey(new Date(date)) === scheduledDayKey,
      ),
  );
}

/** "terça, 22/12" */
export function describeDay(dayKey: string): string {
  const date = parseDayKey(dayKey);
  const dayAndMonth = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${longWeekdayLabel(date.getDay())}, ${dayAndMonth}`;
}

/** "hoje", "amanhã" ou "terça, 22/12". */
export function describeUpcomingDay(dayKey: string, today: Date = new Date()): string {
  if (dayKey === toLocalDayKey(today)) return 'hoje';
  if (dayKey === toLocalDayKey(addDays(today, 1))) return 'amanhã';
  return describeDay(dayKey);
}

/** "de terça, 22/12 para quarta, 23/12" */
export function describeMove({
  originalDayKey,
  scheduledDayKey,
}: Pick<Reschedule, 'originalDayKey' | 'scheduledDayKey'>): string {
  return `de ${describeDay(originalDayKey)} para ${describeDay(scheduledDayKey)}`;
}

/** "na terça" ou "no sábado". */
export function describeOnWeekday(dayKey: string): string {
  const dayOfWeek = parseDayKey(dayKey).getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  return `${isWeekend ? 'no' : 'na'} ${longWeekdayLabel(dayOfWeek)}`;
}

/** Dia do treino para a lista: "Ter", ou "Remarcado qua" quando a próxima vez mudou. */
export function describeWorkoutDay(
  workout: RoutineWorkout,
  openReschedules: Reschedule[],
): string | null {
  const openReschedule = openReschedules.find(({ workoutId }) => workoutId === workout.id);
  if (openReschedule) {
    const { scheduledDayKey } = openReschedule;
    const weekday = shortWeekdayLabel(parseDayKey(scheduledDayKey).getDay());
    return `Remarcado ${weekday.toLocaleLowerCase('pt-BR')}`;
  }
  return workout.dayOfWeek === null ? null : shortWeekdayLabel(workout.dayOfWeek);
}
