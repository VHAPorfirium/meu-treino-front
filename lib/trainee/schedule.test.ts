import { describe, expect, it } from 'vitest';
import type { Reschedule, RescheduleOccurrence } from '@/lib/types';
import { pickOccurrence } from './pick-occurrence';
import {
  describeMove,
  describeOnWeekday,
  describeUpcomingDay,
  describeWorkoutDay,
  isScheduledOn,
  listOpenReschedules,
} from './schedule';

const TUESDAY = new Date(2026, 11, 22, 9, 0);
const WEDNESDAY = new Date(2026, 11, 23, 9, 0);
const NEXT_TUESDAY = new Date(2026, 11, 29, 9, 0);
const legs = { id: 'pernas', dayOfWeek: 2 };
const fromTuesdayToWednesday: Reschedule = {
  id: 'remarcacao-1',
  workoutId: 'pernas',
  originalDayKey: '2026-12-22',
  scheduledDayKey: '2026-12-23',
};

describe('em que dia o treino cai', () => {
  it('só a vez remarcada muda; a semana seguinte segue a rotina', () => {
    const reschedules = [fromTuesdayToWednesday];
    expect(isScheduledOn(legs, TUESDAY, reschedules)).toBe(false);
    expect(isScheduledOn(legs, WEDNESDAY, reschedules)).toBe(true);
    expect(isScheduledOn(legs, NEXT_TUESDAY, reschedules)).toBe(true);
    expect(isScheduledOn(legs, TUESDAY, [])).toBe(true);
  });
});

describe('remarcações em aberto', () => {
  const session = { date: WEDNESDAY.toISOString(), workout: { id: 'pernas', name: 'Pernas' } };

  it('sai da lista quando a sessão começa no dia novo ou quando o dia passa', () => {
    const reschedules = [fromTuesdayToWednesday];
    expect(listOpenReschedules(reschedules, [], TUESDAY)).toHaveLength(1);
    expect(listOpenReschedules(reschedules, [], WEDNESDAY)).toHaveLength(1);
    expect(listOpenReschedules(reschedules, [session], WEDNESDAY)).toHaveLength(0);
    expect(listOpenReschedules(reschedules, [], new Date(2026, 11, 24))).toHaveLength(0);
  });
});

describe('como o app fala dos dias', () => {
  it('diz a origem e o destino com dia da semana e data', () => {
    expect(describeMove(fromTuesdayToWednesday)).toBe('de terça, 22/12 para quarta, 23/12');
  });

  it('perto, fala como uma pessoa', () => {
    expect(describeUpcomingDay('2026-12-22', TUESDAY)).toBe('hoje');
    expect(describeUpcomingDay('2026-12-23', TUESDAY)).toBe('amanhã');
    expect(describeUpcomingDay('2026-12-25', TUESDAY)).toBe('sexta, 25/12');
  });

  it('acerta o artigo do fim de semana', () => {
    expect(describeOnWeekday('2026-12-22')).toBe('na terça');
    expect(describeOnWeekday('2026-12-26')).toBe('no sábado');
  });

  it('na lista, avisa que a próxima vez mudou', () => {
    expect(describeWorkoutDay(legs, [fromTuesdayToWednesday])).toBe('Remarcado qua');
    expect(describeWorkoutDay(legs, [])).toBe('Ter');
    expect(describeWorkoutDay({ id: 'livre', dayOfWeek: null }, [])).toBeNull();
  });
});

describe('qual vez do treino já vem escolhida', () => {
  const occurrence = (
    originalDayKey: string,
    scheduledDayKey = originalDayKey,
  ): RescheduleOccurrence => ({
    originalDayKey,
    scheduledDayKey,
    rescheduleId: null,
    targetDays: [],
  });
  const lastTuesday = occurrence('2026-12-22');
  const nextTuesday = occurrence('2026-12-29');

  it('a que passou sem ser feita vem antes da próxima', () => {
    expect(pickOccurrence([lastTuesday, nextTuesday], undefined, WEDNESDAY)).toBe(lastTuesday);
  });

  it('a de hoje vem antes de todas, e a pedida ganha sempre', () => {
    const movedToToday = occurrence('2026-12-29', '2026-12-23');
    expect(pickOccurrence([lastTuesday, movedToToday], undefined, WEDNESDAY)).toBe(movedToToday);
    expect(pickOccurrence([lastTuesday, movedToToday], '2026-12-22', WEDNESDAY)).toBe(lastTuesday);
  });
});
