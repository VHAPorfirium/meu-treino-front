import { exercisesApi } from '@/lib/api/endpoints';
import { convertPhotoToJpeg } from '@/lib/media/to-jpeg';
import { captureVideoPoster } from '@/lib/media/video-poster';
import { isVideoFile, videoExtensionOf } from './midia';

/** Lado maior da foto: bom na tela cheia do celular, leve na internet da academia. */
const MAXIMUM_PHOTO_SIDE = 1280;

/** Onde ficaram os arquivos no Storage; vai junto ao salvar o exercício. */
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
  const videoPath = await sendFile(file, videoExtensionOf(file));
  return { photoPath: poster && (await sendFile(poster, 'jpg')), videoPath };
}

async function uploadPhoto(file: File): Promise<string> {
  // reduzir um GIF pararia a animação
  if (file.type === 'image/gif') return sendFile(file, 'gif');
  const photo = await convertPhotoToJpeg(file, MAXIMUM_PHOTO_SIDE);
  if (!photo) {
    throw new MediaUploadError('Esta foto não abre no navegador. Escolha em JPG, PNG ou WebP.');
  }
  return sendFile(photo, 'jpg');
}

/** O arquivo vai direto do navegador para o Storage, sem passar pela API. */
async function sendFile(content: Blob, extension: string): Promise<string> {
  const { path, uploadUrl } = await exercisesApi.requestMediaUpload(extension);
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': content.type },
    body: content,
  }).catch(() => null);
  if (!response?.ok) {
    throw new MediaUploadError('O envio parou no meio. Confira a internet e salve de novo.');
  }
  return path;
}
