import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Exercise } from '@/lib/types';
import { ExerciseMediaView } from './exercise-media-view';
import { ExerciseSuggestions } from './exercise-suggestions';
import { ExerciseThumb } from './exercise-thumb';

const exercise: Exercise = {
  id: 'exercicio-1',
  name: 'Elevação lateral no banco',
  target: 'Deltoides',
  bodyPart: 'shoulders',
  equipment: 'Halteres',
  gifUrl: null,
  thumbnailUrl: null,
  instructions: null,
};

const renderMedia = (changes: Partial<Exercise>) =>
  renderToStaticMarkup(
    <ExerciseMediaView
      exercise={{ ...exercise, ...changes }}
      whenThereIsNone="Siga o passo a passo abaixo."
    />,
  );

describe('mídia na tela do exercício', () => {
  it('sem foto nem vídeo mostra o grupo muscular e o que fazer, sem área listrada', () => {
    const html = renderMedia({});
    expect(html).toContain('Ombros');
    expect(html).toContain('Siga o passo a passo abaixo.');
    expect(html).not.toContain('gradient');
  });

  it('com vídeo, mostra o vídeo com controles e a capa', () => {
    const html = renderMedia({ videoUrl: 'https://a/v.mp4', thumbnailUrl: 'https://a/capa.jpg' });
    expect(html).toContain('<video');
    expect(html).toContain('controls');
    expect(html).toContain('poster="https://a/capa.jpg"');
    expect(html).not.toContain('Siga o passo a passo abaixo.');
  });

  it('com foto, mostra a foto', () => {
    expect(renderMedia({ gifUrl: 'https://a/foto.jpg' })).toContain('src="https://a/foto.jpg"');
  });

  it('miniatura sem foto vira ícone, não faixa', () => {
    const html = renderToStaticMarkup(<ExerciseThumb url={null} />);
    expect(html).toContain('<svg');
    expect(html).not.toContain('gradient');
  });
});

describe('parecidos do catálogo', () => {
  it('cada um tem a foto e o botão que resolve em um toque', () => {
    const html = renderToStaticMarkup(
      <ExerciseSuggestions
        exercises={[{ ...exercise, thumbnailUrl: 'https://a/foto.jpg' }]}
        actionLabel="Usar"
        onPick={() => {}}
      />,
    );
    expect(html).toContain('src="https://a/foto.jpg"');
    expect(html).toContain('aria-label="Usar Elevação lateral no banco"');
  });
});
