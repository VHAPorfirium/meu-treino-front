import {
  isValidCpf,
  isValidUsername,
  normalizeCpf,
  validateStrongPassword,
} from '@/lib/auth/credentials';
import type { ErrorRule, FieldErrors } from './form-error';

/** Campos de quem está sendo cadastrado, iguais para personal, recepção e admin. */
export type AccountField = 'fullName' | 'cpf' | 'username' | 'password';

const MINIMUM_NAME_LENGTH = 2;
export const MAXIMUM_NAME_LENGTH = 60;
const CPF_DIGIT_COUNT = 11;

export function describeNameProblem(fullName: string): string | undefined {
  const nameLength = fullName.trim().length;
  if (nameLength === 0) return 'Escreva o nome completo.';
  if (nameLength < MINIMUM_NAME_LENGTH) return 'O nome precisa de pelo menos 2 letras.';
  if (nameLength > MAXIMUM_NAME_LENGTH)
    return 'O nome pode ter até 60 letras. Abrevie um sobrenome.';
  return undefined;
}

export function describeCpfProblem(cpf: string): string | undefined {
  const digitCount = normalizeCpf(cpf).length;
  if (digitCount === 0) return 'Escreva o CPF.';
  if (digitCount < CPF_DIGIT_COUNT) {
    const missingCount = CPF_DIGIT_COUNT - digitCount;
    return `O CPF tem 11 números. ${missingCount === 1 ? 'Falta 1' : `Faltam ${missingCount}`}.`;
  }
  return isValidCpf(cpf) ? undefined : 'Este CPF não é válido. Confira os números.';
}

/** O apelido é opcional: em branco, o sistema cria um. */
export function describeUsernameProblem(username: string): string | undefined {
  if (!username.trim() || isValidUsername(username)) return undefined;
  return 'Use de 3 a 40 letras ou números. Pode ter ponto, hífen ou _ no meio.';
}

export function describePasswordProblem(password: string): string | undefined {
  if (!password) return 'Escreva uma senha.';
  const { valid, reason } = validateStrongPassword(password);
  return valid ? undefined : `${reason}.`;
}

export function validateAccountFields(values: {
  fullName: string;
  cpf: string;
  username: string;
  password: string;
}): FieldErrors<AccountField> {
  return {
    fullName: describeNameProblem(values.fullName),
    cpf: describeCpfProblem(values.cpf),
    username: describeUsernameProblem(values.username),
    password: describePasswordProblem(values.password),
  };
}

/** Onde mostrar o que só a API sabe (CPF ou apelido repetido, por exemplo). */
export const ACCOUNT_ERROR_RULES: ErrorRule<AccountField>[] = [
  {
    pattern: /já existe uma conta.*cpf/i,
    field: 'cpf',
    message: 'Já existe uma conta com este CPF. Procure a pessoa na lista antes de criar outra.',
  },
  { pattern: /cpf/i, field: 'cpf' },
  {
    pattern: /apelido já está em uso/i,
    field: 'username',
    message: 'Este apelido já é de outra pessoa. Tente outro, como nome.sobrenome2.',
  },
  { pattern: /apelido/i, field: 'username' },
  { pattern: /nome/i, field: 'fullName' },
  { pattern: /senha|caractere|letra|número/i, field: 'password' },
];
