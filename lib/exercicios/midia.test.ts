import { describe, expect, it } from 'vitest';
import { describeMediaProblem, pickExerciseMedia } from './midia';

const semMidia = { videoUrl: null, gifUrl: null, thumbnailUrl: null };
const MEGABYTE = 1024 * 1024;

describe('mídia do exercício', () => {
  it('o vídeo vem antes da foto, com a foto de capa', () => {
    expect(pickExerciseMedia({ ...semMidia, videoUrl: 'v.mp4', thumbnailUrl: 'capa.jpg' })).toEqual(
      {
        kind: 'video',
        url: 'v.mp4',
        posterUrl: 'capa.jpg',
      },
    );
  });

  it('a animação do catálogo vem antes da miniatura', () => {
    expect(pickExerciseMedia({ ...semMidia, gifUrl: 'a.gif', thumbnailUrl: 'a.jpg' })?.url).toBe(
      'a.gif',
    );
  });

  it('se o vídeo não abrir, mostra a capa; se nada abrir, não mostra nada', () => {
    const exercise = { ...semMidia, videoUrl: 'v.mov', thumbnailUrl: 'capa.jpg' };
    expect(pickExerciseMedia(exercise, ['v.mov'])).toEqual({ kind: 'image', url: 'capa.jpg' });
    expect(pickExerciseMedia(exercise, ['v.mov', 'capa.jpg'])).toBeNull();
    expect(pickExerciseMedia(semMidia)).toBeNull();
  });
});

describe('arquivo escolhido', () => {
  it('aceita foto e vídeo comuns de celular', () => {
    expect(describeMediaProblem({ type: 'image/jpeg', size: 4 * MEGABYTE })).toBeUndefined();
    expect(describeMediaProblem({ type: 'video/quicktime', size: 30 * MEGABYTE })).toBeUndefined();
  });

  it('explica o que fazer quando não serve', () => {
    expect(describeMediaProblem({ type: 'video/mp4', size: 31 * MEGABYTE })).toContain(
      'mais curto',
    );
    expect(describeMediaProblem({ type: 'image/png', size: 16 * MEGABYTE })).toContain('menor');
    expect(describeMediaProblem({ type: 'image/gif', size: 11 * MEGABYTE })).toContain('GIF');
    expect(describeMediaProblem({ type: 'video/x-msvideo', size: MEGABYTE })).toContain('MP4');
    expect(describeMediaProblem({ type: 'application/pdf', size: MEGABYTE })).toContain(
      'foto ou um vídeo',
    );
  });
});
