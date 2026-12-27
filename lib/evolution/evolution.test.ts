import { describe, expect, it } from 'vitest';
import type { Evolution, ExerciseLoadProgress, ProgressPhoto, TrainingRhythm } from '@/lib/types';
import { locateError } from '@/lib/forms/form-error';
import { ApiError } from '@/lib/api/client';
import { buildChartScale } from './chart-scale';
import { MEASUREMENT_ERROR_RULES } from './measurements';
import { describeDifference, formatNumber, parseNumber } from './numbers';
import { describeInterval, groupByMonth, labelPhotos } from './photos';
import { describeTargetWeight, formatHeight, parseHeight, PROFILE_ERROR_RULES } from './profile';
import {
  describeFrequency,
  describeMonth,
  describeStreak,
  describeVerdict,
  type EvolutionReader,
} from './rhythm-texts';

const ALUNA: EvolutionReader = { isOwner: true, subject: 'Você' };
const PERSONAL: EvolutionReader = { isOwner: false, subject: 'Ana' };
const HOJE = '2026-12-20';

function ritmo(
  changes: Partial<TrainingRhythm> = {},
  month: Partial<TrainingRhythm['month']> = {},
) {
  return {
    totalSessions: 20,
    firstDayKey: '2026-09-07',
    lastDayKey: '2026-12-18',
    daysSinceLastTraining: 2,
    streakInWeeks: 3,
    bestStreakInWeeks: 5,
    weeks: [3, 3, 2, 4, 3, 2, 3, 1].map((trainedDays, index) => ({
      weekStartKey: `2026-${index < 4 ? '11' : '12'}-0${index + 1}`,
      trainedDays,
    })),
    ...changes,
    month: {
      monthKey: '2026-12',
      sessions: 8,
      previousMonthKey: '2026-11',
      previousMonthSessions: 9,
      previousSamePeriodSessions: 5,
      comparison: 'ready',
      ...month,
    },
  } as TrainingRhythm;
}

const carga = (name: string): ExerciseLoadProgress => ({
  exerciseId: name,
  name,
  namePt: null,
  points: [],
  hasRecentRecord: true,
});

describe('estou evoluindo?', () => {
  const responder = (
    verdict: Evolution['verdict'],
    { rhythm = ritmo(), loads = [] as ExerciseLoadProgress[], reader = ALUNA } = {},
  ) => describeVerdict({ verdict, rhythm, loads }, reader);

  it('diz por que está evoluindo', () => {
    expect(responder('improving', { loads: [carga('supino reto')] })).toEqual({
      headline: 'Você está evoluindo',
      detail: 'Mais treinos que em novembro e mais carga em Supino reto.',
    });
    const soCarga = responder('improving', {
      rhythm: ritmo({}, { sessions: 4 }),
      loads: [carga('a'), carga('b')],
    });
    expect(soCarga.detail).toBe('Mais carga em 2 exercícios.');
  });

  it('para o personal, fala do aluno', () => {
    expect(responder('steady', { reader: PERSONAL }).headline).toBe('Ana está mantendo o ritmo');
    expect(responder('not-started', { reader: PERSONAL }).headline).toBe(
      'Ana ainda não concluiu um treino',
    );
  });

  it('quando caiu, diz quanto falta', () => {
    expect(responder('slowing', { rhythm: ritmo({}, { sessions: 4 }) }).detail).toBe(
      'Com mais 1 treino, o ritmo volta ao de novembro.',
    );
  });

  it('um treino só não vira plural', () => {
    expect(responder('starting', { rhythm: ritmo({ totalSessions: 1 }) }).detail).toBe(
      '1 treino concluído. A partir de 4 já dá para comparar.',
    );
  });
});

describe('mês contra o mês anterior', () => {
  const comparar = (month: Partial<TrainingRhythm['month']>, todayKey = HOJE) =>
    describeMonth(ritmo({}, month), todayKey).detail;

  it('compara até o mesmo dia, em palavras', () => {
    expect(describeMonth(ritmo(), HOJE)).toEqual({
      headline: '8 treinos em dezembro',
      detail: '3 a mais que até o dia 20 de novembro',
    });
    expect(comparar({ sessions: 5 })).toBe('O mesmo que até o dia 20 de novembro');
    expect(comparar({ sessions: 3 })).toBe('2 a menos que até o dia 20 de novembro');
  });

  it('no dia 31, novembro já acabou', () => {
    expect(comparar({}, '2026-12-31')).toBe('3 a mais que em novembro');
  });

  it('sem comparação justa, explica em vez de mostrar um número', () => {
    expect(comparar({ comparison: 'first-month' })).toContain('Primeiro mês');
    expect(comparar({ comparison: 'too-early' })).toBe('O mês começou agora. Em novembro foram 9.');
    expect(comparar({ previousMonthSessions: 0 })).toBe('Em novembro não teve treino.');
  });
});

