import { ApiError } from '@/lib/api/client';

export type FieldErrors<Field extends string> = Partial<Record<Field, string>>;

/** Erro já com lugar para aparecer; `field: null` = não é culpa de um campo. */
export interface LocatedError<Field extends string> {
  field: Field | null;
  message: string;
}

/** Liga uma mensagem da API ao campo e, se preciso, a troca por uma mais clara. */
export interface ErrorRule<Field extends string> {
  pattern: RegExp;
  field: Field;
  message?: string;
}

const CONNECTION_MESSAGE =
  'Sem conexão com o servidor. O que você digitou continua aqui, tente de novo.';
const SERVER_MESSAGE =
  'O servidor não conseguiu responder agora. O que você digitou continua aqui, tente de novo.';

/** Diz em qual campo mostrar um erro que veio da API. A primeira regra que casar vence. */
export function locateError<Field extends string>(
  error: unknown,
  rules: ErrorRule<Field>[],
): LocatedError<Field> {
  if (!(error instanceof ApiError)) return { field: null, message: CONNECTION_MESSAGE };
  if (error.status >= 500) return { field: null, message: SERVER_MESSAGE };

  const matchingRule = rules.find(({ pattern }) => pattern.test(error.message));
  return {
    field: matchingRule?.field ?? null,
    message: matchingRule?.message ?? error.message,
  };
}
