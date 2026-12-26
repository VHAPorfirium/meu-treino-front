'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { type ErrorRule, type FieldErrors, locateError } from './form-error';

/** Erros de um formulário: cada um no seu campo, e o foco vai para o primeiro. */
export function useFormErrors<Field extends string>() {
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<Field>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  // muda a cada tentativa, para o foco voltar ao campo mesmo com o erro repetido
  const [failedAttempts, setFailedAttempts] = useState(0);

  useEffect(() => {
    if (failedAttempts === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failedAttempts]);

  const clearErrors = useCallback(() => {
    setFieldErrors({});
    setGeneralError(null);
  }, []);

  const clearField = useCallback((field: Field) => {
    setGeneralError(null);
    setFieldErrors((currentErrors) => ({ ...currentErrors, [field]: undefined }));
  }, []);

  /** Mostra os erros de validação; devolve `true` quando havia algum. */
  const showFieldErrors = useCallback((errors: FieldErrors<Field>): boolean => {
    setFieldErrors(errors);
    setGeneralError(null);
    const hasErrors = Object.values(errors).some(Boolean);
    if (hasErrors) setFailedAttempts((attempts) => attempts + 1);
    return hasErrors;
  }, []);

  /** Mostra um erro da API no campo que ele aponta ou, sem campo, junto do botão. */
  const showRequestError = useCallback((error: unknown, rules: ErrorRule<Field>[]) => {
    const { field, message } = locateError(error, rules);
    setGeneralError(field ? null : message);
    setFieldErrors(field ? ({ [field]: message } as FieldErrors<Field>) : {});
    setFailedAttempts((attempts) => attempts + 1);
  }, []);

  return {
    formRef,
    fieldErrors,
    generalError,
    clearErrors,
    clearField,
    showFieldErrors,
    showRequestError,
  };
}
