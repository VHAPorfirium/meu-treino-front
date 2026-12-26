import { describe, expect, it, vi } from 'vitest';
import type { TrainerTraineeLink, UserSummary, Workout } from '@/lib/types';
import {
  areFirstStepsDone,
  buildAdminFirstSteps,
  buildPersonalFirstSteps,
  buildReceptionFirstSteps,
  buildTraineeFirstSteps,
  findNextStep,
} from './first-steps';

const semAcao = () => {};

function passosDoAluno(changes: Partial<Parameters<typeof buildTraineeFirstSteps>[0]> = {}) {
  return buildTraineeFirstSteps({
    username: 'gabriel.silva',
    trainerName: null,
    inviterName: null,
    copyUsernameLabel: 'Copiar apelido',
    checkWorkoutsLabel: 'Ver se já chegou',
    onCopyUsername: semAcao,
    onSeeInvite: semAcao,
    onCheckWorkouts: semAcao,
    ...changes,
  });
}

describe('primeiros passos do aluno', () => {
  it('sem personal, começa por passar o apelido', () => {
    const nextStep = findNextStep(passosDoAluno());
    expect(nextStep?.description).toContain('@gabriel.silva');
    expect(nextStep?.action?.label).toBe('Copiar apelido');
  });

  it('com convite, leva até ele', () => {
    const nextStep = findNextStep(passosDoAluno({ inviterName: 'Rafael' }));
    expect(nextStep?.description).toContain('Rafael convidou você');
    expect(nextStep?.action?.label).toBe('Ver convite');
  });

  it('com personal, o próximo é receber o treino', () => {
    const nextStep = findNextStep(passosDoAluno({ trainerName: 'Rafael' }));
    expect(nextStep?.title).toBe('Receber o primeiro treino');
    expect(nextStep?.action).toBeDefined();
  });
});

describe('primeiros passos do personal', () => {
  const treino = (exercises: number, assigneeCount: number) =>
    ({
      id: 'treino-1',
      _count: { exercises },
      assignees: Array.from({ length: assigneeCount }, (_, index) => ({ id: String(index) })),
    }) as unknown as Workout;
  const passos = (traineeCount: number, workouts: Workout[] = [], links: unknown[] = []) =>
    buildPersonalFirstSteps({
      traineeCount,
      workouts,
      pendingLinks: links as TrainerTraineeLink[],
    });

  it('segue a ordem aluno, treino, envio', () => {
    expect(findNextStep(passos(0))?.title).toBe('Ter o primeiro aluno');
    expect(findNextStep(passos(1))?.title).toBe('Montar um treino');
    expect(findNextStep(passos(1, [treino(3, 0)]))?.action).toEqual({
      label: 'Escolher quem recebe',
      href: '/dashboard/treinos?treino=treino-1',
    });
  });

  it('treino sem exercício ainda não conta como montado', () => {
    expect(findNextStep(passos(1, [treino(0, 0)]))?.title).toBe('Montar um treino');
  });

  it('convite sem resposta explica o que falta', () => {
    const [firstStep] = passos(0, [], [{ trainee: { name: 'Vitor' } }]);
    expect(firstStep.description).toContain('Vitor');
  });

  it('com treino enviado, terminou', () => {
    expect(areFirstStepsDone(passos(1, [treino(3, 1)]))).toBe(true);
  });
});

describe('primeiros passos da recepção', () => {
  const conta = (role: string, mustChangePassword: boolean) =>
    ({ role, mustChangePassword }) as UserSummary;
  const passos = (accounts: UserSummary[]) =>
    buildReceptionFirstSteps({ accounts, onCreateTrainee: semAcao, onSeeAccounts: semAcao });

  it('conta de personal não vale como aluno', () => {
    expect(findNextStep(passos([conta('PERSONAL', false)]))?.title).toBe(
      'Cadastrar o primeiro aluno',
    );
  });

  it('só termina quando um aluno entra com a senha dele', () => {
    expect(findNextStep(passos([conta('TRAINEE', true)]))?.title).toBe('Entregar o acesso');
    expect(areFirstStepsDone(passos([conta('TRAINEE', false)]))).toBe(true);
  });
});

describe('primeiros passos do admin', () => {
  it('portaria ajuda, mas não segura o guia', () => {
    const steps = buildAdminFirstSteps({
      personalCount: 1,
      receptionCount: 0,
      traineeCount: 1,
      onCreateAccount: semAcao,
    });
    expect(areFirstStepsDone(steps)).toBe(true);
  });

  it('cada passo abre o cadastro do perfil certo', () => {
    const onCreateAccount = vi.fn();
    const steps = buildAdminFirstSteps({
      personalCount: 0,
      receptionCount: 0,
      traineeCount: 0,
      onCreateAccount,
    });
    for (const { action } of steps) if (action && 'onClick' in action) action.onClick();
    expect(onCreateAccount.mock.calls.flat()).toEqual(['PERSONAL', 'RECEPTION', 'TRAINEE']);
  });
});
