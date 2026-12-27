import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Evolution } from '@/lib/types';
import type { EvolutionReader } from '@/lib/evolution/rhythm-texts';
import { EvolutionReport } from './evolution-report';

const NEW_TRAINEE: Evolution = {
  todayKey: '2026-12-20',
  verdict: 'not-started',
  rhythm: {
    totalSessions: 0,
    firstDayKey: null,
    lastDayKey: null,
    daysSinceLastTraining: null,
    streakInWeeks: 0,
    bestStreakInWeeks: 0,
    month: {
      monthKey: '2026-12',
      sessions: 0,
      previousMonthKey: '2026-11',
      previousMonthSessions: 0,
      previousSamePeriodSessions: 0,
      comparison: 'first-month',
    },
    weeks: [{ weekStartKey: '2026-12-14', trainedDays: 0 }],
  },
  loads: [],
  profile: { goal: null, goalDetails: null, heightInCentimeters: null, targetWeight: null },
  measurements: [],
};

const measurement = (id: string, dayKey: string, value: number) => ({
  id,
  type: 'WEIGHT' as const,
  value,
  dayKey,
  recordedByTrainer: false,
  canDelete: true,
});

function renderReport(changes: Partial<Evolution>, reader?: EvolutionReader): string {
  return renderToStaticMarkup(
    <EvolutionReport
      evolution={{ ...NEW_TRAINEE, ...changes }}
      reader={reader ?? { isOwner: true, subject: 'Você' }}
      startAction={{ label: 'Ver treino de hoje', href: '/treino' }}
      registerLoadAction={{ label: 'Ver meus treinos', href: '/treino/meus' }}
      askForProfile={
        reader && !reader.isOwner ? { label: 'Pedir por recado', onClick: () => {} } : undefined
      }
      recordMeasurements={async () => {}}
      measurementsDraftKey="teste"
      onChanged={async () => {}}
    />,
  );
}

describe('evolução na tela', () => {
  it('aluno novo: cada parte explica o vazio e oferece o próximo passo', () => {
    const html = renderReport({});
    expect(html).toContain('Sua evolução começa no primeiro treino');
    for (const action of [
      'Ver treino de hoje',
      'Preencher resumo',
      'Ver meus treinos',
      'Registrar a primeira',
    ]) {
      expect(html).toContain(action);
    }
    // sem treino, zero em destaque só desanimaria
    expect(html).not.toContain('0 treinos');
  });

  it('com duas medidas mostra a primeira, a última e a diferença', () => {
    const html = renderReport({
      measurements: [measurement('a', '2026-09-03', 74), measurement('b', '2026-12-20', 71.5)],
    });
    expect(html).toContain('74 kg');
    expect(html).toContain('71,5 kg');
    expect(html).toContain('2,5 kg a menos');
    expect(html).toContain('Ver 2 registros');
  });

  it('com uma medida só, não inventa linha: diz quando ela começa', () => {
    const html = renderReport({ measurements: [measurement('a', '2026-12-20', 74)] });
    expect(html).toContain('Primeiro registro');
    expect(html).not.toContain('type="range"');
  });

  it('o personal vê o mesmo conteúdo, mas não edita o resumo do aluno', () => {
    const html = renderReport({}, { isOwner: false, subject: 'Ana' });
    expect(html).toContain('Ana ainda não concluiu um treino');
    expect(html).toContain('Registrar a primeira');
    expect(html).toContain('Pedir por recado');
    expect(html).not.toContain('Preencher resumo');
    expect(html).not.toContain('Editar');
  });
});
