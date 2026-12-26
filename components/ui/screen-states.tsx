import type { ReactNode } from 'react';
import Link from 'next/link';
import { NavIcon, type NavIconName } from './nav-icons';

/*
 * Os três estados que toda tela tem além do conteúdo. Usar sempre estes componentes
 * mantém o mesmo visual e o mesmo texto no app inteiro.
 *
 * `isInline` = dentro de um card que já tem borda e título.
 */

const ACTION_BASE_CLASS_NAME =
  'inline-flex min-h-[44px] items-center justify-center rounded-xl px-5 text-sm font-extrabold transition active:scale-95';
const ACTION_CLASS_NAME_BY_TONE = {
  /** A única ação que importa na tela agora. */
  highlight: `${ACTION_BASE_CLASS_NAME} bg-brand text-white`,
  primary: `${ACTION_BASE_CLASS_NAME} bg-inverse text-on-inverse`,
  quiet: `${ACTION_BASE_CLASS_NAME} bg-chip text-ink`,
};

export type StateAction = { label: string } & ({ href: string } | { onClick: () => void });

/** Carregando: blocos no lugar do conteúdo, para a tela não mostrar resultado provisório. */
export function LoadingState({
  label = 'Carregando',
  rowCount = 3,
  isInline = false,
}: {
  label?: string;
  rowCount?: number;
  isInline?: boolean;
}) {
  return (
    <div role="status" aria-label={label} className="space-y-2.5">
      {Array.from({ length: rowCount }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className={`rounded-2xl bg-chip motion-safe:animate-pulse ${isInline ? 'h-10' : 'h-20'}`}
        />
      ))}
    </div>
  );
}

/** Erro: diz o que não carregou e sempre oferece uma saída. */
export function ErrorState({
  title,
  message = 'Verifique sua conexão e tente de novo.',
  onRetry,
  secondaryAction,
  isInline = false,
}: {
  title: string;
  message?: string;
  onRetry: () => void;
  /** Outra saída, para quando tentar de novo não resolve. */
  secondaryAction?: StateAction;
  isInline?: boolean;
}) {
  return (
    <div role="alert" className={containerClassName(isInline)}>
      {!isInline && <StateIcon name="alert" />}
      <p className="text-base font-extrabold text-ink">{title}</p>
      <p className="mt-1 text-sm font-medium text-muted">{message}</p>
      <StateActions
        action={{ label: 'Tentar de novo', onClick: onRetry }}
        secondaryAction={secondaryAction}
      />
    </div>
  );
}

/** Vazio: explica por que não há nada e o que fazer depois. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  secondaryAction,
  isInline = false,
}: {
  icon?: NavIconName;
  title: string;
  children?: ReactNode;
  action?: StateAction;
  secondaryAction?: StateAction;
  isInline?: boolean;
}) {
  return (
    <div className={containerClassName(isInline)}>
      {icon && !isInline && <StateIcon name={icon} />}
      <p className={`font-extrabold text-ink ${isInline ? 'text-sm' : 'text-base'}`}>{title}</p>
      {children && <p className="mt-1 text-sm font-medium text-muted">{children}</p>}
      {action && (
        <StateActions action={action} secondaryAction={secondaryAction} isQuiet={isInline} />
      )}
    </div>
  );
}

/** Aviso no topo da tela sobre uma ação que deu certo ou errado. */
export function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: 'success' | 'error';
  children: ReactNode;
  onDismiss: () => void;
}) {
  const isError = tone === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-center gap-3 rounded-2xl py-1.5 pl-4 pr-1.5 text-sm font-bold ${
        isError ? 'bg-skip-bg text-skip' : 'bg-done-bg text-done-ink'
      }`}
    >
      <NavIcon name={isError ? 'alert' : 'check'} className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1 select-text break-words py-1.5">{children}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar aviso"
        className="flex h-11 w-11 shrink-0 items-center justify-center"
      >
        <NavIcon name="close" className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Dentro de um card (`isQuiet`) a ação não disputa atenção com a ação principal da tela. */
function StateActions({
  action,
  secondaryAction,
  isQuiet = false,
}: {
  action: StateAction;
  secondaryAction?: StateAction;
  isQuiet?: boolean;
}) {
  return (
    <div className={`mt-4 flex flex-wrap gap-2 ${isQuiet ? '' : 'justify-center'}`}>
      <StateActionButton action={action} tone={isQuiet ? 'quiet' : 'primary'} />
      {secondaryAction && <StateActionButton action={secondaryAction} tone="quiet" />}
    </div>
  );
}

export function StateActionButton({
  action,
  tone,
}: {
  action: StateAction;
  tone: keyof typeof ACTION_CLASS_NAME_BY_TONE;
}) {
  const className = ACTION_CLASS_NAME_BY_TONE[tone];
  if ('href' in action) {
    return (
      <Link href={action.href} className={className}>
        {action.label}
      </Link>
    );
  }
  return (
    <button type="button" onClick={action.onClick} className={className}>
      {action.label}
    </button>
  );
}

function containerClassName(isInline: boolean): string {
  return isInline
    ? 'py-1'
    : 'flex flex-col items-center rounded-2xl border border-line bg-card px-5 py-8 text-center';
}

function StateIcon({ name }: { name: NavIconName }) {
  return (
    <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-chip text-muted">
      <NavIcon name={name} className="h-6 w-6" />
    </span>
  );
}
