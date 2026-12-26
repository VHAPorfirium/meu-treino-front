'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { NavIcon } from './nav-icons';

/** Janela que sobe de baixo no celular e fica no centro no computador. */
export function SheetDialog({
  title,
  description,
  footer,
  children,
  onClose,
}: {
  title: string;
  description?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  onClose: () => void;
}) {
  useModalDismiss(onClose);

  // fora da árvore da tela: margens e áreas fixas em volta deslocariam a janela
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 md:items-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl bg-paper md:rounded-3xl">
        <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h2 className="font-display text-[22px] font-extrabold leading-tight text-ink">
              {title}
            </h2>
            {description && (
              <p className="mt-1 text-sm font-medium leading-snug text-muted">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-chip text-ink"
          >
            <NavIcon name="close" />
          </button>
        </div>
        {children && <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>}
        {footer && (
          <div className="border-t border-line p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
