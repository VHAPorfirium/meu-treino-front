import { describe, expect, it } from 'vitest';
import {
  MASKED_PASSWORD_PLACEHOLDER,
  createOneTimePasswordNotice,
  displayTemporaryPassword,
  oneTimePasswordReducer,
} from './one-time-password';

describe('one-time temporary password lifecycle', () => {
  it('inicia mascarada, nunca vaza senha no título e não persiste em storage do navegador', () => {
    const tempPass = 'Temp@2026!';
    const notice = createOneTimePasswordNotice({
      headline: `Conta criada para Maria (${tempPass})`,
      username: '@maria.silva',
      temporaryPassword: tempPass,
    });

    expect(notice.headline).not.toContain(tempPass);
    expect(notice.username).toBe('maria.silva');
    expect(notice.revealed).toBe(false);
    expect(notice.copied).toBe(false);
    expect(displayTemporaryPassword(notice)).toBe(MASKED_PASSWORD_PLACEHOLDER);
    expect(notice.copyPayload).toContain('@maria.silva');
    expect(notice.copyPayload).toContain(tempPass);

    // Revelar explicitamente mostra uma vez e ocultar mascara novamente
    const revealed = oneTimePasswordReducer(notice, { type: 'TOGGLE_REVEAL' });
    expect(revealed).not.toBeNull();
    expect(displayTemporaryPassword(revealed!)).toBe(tempPass);

    const hiddenAgain = oneTimePasswordReducer(revealed, { type: 'TOGGLE_REVEAL' });
    expect(displayTemporaryPassword(hiddenAgain!)).toBe(MASKED_PASSWORD_PLACEHOLDER);
  });

  it('remove imediatamente a senha ao confirmar que copiou ou ao sair da tela', () => {
    let state = oneTimePasswordReducer(null, {
      type: 'SHOW',
      input: {
        headline: 'Senha de Carlos redefinida',
        username: 'carlos.personal',
        temporaryPassword: 'Nova@2026!',
        copyLabel: 'Copiar senha',
      },
    });
    expect(state).not.toBeNull();

    state = oneTimePasswordReducer(state, { type: 'MARK_COPIED' });
    expect(state?.copied).toBe(true);

    // Confirmar que copiou elimina completamente a senha do estado
    const afterConfirm = oneTimePasswordReducer(state, { type: 'CONFIRM_COPIED' });
    expect(afterConfirm).toBeNull();

    // Sair da tela / navegar também elimina a senha sem persistência
    const shownAgain = oneTimePasswordReducer(null, {
      type: 'SHOW',
      input: {
        headline: 'Conta criada: Ana',
        username: 'ana.aluna',
        temporaryPassword: 'Ana@2026!',
      },
    });
    expect(shownAgain).not.toBeNull();
    const afterLeave = oneTimePasswordReducer(shownAgain, { type: 'LEAVE_SCREEN' });
    expect(afterLeave).toBeNull();
  });

  it('nunca grava a senha temporária em localStorage ou sessionStorage', () => {
    const writes: string[] = [];
    const fakeStorage = {
      setItem: (k: string, v: string) => writes.push(`${k}=${v}`),
      getItem: () => null,
      removeItem: () => {},
      clear: () => {},
      key: () => null,
      length: 0,
    };
    const prevLocal = globalThis.localStorage;
    const prevSession = globalThis.sessionStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      value: fakeStorage,
      configurable: true,
    });
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: fakeStorage,
      configurable: true,
    });

    try {
      const shown = oneTimePasswordReducer(null, {
        type: 'SHOW',
        input: {
          headline: 'Conta criada: Lucas',
          username: 'lucas.alves',
          temporaryPassword: 'Secret@999!',
        },
      });
      const copied = oneTimePasswordReducer(shown, { type: 'MARK_COPIED' });
      const dismissed = oneTimePasswordReducer(copied, { type: 'CONFIRM_COPIED' });

      expect(dismissed).toBeNull();
      expect(writes).toEqual([]);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        value: prevLocal,
        configurable: true,
      });
      Object.defineProperty(globalThis, 'sessionStorage', {
        value: prevSession,
        configurable: true,
      });
    }
  });
});
