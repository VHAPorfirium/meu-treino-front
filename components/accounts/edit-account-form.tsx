'use client';

import { type FormEvent, useState } from 'react';
import type { UserSummary } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { formatCpfInput, normalizeUsername } from '@/lib/auth/credentials';
import {
  ACCOUNT_ERROR_RULES,
  type AccountField,
  describeCpfProblem,
  describeNameProblem,
  describeUsernameProblem,
  MAXIMUM_NAME_LENGTH,
} from '@/lib/forms/account-fields';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { FormError, TextField } from '@/components/ui/form-field';
import { AccountFormActions } from './account-form-actions';

/** Corrigir nome, apelido ou CPF de uma conta. CPF em branco mantém o atual. */
export function EditAccountForm({
  account,
  onCancel,
  onSaved,
}: {
  account: UserSummary;
  onCancel: () => void;
  onSaved: (updated: UserSummary) => void;
}) {
  const { values, update, discard } = useFormDraft(`editar-conta-${account.id}`, () => ({
    fullName: account.name,
    username: account.username,
    cpf: '',
  }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<AccountField>();
  const [isSaving, setIsSaving] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hasErrors = showFieldErrors({
      fullName: describeNameProblem(values.fullName),
      username: values.username.trim()
        ? describeUsernameProblem(values.username)
        : 'A conta precisa de um apelido.',
      cpf: values.cpf ? describeCpfProblem(values.cpf) : undefined,
    });
    if (isSaving || hasErrors) return;

    setIsSaving(true);
    try {
      const updated = await usersApi.update(account.id, {
        name: values.fullName.trim(),
        username: normalizeUsername(values.username),
        ...(values.cpf ? { cpf: values.cpf } : {}),
      });
      discard();
      onSaved(updated);
    } catch (error) {
      showRequestError(error, ACCOUNT_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={(event) => void save(event)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Nome completo"
          error={fieldErrors.fullName}
          value={values.fullName}
          onChange={(event) => {
            clearField('fullName');
            update({ fullName: event.target.value });
          }}
          maxLength={MAXIMUM_NAME_LENGTH}
        />
        <TextField
          label="Apelido"
          error={fieldErrors.username}
          prefix="@"
          value={values.username}
          onChange={(event) => {
            clearField('username');
            update({ username: event.target.value.toLowerCase().replace(/[\s@]+/g, '') });
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
        />
        <TextField
          label={account.cpfMasked ? 'Novo CPF' : 'CPF'}
          error={fieldErrors.cpf}
          hint={account.cpfMasked ? `Em branco, continua ${account.cpfMasked}.` : undefined}
          value={values.cpf}
          onChange={(event) => {
            clearField('cpf');
            update({ cpf: formatCpfInput(event.target.value) });
          }}
          inputMode="numeric"
          placeholder="000.000.000-00"
        />
      </div>
      <FormError>{generalError}</FormError>
      <AccountFormActions
        submitLabel="Salvar"
        isSaving={isSaving}
        onCancel={() => {
          discard();
          onCancel();
        }}
      />
    </form>
  );
}
