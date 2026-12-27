import { ApiError } from '@/lib/api/client';

const FILE_TOO_LARGE = 413;
const DISK_FULL = 507;

/** O que dizer quando a foto ou o vídeo não chegou ao servidor. */
export function describeUploadError(error: unknown): string {
  const interruptedMessage = 'O envio parou no meio. Confira a internet e tente de novo.';
  if (!(error instanceof ApiError)) return interruptedMessage;
  // o proxy na frente da API corta o arquivo antes dela, e sem explicar
  if (error.status === FILE_TOO_LARGE && !error.message.includes('MB')) {
    return 'O arquivo é grande demais. Escolha um menor.';
  }
  const isExplained = error.status < 500 || error.status === DISK_FULL;
  return isExplained ? error.message : interruptedMessage;
}
