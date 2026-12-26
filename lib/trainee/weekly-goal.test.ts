import { describe, expect, it } from 'vitest';
import {
  countCompletedDaysInCurrentWeek,
  describeWeeklyGoal,
  findCurrentWeekSessionsCount,
  formatWeeklyGoal,
  formatWorkoutDisplayName,
} from './weekly-goal';

describe('weekly goal & workout display formatting', () => {
  it('formata a meta semanal em linguagem clara ("1 de 4", nunca "4/4x")', () => {
    expect(formatWeeklyGoal(0, 4)).toBe('0 de 4');
    expect(formatWeeklyGoal(1, 4)).toBe('1 de 4');
    expect(formatWeeklyGoal(4, 4)).toBe('4 de 4');
    expect(formatWeeklyGoal(5, 4)).toBe('5 de 4');

    expect(formatWeeklyGoal(4, 4)).not.toMatch(/x/i);
    expect(formatWeeklyGoal(4, 4)).not.toContain('/');
  });

  it('saneia valores negativos ou inválidos na meta semanal', () => {
    expect(formatWeeklyGoal(-2, 4)).toBe('0 de 4');
    expect(formatWeeklyGoal(2, 0)).toBe('2 de 1');
    expect(formatWeeklyGoal(Number.NaN, Number.NaN)).toBe('0 de 4');
  });

  it('descreve quando a meta semanal está em andamento ou atingida', () => {
    expect(describeWeeklyGoal(1, 4)).toEqual({
      done: 1,
      target: 4,
      reached: false,
      progressText: '1 de 4',
      statusLabel: 'Meta semanal: 1 de 4',
    });

    expect(describeWeeklyGoal(4, 4)).toEqual({
      done: 4,
      target: 4,
      reached: true,
      progressText: '4 de 4',
      statusLabel: 'Meta semanal atingida (4 de 4)',
    });
  });

  it('conta apenas os dias concluídos da semana atual (segunda a domingo)', () => {
    // Quarta-feira, 2026-12-23 -> semana vai de 2026-12-21 (seg) a 2026-12-27 (dom)
    const wednesday = new Date(2026, 11, 23, 12, 0, 0);
    const completed = new Set([
      '2026-12-20', // domingo da semana anterior (não entra)
      '2026-12-21', // segunda (entra)
      '2026-12-23', // quarta (entra)
      '2026-12-28', // segunda da semana seguinte (não entra)
    ]);

    expect(countCompletedDaysInCurrentWeek(completed, wednesday)).toBe(2);
  });

  it('encontra apenas a contagem da semana atual em frequency.byWeek', () => {
    const wednesday = new Date(2026, 11, 23, 12, 0, 0);
    expect(
      findCurrentWeekSessionsCount(
        [
          { week: '2026-12-14', count: 4 },
          { week: '2026-12-21', count: 1 },
        ],
        wednesday,
      ),
    ).toBe(1);

    expect(
      findCurrentWeekSessionsCount([{ week: '2026-12-14', count: 4 }], wednesday),
    ).toBe(0);
    expect(findCurrentWeekSessionsCount([], wednesday)).toBe(0);
  });

  it('preserva o nome do treino sem caixa forçada e sem sufixo do programa', () => {
    expect(formatWorkoutDisplayName('  Treino A — Peito e tríceps  ')).toBe(
      'Treino A — Peito e tríceps',
    );
    expect(formatWorkoutDisplayName('full body leve')).toBe('full body leve');
  });
});
