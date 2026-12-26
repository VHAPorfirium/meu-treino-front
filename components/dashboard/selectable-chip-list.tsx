'use client';

import { EmptyState, ErrorState, LoadingState, type StateAction } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';
import type { AsyncResource } from '@/lib/hooks/use-async-data';

export interface SelectableChipOption {
  id: string;
  label: string;
  disabled?: boolean;
  hint?: string;
  exerciseCount?: number;
}

/** O "tentar de novo" de uma lista, só quando ela falhou ao carregar. */
export function retryWhenFailed(
  options: AsyncResource<SelectableChipOption[]>,
): (() => void) | undefined {
  return options.hasFailed ? () => void options.reload() : undefined;
}

/** Lista de chips liga/desliga — usada para escolher treinos e alunos. */
export function SelectableChipList({
  title,
  options,
  onRetry,
  selectedIds,
  onToggle,
  emptyMessage,
  emptyAction,
  error,
  disabled = false,
}: {
  title: string;
  /** `null` = carregando. */
  options: SelectableChipOption[] | null;
  /** Falhou ao carregar: mostra o erro com "Tentar de novo" em vez de lista vazia. */
  onRetry?: () => void;
  selectedIds: Set<string>;
  onToggle: (optionId: string) => void;
  emptyMessage: string;
  /** Onde resolver a lista vazia. */
  emptyAction?: StateAction;
  /** O que está errado na escolha e como corrigir. */
  error?: string;
  disabled?: boolean;
}) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-bold text-ink">{title}</p>
      {options === null && onRetry && (
        <ErrorState title={`Não deu para carregar: ${title.toLowerCase()}`} onRetry={onRetry} isInline />
      )}
      {options === null && !onRetry && <LoadingState rowCount={1} isInline />}
      {options?.length === 0 && (
        <EmptyState title={emptyMessage} action={emptyAction} isInline />
      )}
      <div className="flex flex-wrap gap-1.5">
        {options?.map((option) => {
          const isSelected = selectedIds.has(option.id);
          const isDisabled = disabled || Boolean(option.disabled && !isSelected);
          return (
            <button
              key={option.id}
              type="button"
              disabled={isDisabled}
              onClick={() => onToggle(option.id)}
              aria-pressed={isSelected}
              title={option.hint}
              className={`max-w-full inline-flex items-center gap-1 min-h-[40px] rounded-full px-3.5 py-2 text-left text-[13px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                isSelected ? 'bg-brand text-white shadow-brand' : 'bg-chip text-muted'
              }`}
            >
              {isSelected && <NavIcon name="check" className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />}
              {option.label}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-skip">
          <NavIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Devolve um novo Set com o id adicionado ou removido. */
export function toggleIdInSet(currentIds: Set<string>, toggledId: string): Set<string> {
  const nextIds = new Set(currentIds);
  if (nextIds.has(toggledId)) nextIds.delete(toggledId);
  else nextIds.add(toggledId);
  return nextIds;
}
