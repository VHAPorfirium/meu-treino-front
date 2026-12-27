import type { Exercise } from '@/lib/types';

export type ExerciseMedia =
  { kind: 'video'; url: string; posterUrl: string | null } | { kind: 'image'; url: string };

/** O que mostrar do exercício: vídeo, animação ou foto, pulando o que não abriu. */
export function pickExerciseMedia(
  exercise: Pick<Exercise, 'videoUrl' | 'gifUrl' | 'thumbnailUrl'>,
  brokenUrls: string[] = [],
): ExerciseMedia | null {
  const isUsable = (url?: string | null): url is string =>
    Boolean(url) && !brokenUrls.includes(url!);
  if (isUsable(exercise.videoUrl)) {
    return { kind: 'video', url: exercise.videoUrl, posterUrl: exercise.thumbnailUrl };
  }
  const imageUrl = [exercise.gifUrl, exercise.thumbnailUrl].find(isUsable);
  return imageUrl ? { kind: 'image', url: imageUrl } : null;
}

const MEGABYTE = 1024 * 1024;
const MAXIMUM_PHOTO_SIZE = 15 * MEGABYTE;
/** GIF vai sem reduzir, senão a animação para: vale o limite do servidor. */
const MAXIMUM_GIF_SIZE = 10 * MEGABYTE;
const MAXIMUM_VIDEO_SIZE = 30 * MEGABYTE;
const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

export const ACCEPTED_MEDIA_TYPES = ['image/*', ...ACCEPTED_VIDEO_TYPES].join(',');

export const isVideoFile = (file: Pick<File, 'type'>) => file.type.startsWith('video/');

/** Por que este arquivo não serve, antes de gastar a internet da pessoa com ele. */
export function describeMediaProblem(file: Pick<File, 'type' | 'size'>): string | undefined {
  if (isVideoFile(file)) {
    if (!ACCEPTED_VIDEO_TYPES.includes(file.type))
      return 'Este tipo de vídeo não abre no app. Use MP4.';
    if (file.size > MAXIMUM_VIDEO_SIZE)
      return 'O vídeo passa de 30 MB. Corte um trecho mais curto.';
    return undefined;
  }
  if (!file.type.startsWith('image/')) return 'Escolha uma foto ou um vídeo.';
  if (file.type === 'image/gif' && file.size > MAXIMUM_GIF_SIZE) {
    return 'O GIF passa de 10 MB. Escolha um menor ou envie um vídeo.';
  }
  if (file.size > MAXIMUM_PHOTO_SIZE) return 'A foto passa de 15 MB. Escolha uma menor.';
  return undefined;
}
