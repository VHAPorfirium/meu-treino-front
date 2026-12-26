import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TodayPlan } from '@/lib/trainee/today-plan';
import { TodayHero, TodayHeroError, TodayHeroSkeleton } from './today-hero';

const workout = { id: 'treino-a', name: 'Peito e tríceps', exerciseCount: 6 };
const nextWorkout = { name: 'Pernas', dayLabel: 'segunda' };
const SESSION_LINK = 'href="/treino/sessao/treino-a"';
const EMOJI_PATTERN = new RegExp('\\p{Extended_Pictographic}', 'u');

const PLANS: Record<TodayPlan['state'], TodayPlan> = {
  ready: {
    state: 'ready',
    workout,
    estimatedMinutes: 45,
    isSuggestion: false,
    rescheduledFromDayKey: null,
  },
  in_progress: { state: 'in_progress', workout, markedExerciseCount: 2 },
  completed: {
    state: 'completed',
    workout,
    doneExerciseCount: 5,
    canOpen: true,
    nextWorkout,
  },
  rest: { state: 'rest', nextWorkout },
  no_workouts: { state: 'no_workouts' },
};

const render = (plan: TodayPlan) =>
  renderToStaticMarkup(<TodayHero plan={plan} onReschedule={() => {}} />);

describe('TodayHero', () => {
  it('ainda não começado: nome, resumo e botão de começar', () => {
    const markup = render(PLANS.ready);
    expect(markup).toContain('Treino de hoje');
    expect(markup).toContain('Peito e tríceps');
    expect(markup).toContain('6 exercícios, cerca de 45 min');
    expect(markup).toContain('Começar treino');
    expect(markup).toContain(SESSION_LINK);
  });

  it('sem tempo estimado, mostra só o que sabe', () => {
    const markup = render({
      state: 'ready',
      workout,
      estimatedMinutes: null,
      isSuggestion: true,
      rescheduledFromDayKey: null,
    });
    expect(markup).toContain('Sugestão para hoje');
    expect(markup).toContain('6 exercícios');
    expect(markup).not.toContain('cerca de');
  });

  it('remarcado para hoje: mesmo destaque, dizendo de que dia veio', () => {
    const markup = render({
      state: 'ready',
      workout,
      estimatedMinutes: 45,
      isSuggestion: false,
      rescheduledFromDayKey: '2026-12-22',
    });
    expect(markup).toContain('Treino de hoje, remarcado de terça, 22/12');
    expect(markup).toContain('Começar treino');
  });

  it('só oferece remarcar treino com dia marcado que ainda não começou', () => {
    expect(render(PLANS.ready)).toContain('Remarcar treino');
    expect(render({ ...PLANS.ready, isSuggestion: true } as TodayPlan)).not.toContain('Remarcar');
    expect(render(PLANS.in_progress)).not.toContain('Remarcar');
    expect(render(PLANS.completed)).not.toContain('Remarcar');
  });

  it('treino sem exercícios: explica o motivo em vez de oferecer o botão', () => {
    const markup = render({
      state: 'ready',
      workout: { ...workout, exerciseCount: 0 },
      estimatedMinutes: null,
      isSuggestion: false,
      rescheduledFromDayKey: null,
    });
    expect(markup).toContain('ainda não tem exercícios');
    expect(markup).not.toContain('Começar treino');
  });

  it('em andamento: progresso e botão de continuar', () => {
    const markup = render(PLANS.in_progress);
    expect(markup).toContain('Treino em andamento');
    expect(markup).toContain('2 de 6 exercícios marcados');
    expect(markup).toContain('Continuar treino');
    expect(markup).not.toContain('Começar treino');
    expect(markup).toContain(SESSION_LINK);
  });

  it('concluído: o que foi feito e o próximo treino, sem botão de começar', () => {
    const markup = render(PLANS.completed);
    expect(markup).toContain('Treino de hoje concluído');
    expect(markup).toContain('5 de 6 exercícios feitos');
    expect(markup).toContain('Próximo treino: Pernas, segunda.');
    expect(markup).toContain('Ver o que você fez');
    expect(markup).not.toMatch(/Começar|Continuar/);
  });

  it('concluído de um treino que saiu da lista não leva a uma tela que não abre', () => {
    const markup = render({
      state: 'completed',
      workout,
      doneExerciseCount: 6,
      canOpen: false,
      nextWorkout: null,
    });
    expect(markup).not.toContain('href');
  });

  it('dia sem treino e aluno sem treino: estado honesto, sem ação em destaque', () => {
    const restMarkup = render(PLANS.rest);
    expect(restMarkup).toContain('Hoje não tem treino');
    expect(restMarkup).toContain('Próximo treino: Pernas, segunda.');
    expect(restMarkup).not.toMatch(/<a|<button/);

    const noWorkoutsMarkup = render(PLANS.no_workouts);
    expect(noWorkoutsMarkup).toContain('Você ainda não tem treino');
    expect(noWorkoutsMarkup).not.toMatch(/<a|<button/);
  });

  it('nenhum estado usa emoji', () => {
    const markups = [
      ...Object.values(PLANS).map(render),
      renderToStaticMarkup(<TodayHeroSkeleton />),
      renderToStaticMarkup(<TodayHeroError onRetry={() => undefined} />),
    ];
    for (const markup of markups) expect(markup).not.toMatch(EMOJI_PATTERN);
  });
});
