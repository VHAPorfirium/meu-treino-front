import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/client';
import { describeUploadError } from './upload-error';

describe('erro ao enviar foto ou vídeo', () => {
  it('mostra a explicação da API', () => {
    const message = 'O vídeo passa de 30 MB. Corte um trecho mais curto.';
    expect(describeUploadError(new ApiError(413, message))).toBe(message);
    expect(describeUploadError(new ApiError(507, 'O servidor está sem espaço'))).toContain(
      'espaço',
    );
  });

  it('arquivo cortado pelo proxy também tem explicação', () => {
    expect(describeUploadError(new ApiError(413, 'Erro 413'))).toContain('grande demais');
  });

  it('queda de internet ou do servidor pede para tentar de novo', () => {
    expect(describeUploadError(new TypeError('Failed to fetch'))).toContain('tente de novo');
    expect(describeUploadError(new ApiError(502, 'Erro 502'))).toContain('tente de novo');
  });
});
