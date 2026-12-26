'use client';

import { useEffect, useRef } from 'react';
import { ModalStack } from './modal-stack';

let modalStack: ModalStack | null = null;

function getModalStack(): ModalStack {
  if (!modalStack) {
    const createdStack = new ModalStack(window);
    window.addEventListener('popstate', () => createdStack.handleBrowserBack());
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') createdStack.dismissTop();
    });
    modalStack = createdStack;
  }
  return modalStack;
}

/** Fecha a janela com Esc ou com o voltar do aparelho. Usar em toda janela sobreposta. */
export function useModalDismiss(onDismiss: () => void): void {
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const stack = getModalStack();
    let modal: ReturnType<ModalStack['open']> | null = null;
    // Adiado: no modo estrito o React monta, desmonta e monta de novo, e abrir na
    // primeira montagem deixaria uma entrada sobrando no histórico.
    const openTimer = setTimeout(() => {
      modal = stack.open(() => onDismissRef.current());
    });
    return () => {
      clearTimeout(openTimer);
      if (modal) stack.close(modal);
    };
  }, []);
}
