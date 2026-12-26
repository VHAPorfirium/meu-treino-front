import { describePasswordProblem } from './account-fields';
import type { ErrorRule, FieldErrors } from './form-error';

export type ChangePasswordField = 'currentPassword' | 'newPassword' | 'confirmation';

export function validateChangePasswordFields(values: {
  currentPassword: string;
  newPassword: string;
  confirmation: string;
}): FieldErrors<ChangePasswordField> {
  const { currentPassword, newPassword, confirmation } = values;
  return {
    currentPassword: currentPassword ? undefined : 'Escreva a senha que você usa hoje.',
    newPassword:
      describePasswordProblem(newPassword) ??
      (newPassword === currentPassword ? 'Escolha uma senha diferente da atual.' : undefined),
    confirmation: describeConfirmationProblem(newPassword, confirmation),
  };
}

function describeConfirmationProblem(newPassword: string, confirmation: string) {
  if (!confirmation) return 'Repita a nova senha.';
  return confirmation === newPassword
    ? undefined
    : 'Está diferente da nova senha. Confira as duas.';
}

export const CHANGE_PASSWORD_ERROR_RULES: ErrorRule<ChangePasswordField>[] = [
  {
    pattern: /senha atual incorreta/i,
    field: 'currentPassword',
    message: 'Esta não é a sua senha atual. Se foi a recepção que gerou, confira o que ela passou.',
  },
  { pattern: /senha|caractere|letra|número/i, field: 'newPassword' },
];
