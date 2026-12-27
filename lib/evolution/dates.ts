import { parseDayKey } from '@/lib/trainee/schedule';

/** "20 dez" ou, quando não é deste ano, "20 dez 2025". */
export function formatDay(dayKey: string, today: Date = new Date()): string {
  const day = parseDayKey(dayKey);
  const isThisYear = day.getFullYear() === today.getFullYear();
  const parts = [
    day.getDate(),
    day.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
  ];
  return [...parts, ...(isThisYear ? [] : [day.getFullYear()])].join(' ');
}

/** "dezembro", a partir de 'AAAA-MM'. */
export function monthName(monthKey: string): string {
  return parseDayKey(`${monthKey}-01`).toLocaleDateString('pt-BR', { month: 'long' });
}

export function countDaysInMonth(monthKey: string): number {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}
