'use client';

import { type FormEvent, useState } from 'react';
import type { Role, UserSummary } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { roleLabel } from '@/lib/auth/storage';
import {
  formatCpfInput,
  generateStrongPassword,
  normalizeUsername,
  suggestUsernameFromName,
} from '@/lib/auth/credentials';
import {
  ACCOUNT_ERROR_RULES,
  type AccountField,
  MAXIMUM_NAME_LENGTH,
  validateAccountFields,
} from '@/lib/forms/account-fields';
import { useFormDraft } from '@/lib/forms/use-form-draft';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { FormError, PasswordField, TextField } from '@/components/ui/form-field';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';

const ROLE_ICONS: Record<Role, NavIconName> = {
  TRAINEE: 'today',
  PERSONAL: 'workouts',
  RECEPTION: 'reception',
  ADMIN: 'shield',
};

const ROLE_HINTS: Record<Role, string> = {
  TRAINEE: 'Depois do cadastro, o personal convida o aluno pelo @apelido.',
  PERSONAL: 'Monta treinos e acompanha os próprios alunos. Pode usar o mesmo CPF de um aluno.',
  RECEPTION: 'Cadastra alunos e gera senhas novas. Precisa de um CPF só dela.',
  ADMIN: 'Vê e altera tudo. Precisa de um CPF só dele.',
};

interface AccountDraft {
  role: Role;
  fullName: string;
  cpf: string;
  username: string;
  password: string;
  /** true = a pessoa escolheu o apelido; a sugestão automática para de mexer nele. */
  isUsernameChosen: boolean;
}

/** Cadastro de uma pessoa, o mesmo para personal, recepção e admin. */
export function CreateAccountForm({
  title,
  description,
  availableRoles,
  initialRole = availableRoles[0],
  onCancel,
  onCreated,
}: {
  title: string;
  description?: string;
  /** Com um perfil só, a escolha nem aparece. */
  availableRoles: Role[];
  initialRole?: Role;
  onCancel: () => void;
  onCreated: (created: UserSummary, temporaryPassword: string) => Promise<void>;
}) {
  const { values, update, discard } = useFormDraft<AccountDraft>(
    `cadastro-de-conta-${initialRole}`,
    () => ({
      role: initialRole,
      fullName: '',
      cpf: '',
      username: '',
      password: generateStrongPassword(),
      isUsernameChosen: false,
    }),
  );
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<AccountField>();
  const [isSaving, setIsSaving] = useState(false);
  const { fullName, cpf, username, password, isUsernameChosen } = values;
  const role = availableRoles.includes(values.role) ? values.role : initialRole;

  /** A API conhece os apelidos já usados e sugere um livre. */
  async function suggestFreeUsername() {
    if (isUsernameChosen || fullName.trim().length < 2) return;
    try {
      const suggestion = await usersApi.suggestUsername(fullName.trim());
      update({ username: suggestion.username });
    } catch {
      // fica a sugestão feita aqui mesmo
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || showFieldErrors(validateAccountFields(values))) return;

    setIsSaving(true);
    try {
      const chosenUsername = normalizeUsername(username);
      const created = await usersApi.createUser({
        name: fullName.trim(),
        cpf,
        password,
        role,
        ...(chosenUsername ? { username: chosenUsername } : {}),
      });
      discard();
      await onCreated(created, password);
    } catch (error) {
      showRequestError(error, ACCOUNT_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => void save(event)}
      noValidate
      className="space-y-5 rounded-2xl border border-line bg-card p-4 sm:p-5"
    >
      <div>
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm font-medium text-muted">{description}</p>}
      </div>

      {availableRoles.length > 1 && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-bold text-ink">Perfil</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {availableRoles.map((availableRole) => (
              <button
                key={availableRole}
                type="button"
                aria-pressed={role === availableRole}
                onClick={() => update({ role: availableRole })}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-extrabold ${
                  role === availableRole
                    ? 'border-2 border-brand bg-paper text-ink'
                    : 'border-line bg-paper text-muted'
                }`}
              >
                <NavIcon name={ROLE_ICONS[availableRole]} />
                {roleLabel(availableRole)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[13px] font-medium text-muted">{ROLE_HINTS[role]}</p>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Nome completo"
          error={fieldErrors.fullName}
          value={fullName}
          onChange={(event) => {
            clearField('fullName');
            update({
              fullName: event.target.value,
              ...(isUsernameChosen
                ? {}
                : { username: suggestUsernameFromName(event.target.value) }),
            });
          }}
          onBlur={() => void suggestFreeUsername()}
          autoComplete="off"
          maxLength={MAXIMUM_NAME_LENGTH}
          placeholder="Gabriel da Silva"
        />
        <TextField
          label="CPF"
          error={fieldErrors.cpf}
          value={cpf}
          onChange={(event) => {
            clearField('cpf');
            update({ cpf: formatCpfInput(event.target.value) });
          }}
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
        />
        <TextField
          label="Apelido"
          error={fieldErrors.username}
          hint="Serve para entrar no app e para receber convite. Já sugerimos um."
          prefix="@"
          value={username}
          onChange={(event) => {
            clearField('username');
            update({
              username: event.target.value.toLowerCase().replace(/[\s@]+/g, ''),
              isUsernameChosen: event.target.value !== '',
            });
          }}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          placeholder="gabriel.silva"
        />
        <PasswordField
          label="Senha temporária"
          error={fieldErrors.password}
          hint="Já criamos uma. Ela aparece para copiar depois de salvar e é trocada no primeiro acesso."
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
          value={password}
          onChange={(event) => {
            clearField('password');
            update({ password: event.target.value });
          }}
          autoComplete="new-password"
          maxLength={128}
        />
      </div>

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
          disabled={isSaving}
          className="min-h-[48px] flex-1 rounded-xl bg-brand px-6 text-sm font-extrabold text-white shadow-brand disabled:opacity-60 sm:flex-none"
        >
          {isSaving ? 'Cadastrando…' : `Cadastrar ${roleLabel(role).toLocaleLowerCase('pt-BR')}`}
        </button>
      </div>
    </form>
  );
}
