/** "71,5" — no máximo uma casa, do jeito que se fala. */
export function formatNumber(value: number): string {
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}

/** Aceita "71,5" e "71.5"; `null` quando não é um número positivo. */
export function parseNumber(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** "2,5 kg a menos", "3 cm a mais" ou "igual". */
export function describeDifference(first: number, last: number, unit: string): string {
  const difference = Math.round((last - first) * 10) / 10;
  if (difference === 0) return 'igual';
  return `${formatNumber(Math.abs(difference))} ${unit} a ${difference > 0 ? 'mais' : 'menos'}`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
