import type { ProgressPhoto } from '@/lib/types';
import { toLocalDayKey } from '@/lib/trainee/workout-history';
import { formatDay } from './dates';
import { pluralize } from './numbers';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const photoDay = (photo: ProgressPhoto) => formatDay(toLocalDayKey(new Date(photo.takenAt)));

/** Da mais antiga para a mais nova. */
export function sortByDate(photos: ProgressPhoto[]): ProgressPhoto[] {
  return [...photos].sort(
    (first, second) => Date.parse(first.takenAt) - Date.parse(second.takenAt),
  );
}

/** Nome de cada foto na lista de escolha; duas do mesmo dia ganham um número. */
export function labelPhotos(sortedPhotos: ProgressPhoto[]): { id: string; label: string }[] {
  const photosSeenByDay = new Map<string, number>();
  return sortedPhotos.map((photo) => {
    const day = photoDay(photo);
    const position = (photosSeenByDay.get(day) ?? 0) + 1;
    photosSeenByDay.set(day, position);
    return { id: photo.id, label: position === 1 ? day : `${day} (${position}ª)` };
  });
}

/** Linha do tempo: as mais novas primeiro, juntas por mês ("Dezembro de 2026"). */
export function groupByMonth(
  photos: ProgressPhoto[],
): { month: string; photos: ProgressPhoto[] }[] {
  const photosByMonth = new Map<string, ProgressPhoto[]>();
  for (const photo of sortByDate(photos).reverse()) {
    const month = new Date(photo.takenAt).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
    photosByMonth.set(month, [...(photosByMonth.get(month) ?? []), photo]);
  }
  return Array.from(photosByMonth, ([month, monthPhotos]) => ({
    month: month.charAt(0).toUpperCase() + month.slice(1),
    photos: monthPhotos,
  }));
}

/** "3 meses entre as fotos", na unidade que se fala. */
export function describeInterval(first: ProgressPhoto, second: ProgressPhoto): string {
  const days = Math.round(
    Math.abs(Date.parse(second.takenAt) - Date.parse(first.takenAt)) / MILLISECONDS_PER_DAY,
  );
  if (days === 0) return 'Fotos do mesmo dia';
  if (days < 14) return `${pluralize(days, 'dia', 'dias')} entre as fotos`;
  if (days < 60) return `${Math.round(days / 7)} semanas entre as fotos`;
  return `${Math.round(days / 30)} meses entre as fotos`;
}
