import type { BodyMeasurement, BodyMeasurementType } from '@/lib/types';
import type { ErrorRule } from '@/lib/forms/form-error';

export interface MeasurementKind {
  type: BodyMeasurementType;
  label: string;
  unit: 'kg' | 'cm';
}

/** Na ordem em que aparecem para registrar e escolher. */
export const MEASUREMENT_KINDS: MeasurementKind[] = [
  { type: 'WEIGHT', label: 'Peso', unit: 'kg' },
  { type: 'WAIST', label: 'Cintura', unit: 'cm' },
  { type: 'HIP', label: 'Quadril', unit: 'cm' },
  { type: 'CHEST', label: 'Peitoral', unit: 'cm' },
  { type: 'ARM', label: 'Braço', unit: 'cm' },
  { type: 'THIGH', label: 'Coxa', unit: 'cm' },
  { type: 'CALF', label: 'Panturrilha', unit: 'cm' },
];

export type MeasurementField = BodyMeasurementType | 'dayKey';

/** A API confere a faixa de cada medida e diz qual está errada. */
export const MEASUREMENT_ERROR_RULES: ErrorRule<MeasurementField>[] = [
  { pattern: /data|dia/i, field: 'dayKey' },
  ...MEASUREMENT_KINDS.map(({ type, label }) => ({ pattern: new RegExp(label, 'i'), field: type })),
];

export function historyOf(
  measurements: BodyMeasurement[],
  type: BodyMeasurementType,
): BodyMeasurement[] {
  return measurements.filter((measurement) => measurement.type === type);
}

export function latestOf(
  measurements: BodyMeasurement[],
  type: BodyMeasurementType,
): BodyMeasurement | undefined {
  const history = historyOf(measurements, type);
  return history[history.length - 1];
}
