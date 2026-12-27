import { exercisesApi } from '@/lib/api/endpoints';
import { convertPhotoToJpeg } from '@/lib/media/to-jpeg';
import { describeUploadError } from '@/lib/media/upload-error';
import { captureVideoPoster } from '@/lib/media/video-poster';
import { isVideoFile } from './midia';

/** Lado maior da foto: bom na tela cheia do celular, leve na internet da academia. */
const MAXIMUM_PHOTO_SIDE = 1280;

/** Onde o servidor guardou os arquivos; vai junto ao salvar o exercício. */
export interface UploadedMediaPaths {
  photoPath: string | null;
  videoPath: string | null;
}

/** Mensagem pronta para mostrar no campo da foto ou vídeo. */
export class MediaUploadError extends Error {}

export async function uploadExerciseMedia(file: File): Promise<UploadedMediaPaths> {
  if (!isVideoFile(file)) return { photoPath: await uploadPhoto(file), videoPath: null };

  const poster = await captureVideoPoster(file, MAXIMUM_PHOTO_SIDE).catch(() => {
    throw new MediaUploadError(
      'Este vídeo não abre no navegador, e pode não abrir para o aluno. Exporte em MP4 e tente de novo.',
    );
  });
  const videoPath = await sendFile(file);
  return { photoPath: poster && (await sendFile(poster)), videoPath };
}

async function uploadPhoto(file: File): Promise<string> {
  // reduzir um GIF pararia a animação
  if (file.type === 'image/gif') return sendFile(file);
  const photo = await convertPhotoToJpeg(file, MAXIMUM_PHOTO_SIDE);
  if (!photo) {
    throw new MediaUploadError('Esta foto não abre no navegador. Escolha em JPG, PNG ou WebP.');
  }
  return sendFile(photo);
}

async function sendFile(content: Blob): Promise<string> {
  try {
    const { path } = await exercisesApi.sendMedia(content);
    return path;
  } catch (error) {
    throw new MediaUploadError(describeUploadError(error));
  }
}
