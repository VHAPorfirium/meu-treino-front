'use client';

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { copyText } from '@/lib/clipboard';
import {
  displayTemporaryPassword,
  oneTimePasswordReducer,
  type CreateOneTimePasswordInput,
  type OneTimePasswordNotice,
} from '@/lib/security/one-time-password';

/**
 * Mantém a senha temporária apenas na memória local do componente atual.
 * Limpa automaticamente ao trocar de rota, ocultar/sair da página ou desmontar.
 */
export function useOneTimePassword() {
  const [notice, dispatch] = useReducer(oneTimePasswordReducer, null);
  const pathname = usePathname();
  const lastPathnameRef = useRef(pathname);

  const show = useCallback((input: CreateOneTimePasswordInput) => {
    dispatch({ type: 'SHOW', input });
  }, []);

  const toggleReveal = useCallback(() => {
    dispatch({ type: 'TOGGLE_REVEAL' });
  }, []);

  const markCopied = useCallback(() => {
    dispatch({ type: 'MARK_COPIED' });
  }, []);

  const confirmCopied = useCallback(() => {
    dispatch({ type: 'CONFIRM_COPIED' });
  }, []);

  const dismiss = useCallback(() => {
    dispatch({ type: 'LEAVE_SCREEN' });
  }, []);

  // Limpa imediatamente ao navegar para outra rota
  useEffect(() => {
    if (lastPathnameRef.current !== pathname) {
      lastPathnameRef.current = pathname;
      dispatch({ type: 'LEAVE_SCREEN' });
    }
  }, [pathname]);

  // Limpa ao sair/fechar a aba ou desmontar o componente
  useEffect(() => {
    const handleLeave = () => dispatch({ type: 'LEAVE_SCREEN' });
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', handleLeave);
      window.addEventListener('beforeunload', handleLeave);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', handleLeave);
        window.removeEventListener('beforeunload', handleLeave);
      }
      dispatch({ type: 'LEAVE_SCREEN' });
    };
  }, []);

  return {
    notice,
    show,
    toggleReveal,
    markCopied,
    confirmCopied,
    dismiss,
  };
}

export function OneTimePasswordBanner({
  notice,
  onToggleReveal,
  onMarkCopied,
  onConfirmCopied,
}: {
  notice: OneTimePasswordNotice;
  onToggleReveal: () => void;
  onMarkCopied: () => void;
  onConfirmCopied: () => void;
}) {
  const [copyError, setCopyError] = useState(false);

  async function handleCopy() {
    setCopyError(false);
    const ok = await copyText(notice.copyPayload);
    if (ok) {
      onMarkCopied();
    } else {
      setCopyError(true);
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 rounded-2xl border border-done/40 bg-done-bg p-4 text-sm text-done-ink"
    >
      <div>
        <p className="text-base font-extrabold">{notice.headline}</p>
        <p className="mt-0.5 font-medium">
          Copie e passe para a pessoa agora: a senha só aparece aqui. No primeiro acesso ela cria a
          própria.
        </p>
      </div>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-paper px-3.5 py-3 text-ink">
        <span className="font-bold text-muted">@{notice.username}</span>
        <code className="select-all font-mono text-base font-extrabold tracking-wider">
          {displayTemporaryPassword(notice)}
        </code>
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="min-h-[44px] rounded-xl bg-inverse px-5 font-extrabold text-on-inverse transition active:scale-95"
        >
          {notice.copied ? 'Acesso copiado' : notice.copyLabel}
        </button>
        <button
          type="button"
          onClick={onToggleReveal}
          className="min-h-[44px] rounded-xl border border-line bg-card px-4 font-extrabold text-ink"
        >
          {notice.revealed ? 'Ocultar senha' : 'Mostrar senha'}
        </button>
        <button
          type="button"
          onClick={onConfirmCopied}
          className="min-h-[44px] px-3 font-extrabold underline underline-offset-4"
        >
          Já entreguei
        </button>
      </div>

      {copyError && (
        <p role="alert" className="font-semibold text-skip">
          Não deu para copiar sozinho. Toque em Mostrar senha e copie à mão.
        </p>
      )}
    </div>
  );
}
