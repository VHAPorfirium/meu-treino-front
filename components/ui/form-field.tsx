'use client';

import {
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  forwardRef,
  useId,
  useState,
} from 'react';
import { NavIcon } from './nav-icons';

const CONTROL_CLASS_NAME =
  'min-h-[48px] w-full rounded-xl border bg-paper px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:outline-none disabled:opacity-60';

interface FieldFrameProps {
  label: string;
  /** O que está errado e como corrigir; aparece embaixo do campo. */
  error?: string;
  hint?: ReactNode;
  /** Ação pequena ao lado do rótulo ("Gerar outra"). */
  labelAction?: ReactNode;
}

interface ControlProps {
  id: string;
  className: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

/** Moldura de todo campo: rótulo, controle, dica e o erro no próprio campo. */
export function FormField({
  label,
  error,
  hint,
  labelAction,
  children,
}: FieldFrameProps & { children: (controlProps: ControlProps) => ReactNode }) {
  const fieldId = useId();
  const errorId = `${fieldId}-erro`;
  const hintId = `${fieldId}-dica`;
  // o erro já diz como corrigir: a dica junto só repetiria
  const visibleHint = error ? undefined : hint;
  const describedBy = [error && errorId, visibleHint && hintId].filter(Boolean).join(' ');

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex min-h-[24px] items-center justify-between gap-3">
        <label htmlFor={fieldId} className="text-sm font-bold text-ink">
          {label}
        </label>
        {labelAction}
      </div>
      {children({
        id: fieldId,
        className: `${CONTROL_CLASS_NAME} ${error ? 'border-skip' : 'border-line focus:border-brand'}`,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-skip"
        >
          <NavIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}
      {visibleHint && (
        <p id={hintId} className="mt-1.5 text-[13px] font-medium text-muted">
          {visibleHint}
        </p>
      )}
    </div>
  );
}

type TextFieldProps = FieldFrameProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> & {
    /** Texto fixo dentro do campo, antes do valor ("@"). */
    prefix?: string;
  };

export const TextField = forwardRef(function TextField(
  { label, error, hint, labelAction, prefix, ...inputProps }: TextFieldProps,
  ref: Ref<HTMLInputElement>,
) {
  return (
    <FormField label={label} error={error} hint={hint} labelAction={labelAction}>
      {({ className, ...controlProps }) => (
        <div className="relative">
          {prefix && (
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-muted">
              {prefix}
            </span>
          )}
          <input
            {...inputProps}
            {...controlProps}
            ref={ref}
            className={`${className} ${prefix ? '!pl-8' : ''}`}
          />
        </div>
      )}
    </FormField>
  );
});

/** Senha com "Mostrar" no próprio campo, para conferir antes de tentar de novo. */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'prefix'>) {
  const { label, error, hint, labelAction, ...inputProps } = props;
  const [isVisible, setIsVisible] = useState(false);

  return (
    <FormField label={label} error={error} hint={hint} labelAction={labelAction}>
      {({ className, ...controlProps }) => (
        <div className="relative">
          <input
            {...inputProps}
            {...controlProps}
            type={isVisible ? 'text' : 'password'}
            className={`${className} !pr-24`}
          />
          <button
            type="button"
            onClick={() => setIsVisible((wasVisible) => !wasVisible)}
            aria-label={isVisible ? 'Ocultar senha' : 'Mostrar senha'}
            className="absolute inset-y-0 right-0 px-3.5 text-sm font-bold text-muted"
          >
            {isVisible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      )}
    </FormField>
  );
}

/** Erro que não é de um campo (sem rede, muitas tentativas), junto do botão de enviar. */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-skip-bg px-3.5 py-3 text-sm font-semibold text-skip"
    >
      <NavIcon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
      {children}
    </p>
  );
}

/** O que falta para a senha ser aceita, atualizado enquanto a pessoa digita. */
export function PasswordRequirements({
  requirements,
}: {
  requirements: { label: string; isMet: boolean }[];
}) {
  return (
    <ul className="grid gap-1.5 text-[13px] font-semibold sm:grid-cols-2">
      {requirements.map(({ label, isMet }) => (
        <li
          key={label}
          className={`flex items-center gap-1.5 ${isMet ? 'text-done' : 'text-muted'}`}
        >
          <NavIcon
            name={isMet ? 'check' : 'circle'}
            className="h-3.5 w-3.5 shrink-0"
            strokeWidth={isMet ? 3 : 2}
          />
          {label}
        </li>
      ))}
    </ul>
  );
}
