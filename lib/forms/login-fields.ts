import { isCpfLikeInput } from '@/lib/auth/credentials';
import { describeCpfProblem } from './account-fields';
import type { ErrorRule, FieldErrors } from './form-error';

export type LoginField = 'identifier' | 'password';

export function validateLoginFields({
  identifier,
  password,
}: {
  identifier: string;
  password: string;
}): FieldErrors<LoginField> {
  return {
    identifier: describeIdentifierProblem(identifier),
    password: password ? undefined : 'Escreva sua senha.',
  };
}

function describeIdentifierProblem(identifier: string): string | undefined {
  if (!identifier.trim()) return 'Escreva seu CPF ou apelido.';
  return isCpfLikeInput(identifier) ? describeCpfProblem(identifier) : undefined;
}

/**
 * A API não diz qual dos dois está errado, de propósito: revelar que o CPF existe
 * ajudaria quem tenta adivinhar contas. O aviso fica na senha e pede para conferir os dois.
 */
export const LOGIN_ERROR_RULES: ErrorRule<LoginField>[] = [
  {
    pattern: /credenciais inválidas/i,
    field: 'password',
    message: 'CPF, apelido ou senha não conferem. Toque em Mostrar e confira os dois campos.',
  },
  {
    pattern: /desativada/i,
    field: 'identifier',
    message: 'Esta conta está desativada. Fale com a recepção para reativar.',
  },
];
