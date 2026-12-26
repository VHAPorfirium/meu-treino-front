import type { ReactNode } from 'react';

/** Título de seção, com opção de preservar a caixa original em nomes escolhidos pelo usuário. */
export function SectionTitle({
  children,
  action,
  preserveCase = false,
}: {
  children: ReactNode;
  action?: ReactNode;
  preserveCase?: boolean;
}) {
  return (
    <div className="mx-0.5 mb-2 mt-1 flex items-baseline justify-between gap-2">
      <p
        className={`text-[11.5px] font-extrabold text-muted2 ${
          preserveCase ? 'tracking-normal' : 'uppercase tracking-wider'
        }`}
      >
        {children}
      </p>
      {action}
    </div>
  );
}
