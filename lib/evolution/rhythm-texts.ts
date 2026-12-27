import type { Evolution, TrainingRhythm } from '@/lib/types';
import { nomeExercicio } from '@/lib/exercicios/modo';
import { countDaysInMonth, monthName } from './dates';
import { formatNumber, pluralize } from './numbers';

/** De quem é a evolução na frase: do próprio aluno ("Você") ou de um aluno, para o personal. */
export interface EvolutionReader {
  isOwner: boolean;
  /** "Você" ou o primeiro nome do aluno. */
  subject: string;
}

export interface Sentence {
  headline: string;
  detail: string;
}

const RECENT_WEEKS = 4;
const SESSIONS_TO_COMPARE = 4;

/** A resposta para "estou evoluindo?", com o motivo. */
export function describeVerdict(
  { verdict, rhythm, loads }: Pick<Evolution, 'verdict' | 'rhythm' | 'loads'>,
  { isOwner, subject }: EvolutionReader,
): Sentence {
  const { month, daysSinceLastTraining, totalSessions } = rhythm;
  const previousMonth = monthName(month.previousMonthKey);

  switch (verdict) {
    case 'not-started':
      return {
        headline: isOwner
          ? 'Sua evolução começa no primeiro treino'
          : `${subject} ainda não concluiu um treino`,
        detail: 'Depois dele, a frequência e a carga já aparecem aqui.',
      };
    case 'paused':
      return {
        headline: `${subject} está há ${daysSinceLastTraining} dias sem treinar`,
        detail: isOwner
          ? 'Um treino nesta semana já começa uma nova sequência.'
          : 'Um recado pode ajudar a voltar.',
      };
    case 'starting':
      return {
        headline: `${subject} está começando`,
        detail: `${pluralize(totalSessions, 'treino concluído', 'treinos concluídos')}. A partir de ${SESSIONS_TO_COMPARE} já dá para comparar.`,
      };
    case 'improving':
      return {
        headline: `${subject} está evoluindo`,
        detail: `${joinReasons(rhythm, loads)}.`,
      };
    case 'slowing':
      return {
        headline: `${subject} treinou menos este mês`,
        detail: `Com mais ${pluralize(
          month.previousSamePeriodSessions - month.sessions,
          'treino',
          'treinos',
        )}, o ritmo volta ao de ${previousMonth}.`,
      };
    case 'steady':
      return {
        headline: `${subject} está mantendo o ritmo`,
        detail:
          month.comparison === 'ready'
            ? `O mesmo tanto de treinos que em ${previousMonth} até aqui.`
            : 'Cada treino a partir de agora entra na comparação.',
      };
  }
}

function joinReasons({ month }: TrainingRhythm, loads: Evolution['loads']): string {
  const reasons: string[] = [];
  if (month.comparison === 'ready' && month.sessions > month.previousSamePeriodSessions) {
    reasons.push(`mais treinos que em ${monthName(month.previousMonthKey)}`);
  }
  const heavierExercises = loads.filter(({ hasRecentRecord }) => hasRecentRecord);
  if (heavierExercises.length === 1) {
    reasons.push(`mais carga em ${nomeExercicio(heavierExercises[0])}`);
  } else if (heavierExercises.length > 1) {
    reasons.push(`mais carga em ${heavierExercises.length} exercícios`);
  }
  const sentence = reasons.join(' e ');
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

/** "8 treinos em dezembro" e como isso se compara ao mês anterior. */
export function describeMonth({ month }: TrainingRhythm, todayKey: string): Sentence {
  return {
    headline: `${pluralize(month.sessions, 'treino', 'treinos')} em ${monthName(month.monthKey)}`,
    detail: compareWithPreviousMonth(month, Number(todayKey.slice(8))),
  };
}

function compareWithPreviousMonth(month: TrainingRhythm['month'], dayOfMonth: number): string {
  const previousMonth = monthName(month.previousMonthKey);
  if (month.comparison === 'first-month') return 'Primeiro mês. No próximo já dá para comparar.';
  if (month.previousMonthSessions === 0) return `Em ${previousMonth} não teve treino.`;
  if (month.comparison === 'too-early') {
    return `O mês começou agora. Em ${previousMonth} foram ${month.previousMonthSessions}.`;
  }
  const difference = month.sessions - month.previousSamePeriodSessions;
  const samePeriod =
    dayOfMonth >= countDaysInMonth(month.previousMonthKey)
      ? `em ${previousMonth}`
      : `até o dia ${dayOfMonth} de ${previousMonth}`;
  if (difference === 0) return `O mesmo que ${samePeriod}`;
  return `${Math.abs(difference)} a ${difference > 0 ? 'mais' : 'menos'} que ${samePeriod}`;
}

export function describeStreak({ streakInWeeks, bestStreakInWeeks }: TrainingRhythm): Sentence {
  const weeks = (count: number) => pluralize(count, 'semana', 'semanas');
  if (streakInWeeks === 0) {
    return {
      headline: 'Sem sequência agora',
      detail: `A melhor foi de ${weeks(bestStreakInWeeks)}. Um treino começa outra.`,
    };
  }
  return {
    headline: streakInWeeks === 1 ? '1 semana de sequência' : `${streakInWeeks} semanas seguidas`,
    detail:
      streakInWeeks < bestStreakInWeeks
        ? `A melhor foi de ${weeks(bestStreakInWeeks)}`
        : 'É a melhor sequência até agora',
  };
}

/** Média das últimas semanas completas; a atual ainda não acabou e puxaria para baixo. */
export function describeFrequency({ weeks, firstDayKey }: TrainingRhythm): Sentence {
  const finishedWeeks = weeks
    .slice(0, -1)
    .slice(-RECENT_WEEKS)
    // a semana em que o aluno começou não conta: podia já estar no fim
    .filter(({ weekStartKey }) => firstDayKey !== null && weekStartKey >= firstDayKey);
  const currentWeek = weeks[weeks.length - 1];

  if (finishedWeeks.length === 0) {
    return {
      headline: `${pluralize(currentWeek.trainedDays, 'dia', 'dias')} nesta semana`,
      detail: 'A média aparece depois da primeira semana completa.',
    };
  }
  const trainedDays = finishedWeeks.reduce((total, week) => total + week.trainedDays, 0);
  const average = trainedDays / finishedWeeks.length;
  return {
    headline: `${formatNumber(average)} ${average <= 1 ? 'dia' : 'dias'} por semana`,
    detail:
      finishedWeeks.length === 1
        ? 'Na última semana completa'
        : `Em média, nas últimas ${finishedWeeks.length} semanas`,
  };
}
