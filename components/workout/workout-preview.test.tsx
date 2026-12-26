import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { WorkoutDetail } from '@/lib/types';
import { WorkoutPreview } from './workout-preview';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  usePathname: () => '/dashboard/treinos',
}));

const exercise = {
  id: 'supino',
  name: 'bench press',
  namePt: 'Supino reto',
  target: 'pectorals',
  bodyPart: 'chest',
  equipment: 'barbell',
  equipmentPt: 'Barra',
  gifUrl: null,
  thumbnailUrl: null,
  instructions: null,
};

const workout: WorkoutDetail = {
  id: 'treino-a',
  name: 'Peito e tríceps',
  dayOfWeek: 1,
  active: true,
  createdAt: '2026-12-01T10:00:00.000Z',
  assignees: [],
  exercises: [
    {
      id: 'item-1',
      order: 1,
      mode: 'REPS',
      sets: 4,
      reps: '8-10',
      durationSeconds: null,
      restSeconds: 90,
      notes: null,
      exercise,
    },
  ],
};

describe('WorkoutPreview', () => {
  it('mostra o que o aluno vê: nome, prescrição, descanso e as ações do treino', () => {
    const markup = renderToStaticMarkup(<WorkoutPreview workout={workout} />);
    for (const visibleText of [
      'Peito e tríceps',
      'Supino reto',
      '4 × 8-10',
      '90s desc.',
      'Série 1/4',
      'Iniciar treino',
    ]) {
      expect(markup).toContain(visibleText);
    }
  });

  it('é só para olhar: nada dentro dela responde a toque ou teclado', () => {
    expect(renderToStaticMarkup(<WorkoutPreview workout={workout} />)).toMatch(/^<div inert=""/);
  });

  it('treino sem exercício mostra o aviso que o aluno veria', () => {
    const markup = renderToStaticMarkup(<WorkoutPreview workout={{ ...workout, exercises: [] }} />);
    expect(markup).toContain('ainda não tem exercícios');
  });
});
