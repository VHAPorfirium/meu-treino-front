'use client';

import { type FormEvent, useState } from 'react';
import type { UserSummary } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { generateStrongPassword } from '@/lib/auth/credentials';
import {
  ACCOUNT_ERROR_RULES,
  type AccountField,
  describePasswordProblem,
} from '@/lib/forms/account-fields';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { FormError, PasswordField } from '@/components/ui/form-field';
import { AccountFormActions } from './account-form-actions';

/** Gerar uma senha temporária nova para quem perdeu a sua. */
export function ResetPasswordForm({
  account,
  onCancel,
  onReset,
}: {
  account: UserSummary;
  onCancel: () => void;
  onReset: (updated: UserSummary, temporaryPassword: string) => void;
}) {
  const { values, update, discard } = useFormDraft(`nova-senha-${account.id}`, () => ({
    password: generateStrongPassword(),
  }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<AccountField>();
  const [isSaving, setIsSaving] = useState(false);

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hasErrors = showFieldErrors({ password: describePasswordProblem(values.password) });
    if (isSaving || hasErrors) return;

    setIsSaving(true);
    try {
      const { user } = await usersApi.resetPassword(account.id, values.password);
      discard();
      onReset(user, values.password);
    } catch (error) {
      showRequestError(error, ACCOUNT_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={(event) => void reset(event)} noValidate className="space-y-4">
      <PasswordField
        label="Nova senha temporária"
        error={fieldErrors.password}
        hint="Já criamos uma. Ela aparece para copiar depois de confirmar, e a senha atual para de funcionar."
        labelAction={
          <button
            type="button"
            onClick={() => {
              clearField('password');
              update({ password: generateStrongPassword() });
            }}
            className="text-sm font-bold text-brand-ink"
          >
            Gerar outra
          </button>
        }
        value={values.password}
        onChange={(event) => {
          clearField('password');
          update({ password: event.target.value });
        }}
        autoComplete="new-password"
        maxLength={128}
      />
      <FormError>{generalError}</FormError>
      <AccountFormActions
        submitLabel="Trocar senha"
        isSaving={isSaving}
        onCancel={() => {
          discard();
          onCancel();
        }}
      />
    </form>
  );
}
