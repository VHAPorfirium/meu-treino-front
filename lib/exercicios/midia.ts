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
const MAXIMUM_VIDEO_SIZE = 50 * MEGABYTE;
const VIDEO_EXTENSION_BY_TYPE: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export const ACCEPTED_MEDIA_TYPES = ['image/*', ...Object.keys(VIDEO_EXTENSION_BY_TYPE)].join(',');

export const isVideoFile = (file: Pick<File, 'type'>) => file.type.startsWith('video/');
export const videoExtensionOf = (file: Pick<File, 'type'>) => VIDEO_EXTENSION_BY_TYPE[file.type];

/** Por que este arquivo não serve, antes de gastar a internet da pessoa com ele. */
export function describeMediaProblem(file: Pick<File, 'type' | 'size'>): string | undefined {
  if (isVideoFile(file)) {
    if (!videoExtensionOf(file)) return 'Este tipo de vídeo não abre no app. Use MP4.';
    if (file.size > MAXIMUM_VIDEO_SIZE)
      return 'O vídeo passa de 50 MB. Corte um trecho mais curto.';
    return undefined;
  }
  if (!file.type.startsWith('image/')) return 'Escolha uma foto ou um vídeo.';
  if (file.size > MAXIMUM_PHOTO_SIZE) return 'A foto passa de 15 MB. Escolha uma menor.';
  return undefined;
}
