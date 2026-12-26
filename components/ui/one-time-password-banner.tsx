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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <p className="font-extrabold text-done-ink">{notice.headline}</p>
          <p className="text-xs font-semibold text-done-ink">
            Senha temporária exibida uma única vez (troca obrigatória no primeiro acesso). Some ao confirmar que copiou ou ao sair desta tela.
          </p>
        </div>
        <button
          type="button"
          onClick={onConfirmCopied}
          className="shrink-0 rounded-xl bg-inverse px-3 py-1.5 text-xs font-extrabold text-on-inverse transition active:scale-95"
        >
          {notice.copied ? '✓ Já copiei, ocultar' : 'Já copiei, ocultar'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-ink">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-muted">@{notice.username}</span>
          <span className="text-xs text-muted">·</span>
          <code className="select-all font-mono text-sm font-extrabold tracking-wider text-ink">
            {displayTemporaryPassword(notice)}
          </code>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleReveal}
            className="rounded-lg border border-line bg-card px-2.5 py-1 text-xs font-extrabold text-ink hover:border-brand"
          >
            {notice.revealed ? 'Ocultar' : 'Mostrar uma vez'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="rounded-lg bg-brand px-3 py-1 text-xs font-extrabold text-white shadow-brand transition active:scale-95"
          >
            {notice.copied ? '✓ Acesso copiado' : notice.copyLabel}
          </button>
        </div>
      </div>

      {copyError && (
        <p className="text-xs font-semibold text-brand-ink">
          Não foi possível copiar automaticamente. Clique em &ldquo;Mostrar uma vez&rdquo; para copiar manualmente e depois clique em &ldquo;Já copiei, ocultar&rdquo;.
        </p>
      )}
    </div>
  );
}
