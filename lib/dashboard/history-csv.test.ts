import { describe, expect, it } from 'vitest';
import type { HistoryEntry } from '@/lib/types';
import { buildHistoryCsv } from './history-csv';

describe('histórico exportado', () => {
  it('traz o dia real e, à parte, de que dia o treino veio', () => {
    const entry = {
      date: new Date(2026, 11, 23, 9, 0).toISOString(),
      rescheduledFromDayKey: '2026-12-22',
      completed: true,
      user: { id: 'aluna', name: 'Aluna Teste' },
      workout: { id: 'pernas', name: 'Pernas' },
      exerciseLogs: [],
    } as unknown as HistoryEntry;
    const [header, row] = buildHistoryCsv([entry]).split('\r\n');
    expect(header.endsWith(';Remarcado de')).toBe(true);
    expect(row.startsWith('23/12/2026')).toBe(true);
    expect(row.endsWith(';22/12/2026')).toBe(true);
  });
});
