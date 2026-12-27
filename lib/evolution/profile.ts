import type { TraineeGoal, TraineeProfileSummary } from '@/lib/types';
import type { ErrorRule } from '@/lib/forms/form-error';
import { formatNumber, parseNumber } from './numbers';

export const GOAL_OPTIONS: { value: TraineeGoal; label: string }[] = [
  { value: 'LOSE_WEIGHT', label: 'Perder peso' },
  { value: 'GAIN_MUSCLE', label: 'Ganhar músculo' },
  { value: 'GAIN_STRENGTH', label: 'Ficar mais forte' },
  { value: 'CONDITIONING', label: 'Ter mais fôlego' },
  { value: 'HEALTH', label: 'Cuidar da saúde' },
];

export type ProfileField = 'height' | 'currentWeight' | 'targetWeight';

export const PROFILE_ERROR_RULES: ErrorRule<ProfileField>[] = [
  { pattern: /altura/i, field: 'height' },
  { pattern: /peso que você quer/i, field: 'targetWeight' },
  { pattern: /peso/i, field: 'currentWeight' },
];

export function goalLabel(goal: TraineeGoal): string {
  return GOAL_OPTIONS.find(({ value }) => value === goal)?.label ?? '';
}

/** "1,70 m" */
export function formatHeight(heightInCentimeters: number): string {
  return `${(heightInCentimeters / 100).toFixed(2).replace('.', ',')} m`;
}

/** Aceita "1,70" e "170"; devolve em centímetros. */
export function parseHeight(text: string): number | null {
  const value = parseNumber(text);
  if (value === null) return null;
  return Math.round(value < 3 ? value * 100 : value);
}

/** "Faltam 3,5 kg", sem julgar se é para ganhar ou perder. */
export function describeTargetWeight(targetWeight: number, currentWeight?: number): string {
  if (currentWeight === undefined) return `${formatNumber(targetWeight)} kg`;
  const missing = Math.round(Math.abs(currentWeight - targetWeight) * 10) / 10;
  const status = missing === 0 ? 'alcançado' : `faltam ${formatNumber(missing)} kg`;
  return `${formatNumber(targetWeight)} kg, ${status}`;
}

export function isProfileEmpty(profile: TraineeProfileSummary): boolean {
  return Object.values(profile).every((value) => value === null);
}
