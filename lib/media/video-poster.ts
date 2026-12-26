import { drawAsJpeg } from './to-jpeg';

const LOAD_TIMEOUT_MS = 20_000;
/** Os primeiros quadros costumam ser a pessoa se ajeitando ou a tela preta. */
const POSTER_SECOND = 1;

/** Capa do vídeo. Falha quando o navegador não consegue abrir o arquivo. */
export async function captureVideoPoster(file: File, maximumSide: number): Promise<Blob | null> {
  const video = document.createElement('video');
  const objectUrl = URL.createObjectURL(file);
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = objectUrl;
    await waitFor(video, 'loadeddata');
    video.currentTime = Math.min(POSTER_SECOND, video.duration / 2 || 0);
    await waitFor(video, 'seeked');
    return await drawAsJpeg(
      { source: video, width: video.videoWidth, height: video.videoHeight },
      maximumSide,
    );
  } finally {
    video.removeAttribute('src');
    URL.revokeObjectURL(objectUrl);
  }
}

function waitFor(video: HTMLVideoElement, eventName: 'loadeddata' | 'seeked'): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('o vídeo não abriu a tempo')),
      LOAD_TIMEOUT_MS,
    );
    const settle = (finish: () => void) => () => {
      clearTimeout(timeout);
      finish();
    };
    video.addEventListener(eventName, settle(resolve), { once: true });
    video.addEventListener(
      'error',
      settle(() => reject(new Error('vídeo não abriu'))),
      { once: true },
    );
  });
}
