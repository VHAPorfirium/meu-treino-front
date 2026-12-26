import type { TrainerTraineeLink, UserSummary, Workout } from '@/lib/types';
import type { StateAction } from '@/components/ui/screen-states';
import {
  inviteTraineeHref,
  newTraineeHref,
  newWorkoutHref,
  workoutHref,
} from '@/lib/navigation/dashboard-links';

export interface FirstStep {
  title: string;
  description: string;
  isDone: boolean;
  /** Ajuda, mas não segura o guia na tela. */
  isOptional?: boolean;
  /** Sem ação = depende de um passo anterior ou de outra pessoa. */
  action?: StateAction;
  secondaryAction?: StateAction;
}

/** O passo a fazer agora: o primeiro obrigatório que falta. */
export function findNextStep(steps: FirstStep[]): FirstStep | undefined {
  return steps.find(({ isDone, isOptional }) => !isDone && !isOptional);
}

export function areFirstStepsDone(steps: FirstStep[]): boolean {
  return findNextStep(steps) === undefined;
}

/** Aluno sem nenhum treino: do vínculo com o personal até a primeira execução. */
export function buildTraineeFirstSteps({
  username,
  trainerName,
  inviterName,
  copyUsernameLabel,
  checkWorkoutsLabel,
  onCopyUsername,
  onSeeInvite,
  onCheckWorkouts,
}: {
  username: string;
  trainerName: string | null;
  inviterName: string | null;
  copyUsernameLabel: string;
  checkWorkoutsLabel: string;
  onCopyUsername: () => void;
  onSeeInvite: () => void;
  onCheckWorkouts: () => void;
}): FirstStep[] {
  return [
    {
      title: 'Ter um personal',
      isDone: trainerName !== null,
      ...describeTrainerStep(),
    },
    {
      title: 'Receber o primeiro treino',
      description: trainerName
        ? `Assim que ${trainerName} enviar, ele aparece aqui.`
        : 'Seu personal monta e envia. Ele aparece aqui.',
      isDone: false,
      action: trainerName ? { label: checkWorkoutsLabel, onClick: onCheckWorkouts } : undefined,
    },
    {
      title: 'Fazer o primeiro treino',
      description: 'O botão de começar aparece aqui quando o treino chegar.',
      isDone: false,
    },
  ];

  function describeTrainerStep(): Pick<FirstStep, 'description' | 'action'> {
    if (inviterName) {
      return {
        description: `${inviterName} convidou você. Falta aceitar.`,
        action: { label: 'Ver convite', onClick: onSeeInvite },
      };
    }
    return {
      description: `Passe seu apelido @${username} para o personal da academia. O convite dele chega aqui.`,
      action: { label: copyUsernameLabel, onClick: onCopyUsername },
    };
  }
}

/** Personal que ainda não enviou nenhum treino. */
export function buildPersonalFirstSteps({
  traineeCount,
  pendingLinks,
  workouts,
}: {
  traineeCount: number;
  pendingLinks: TrainerTraineeLink[];
  workouts: Workout[];
}): FirstStep[] {
  const readyWorkout = workouts.find(({ _count }) => (_count?.exercises ?? 0) > 0);
  const invitedName = pendingLinks[0]?.trainee?.name;

  return [
    {
      title: 'Ter o primeiro aluno',
      description: invitedName
        ? `Convite enviado para ${invitedName}. Falta aceitar no app.`
        : 'Cadastre alguém novo ou convide quem já usa o app.',
      isDone: traineeCount > 0,
      action: { label: 'Cadastrar aluno', href: newTraineeHref },
      secondaryAction: { label: 'Convidar pelo apelido', href: inviteTraineeHref },
    },
    {
      title: 'Montar um treino',
      description: 'Dê um nome e escolha os exercícios.',
      isDone: readyWorkout !== undefined,
      action: { label: 'Montar treino', href: newWorkoutHref() },
    },
    {
      title: 'Enviar para o aluno',
      description: 'Confira a prévia e envie. O treino aparece no app do aluno na hora.',
      isDone: workouts.some(({ assignees }) => (assignees?.length ?? 0) > 0),
      action:
        readyWorkout && traineeCount > 0
          ? { label: 'Escolher quem recebe', href: workoutHref(readyWorkout.id) }
          : undefined,
    },
  ];
}

/** Recepção que ainda não tem aluno usando o app. */
export function buildReceptionFirstSteps({
  accounts,
  onCreateTrainee,
  onSeeAccounts,
}: {
  accounts: UserSummary[];
  onCreateTrainee: () => void;
  onSeeAccounts: () => void;
}): FirstStep[] {
  const trainees = accounts.filter(({ role }) => role === 'TRAINEE');

  return [
    {
      title: 'Cadastrar o primeiro aluno',
      description: 'Só precisa de nome e CPF. O apelido e a senha saem prontos.',
      isDone: trainees.length > 0,
      action: { label: 'Cadastrar aluno', onClick: onCreateTrainee },
    },
    {
      title: 'Entregar o acesso',
      description:
        'Passe o apelido e a senha temporária ao aluno. Perdeu a senha? Gere outra no botão Senha.',
      isDone: trainees.some(({ mustChangePassword }) => !mustChangePassword),
      action: trainees.length > 0 ? { label: 'Ver contas', onClick: onSeeAccounts } : undefined,
    },
  ];
}

/** Admin de uma academia que ainda não tem equipe nem alunos. */
export function buildAdminFirstSteps({
  personalCount,
  receptionCount,
  traineeCount,
  onCreateAccount,
}: {
  personalCount: number;
  receptionCount: number;
  traineeCount: number;
  onCreateAccount: (role: 'PERSONAL' | 'RECEPTION' | 'TRAINEE') => void;
}): FirstStep[] {
  return [
    {
      title: 'Cadastrar um personal',
      description: 'É ele quem monta e envia os treinos.',
      isDone: personalCount > 0,
      action: { label: 'Cadastrar personal', onClick: () => onCreateAccount('PERSONAL') },
    },
    {
      title: 'Cadastrar a recepção (opcional)',
      description: 'Para cadastrarem alunos e gerarem senhas sem depender de você.',
      isDone: receptionCount > 0,
      isOptional: true,
      action: { label: 'Cadastrar recepção', onClick: () => onCreateAccount('RECEPTION') },
    },
    {
      title: 'Cadastrar o primeiro aluno',
      description: 'Depois, o personal convida o aluno pelo apelido.',
      isDone: traineeCount > 0,
      action: { label: 'Cadastrar aluno', onClick: () => onCreateAccount('TRAINEE') },
    },
  ];
}