describe('sequência e frequência', () => {
  it('sequência em semanas, com a melhor', () => {
    expect(describeStreak(ritmo())).toEqual({
      headline: '3 semanas seguidas',
      detail: 'A melhor foi de 5 semanas',
    });
    expect(describeStreak(ritmo({ streakInWeeks: 5 })).detail).toBe(
      'É a melhor sequência até agora',
    );
    expect(describeStreak(ritmo({ streakInWeeks: 0 })).headline).toBe('Sem sequência agora');
  });

  it('média das quatro últimas semanas completas, sem a atual', () => {
    expect(describeFrequency(ritmo())).toEqual({
      headline: '3 dias por semana',
      detail: 'Em média, nas últimas 4 semanas',
    });
  });

  it('quem começou nesta semana vê a semana, não uma média', () => {
    expect(describeFrequency(ritmo({ firstDayKey: '2026-12-17' })).headline).toBe(
      '1 dia nesta semana',
    );
  });
});

describe('números', () => {
  it('lê vírgula e ponto e recusa o que não é número', () => {
    expect(parseNumber(' 71,5 ')).toBe(71.5);
    expect(parseNumber('71.5')).toBe(71.5);
    expect(['', 'abc', '-3', '0'].map(parseNumber)).toEqual([null, null, null, null]);
    expect(formatNumber(71.25)).toBe('71,3');
  });

  it('diferença em palavras', () => {
    expect(describeDifference(74, 71.5, 'kg')).toBe('2,5 kg a menos');
    expect(describeDifference(30, 32, 'cm')).toBe('2 cm a mais');
    expect(describeDifference(30, 30, 'cm')).toBe('igual');
  });

  it('altura em metros ou centímetros', () => {
    expect([parseHeight('1,70'), parseHeight('170'), parseHeight('')]).toEqual([170, 170, null]);
    expect(formatHeight(170)).toBe('1,70 m');
  });

  it('peso desejado diz quanto falta', () => {
    expect(describeTargetWeight(68, 71.5)).toBe('68 kg, faltam 3,5 kg');
    expect(describeTargetWeight(68, 68)).toBe('68 kg, alcançado');
    expect(describeTargetWeight(68)).toBe('68 kg');
  });
});

describe('erro da API no campo certo', () => {
  it('medidas e resumo', () => {
    const fieldOf = (message: string) =>
      locateError(new ApiError(400, message), MEASUREMENT_ERROR_RULES).field;
    expect(fieldOf('A cintura precisa ficar entre 30 e 250 cm.')).toBe('WAIST');
    expect(fieldOf('O braço precisa ficar entre 10 e 100 cm.')).toBe('ARM');
    expect(fieldOf('A data da medida não pode ser no futuro.')).toBe('dayKey');

    const profileFieldOf = (message: string) =>
      locateError(new ApiError(400, message), PROFILE_ERROR_RULES).field;
    expect(profileFieldOf('O peso precisa ficar entre 20 e 400 kg.')).toBe('currentWeight');
    expect(profileFieldOf('O peso que você quer alcançar precisa ficar entre 20 e 400 kg.')).toBe(
      'targetWeight',
    );
  });
});

describe('escala do gráfico', () => {
  it('usa o tempo de verdade e linhas em valores redondos', () => {
    const points = [
      { dayKey: '2026-12-01', value: 40 },
      { dayKey: '2026-12-03', value: 42 },
      { dayKey: '2026-12-11', value: 47 },
    ];
    const { ticks, positionOf } = buildChartScale(points);
    expect(ticks).toEqual([40, 45, 50]);
    expect(points.map((point) => positionOf(point).left)).toEqual([0, 20, 100]);
    expect(positionOf(points[0]).bottom).toBe(0);
  });

  it('valores iguais não dividem por zero', () => {
    const { ticks, positionOf } = buildChartScale([
      { dayKey: '2026-12-01', value: 40 },
      { dayKey: '2026-12-08', value: 40 },
    ]);
    expect(ticks.length).toBeGreaterThan(1);
    expect(positionOf({ dayKey: '2026-12-08', value: 40 }).bottom).toBe(0);
  });
});

describe('fotos', () => {
  const foto = (id: string, takenAt: string) => ({ id, takenAt, note: null }) as ProgressPhoto;
  const photos = [
    foto('a', '2026-11-05T15:00:00Z'),
    foto('b', '2026-12-10T15:00:00Z'),
    foto('c', '2026-12-10T18:00:00Z'),
  ];

  it('duas do mesmo dia se distinguem na escolha', () => {
    const [, segunda, terceira] = labelPhotos(photos).map(({ label }) => label);
    expect(terceira).toBe(`${segunda} (2ª)`);
  });

  it('linha do tempo por mês, a mais nova primeiro', () => {
    const months = groupByMonth(photos);
    expect(months.map(({ month }) => month)).toEqual(['Dezembro de 2026', 'Novembro de 2026']);
    expect(months[0].photos.map(({ id }) => id)).toEqual(['c', 'b']);
  });

  it('intervalo na unidade que se fala', () => {
    expect(describeInterval(photos[0], photos[1])).toBe('5 semanas entre as fotos');
    expect(describeInterval(photos[2], photos[1])).toBe('Fotos do mesmo dia');
  });
});
