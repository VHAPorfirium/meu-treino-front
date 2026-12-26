export interface OneTimePasswordNotice {
  headline: string;
  username: string;
  temporaryPassword: string;
  copyPayload: string;
  copyLabel: string;
  revealed: boolean;
  copied: boolean;
}

export interface CreateOneTimePasswordInput {
  headline: string;
  username: string;
  temporaryPassword: string;
  copyLabel?: string;
}

export type OneTimePasswordAction =
  | { type: 'SHOW'; input: CreateOneTimePasswordInput }
  | { type: 'TOGGLE_REVEAL' }
  | { type: 'MARK_COPIED' }
  | { type: 'CONFIRM_COPIED' }
  | { type: 'LEAVE_SCREEN' }
  | { type: 'DISMISS' };

export const MASKED_PASSWORD_PLACEHOLDER = '••••••••••';

/**
 * Monta o texto de cópia com apelido e senha temporária sem jamais expor
 * a senha dentro da mensagem de resumo (`headline`).
 */
export function buildAccessCopyPayload(
  username: string,
  temporaryPassword: string,
): string {
  const cleanUser = username.replace(/^@+/, '').trim();
  return `Acesso Ritmo\nApelido: @${cleanUser}\nSenha temporária: ${temporaryPassword}`;
}

/**
 * Garante que a mensagem de título nunca contenha acidentalmente a senha
 * temporária em texto puro.
 */
export function sanitizeHeadlineWithoutPassword(
  headline: string,
  temporaryPassword: string,
): string {
  if (!temporaryPassword) return headline.trim();
  return headline.split(temporaryPassword).join(MASKED_PASSWORD_PLACEHOLDER).trim();
}

export function createOneTimePasswordNotice(
  input: CreateOneTimePasswordInput,
): OneTimePasswordNotice {
  const cleanUser = input.username.replace(/^@+/, '').trim();
  return {
    headline: sanitizeHeadlineWithoutPassword(
      input.headline,
      input.temporaryPassword,
    ),
    username: cleanUser,
    temporaryPassword: input.temporaryPassword,
    copyPayload: buildAccessCopyPayload(cleanUser, input.temporaryPassword),
    copyLabel: input.copyLabel ?? 'Copiar acesso',
    revealed: false,
    copied: false,
  };
}

/**
 * Máquina de estados em memória pura para senha temporária de exibição única:
 *  - Nasce mascarada (`revealed: false`, `copied: false`).
 *  - Desaparece imediatamente ao confirmar que copiou (`CONFIRM_COPIED`)
 *    ou ao sair da tela/navegar (`LEAVE_SCREEN` / `DISMISS`).
 *  - Nunca persiste em `localStorage`, `sessionStorage`, URL ou cache de módulo.
 */
export function oneTimePasswordReducer(
  state: OneTimePasswordNotice | null,
  action: OneTimePasswordAction,
): OneTimePasswordNotice | null {
  switch (action.type) {
    case 'SHOW':
      return createOneTimePasswordNotice(action.input);
    case 'TOGGLE_REVEAL':
      if (!state) return null;
      return { ...state, revealed: !state.revealed };
    case 'MARK_COPIED':
      if (!state) return null;
      return { ...state, copied: true };
    case 'CONFIRM_COPIED':
    case 'LEAVE_SCREEN':
    case 'DISMISS':
      return null;
  }
}

/** Retorna a senha mascarada por padrão e o valor real apenas quando revelada explicitamente. */
export function displayTemporaryPassword(notice: OneTimePasswordNotice): string {
  return notice.revealed ? notice.temporaryPassword : MASKED_PASSWORD_PLACEHOLDER;
}
