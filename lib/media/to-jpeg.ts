const JPEG_QUALITY = 0.88;

interface Frame {
  source: CanvasImageSource;
  width: number;
  height: number;
}

/** Desenha o quadro num JPEG, reduzindo se passar do lado máximo. */
export function drawAsJpeg(frame: Frame, maximumSide = Infinity): Promise<Blob | null> {
  if (!frame.width || !frame.height) return Promise.resolve(null);
  const scale = Math.min(1, maximumSide / Math.max(frame.width, frame.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(frame.width * scale);
  canvas.height = Math.round(frame.height * scale);
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  context.drawImage(frame.source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
}

/** Foto em JPEG, ou `null` quando o navegador não abre o formato (HEIC no Chrome, por exemplo). */
export async function convertPhotoToJpeg(file: File, maximumSide?: number): Promise<Blob | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();
    return await drawAsJpeg(
      { source: image, width: image.naturalWidth, height: image.naturalHeight },
      maximumSide,
    );
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
