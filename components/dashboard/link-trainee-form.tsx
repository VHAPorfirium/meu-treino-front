'use client';

import { type FormEvent, useState } from 'react';
import type { TrainerTraineeLink } from '@/lib/types';
import { linksApi } from '@/lib/api/endpoints';
import { normalizeUsername } from '@/lib/auth/credentials';
import type { ErrorRule } from '@/lib/forms/form-error';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { FormError, TextField } from '@/components/ui/form-field';

const INVITE_ERROR_RULES: ErrorRule<'username'>[] = [
  {
    pattern: /não encontrado/i,
    field: 'username',
    message: 'Ninguém usa este apelido. Peça ao aluno para copiar o dele na tela Hoje do app.',
  },
  {
    pattern: /já está vinculado/i,
    field: 'username',
    message: 'Este aluno já tem personal. Ele precisa encerrar o vínculo atual pelo app.',
  },
  {
    pattern: /já enviou/i,
    field: 'username',
    message: 'Você já convidou este aluno. Agora é só esperar ele aceitar no app.',
  },
  { pattern: /apelido/i, field: 'username' },
];

/** Convidar pelo @apelido quem já tem conta no app. */
export function LinkTraineeForm({
  onCancel,
  onRequested,
}: {
  onCancel: () => void;
  onRequested: (link: TrainerTraineeLink) => Promise<void>;
}) {
  const { values, update, discard } = useFormDraft('convite-de-aluno', () => ({ username: '' }));
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<'username'>();
  const [isSending, setIsSending] = useState(false);

  async function sendInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const username = normalizeUsername(values.username);
    const hasErrors = showFieldErrors({
      username: username.length < 3 ? 'Escreva o apelido do aluno, como gabriel.silva.' : undefined,
    });
    if (isSending || hasErrors) return;

    setIsSending(true);
    try {
      const createdLink = await linksApi.request(username);
      discard();
      await onRequested(createdLink);
    } catch (error) {
      showRequestError(error, INVITE_ERROR_RULES);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void sendInvite(event)}
      noValidate
      className="space-y-4 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <h2 className="text-lg font-extrabold text-ink">Convidar quem já usa o app</h2>
        <p className="mt-0.5 text-sm font-medium text-muted">
          O aluno recebe o convite no app. Quando aceitar, os treinos e o desafio dele vêm junto.
        </p>
      </div>
      <TextField
        label="Apelido do aluno"
        error={fieldErrors.username}
        hint="O aluno encontra o dele na tela Hoje."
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
        placeholder="nome.sobrenome"
      />
      <FormError>{generalError}</FormError>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <button
          type="button"
          onClick={() => {
            discard();
            onCancel();
          }}
          className="min-h-[48px] rounded-xl bg-chip px-5 text-sm font-extrabold text-ink"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isSending}
          className="min-h-[48px] flex-1 rounded-xl bg-brand px-6 text-sm font-extrabold text-white shadow-brand disabled:opacity-60 sm:flex-none"
        >
          {isSending ? 'Enviando…' : 'Enviar convite'}
        </button>
      </div>
    </form>
  );
}
