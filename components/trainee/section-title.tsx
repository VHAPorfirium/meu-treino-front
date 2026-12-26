import type { ReactNode } from 'react';

/** Título de seção: o mesmo tamanho e peso em todas as telas do aluno. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mx-0.5 mb-2 mt-1 flex items-baseline justify-between gap-3">
      <h2 className="min-w-0 text-base font-extrabold text-ink">{children}</h2>
      {action}
    </div>
  );
}
