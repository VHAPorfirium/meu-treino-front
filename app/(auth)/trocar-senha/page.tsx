'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { passwordChecklist } from '@/lib/auth/credentials';
import { roleHome } from '@/lib/auth/storage';
import { forgetTemporaryPassword, readTemporaryPassword } from '@/lib/auth/temporary-password';
import { authApi } from '@/lib/api/endpoints';
import {
  CHANGE_PASSWORD_ERROR_RULES,
  type ChangePasswordField,
  validateChangePasswordFields,
} from '@/lib/forms/change-password-fields';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { useGoBack } from '@/lib/navigation/use-go-back';
import { triggerHaptic } from '@/lib/haptics';
import { AppLoading } from '@/components/layout/app-loading';
import { FormError, PasswordField, PasswordRequirements } from '@/components/ui/form-field';

export default function TrocarSenhaPage() {
  const { user, loading, logout, completePasswordChange } = useAuth();
  const router = useRouter();
  const goBack = useGoBack(user ? roleHome(user.role) : '/login');
  const [currentPassword, setCurrentPassword] = useState(readTemporaryPassword);
  // quem acabou de entrar com a senha temporária não precisa digitá-la de novo
  const [isCurrentPasswordKnown, setIsCurrentPasswordKnown] = useState(currentPassword !== '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const { formRef, fieldErrors, generalError, clearField, showFieldErrors, showRequestError } =
    useFormErrors<ChangePasswordField>();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [user, loading, router]);

  if (loading || !user) return <AppLoading />;

  const isFirstAccess = user.mustChangePassword;
  const requirements = passwordChecklist(newPassword);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateChangePasswordFields({ currentPassword, newPassword, confirmation });
    if (isSaving || showFieldErrors(errors)) {
      triggerHaptic('warning');
      return;
    }

    setIsSaving(true);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      forgetTemporaryPassword();
      triggerHaptic('success');
      completePasswordChange();
    } catch (error) {
      triggerHaptic('warning');
      // se a senha atual não servir mais, o campo dela precisa estar à vista
      setIsCurrentPasswordKnown(false);
      showRequestError(error, CHANGE_PASSWORD_ERROR_RULES);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="app-shell safe-top safe-bottom justify-center px-5 py-8">
      <p className="font-display text-[22px] font-extrabold uppercase tracking-[0.22em] text-brand">
        Ritmo
      </p>
      <h1 className="mt-6 font-display text-[30px] font-extrabold leading-tight tracking-tight text-ink">
        {isFirstAccess ? `${user.name.split(' ')[0]}, crie sua senha` : 'Trocar senha'}
      </h1>
      <p className="mt-2 text-[15px] font-medium text-muted">
        {isFirstAccess
          ? 'A senha temporária só serve para este primeiro acesso. Depois daqui você já entra no app.'
          : 'A senha nova vale já no próximo acesso.'}
      </p>

      <form
        ref={formRef}
        onSubmit={(event) => void save(event)}
        noValidate
        className="mt-6 space-y-5"
      >
        {!isCurrentPasswordKnown && (
          <PasswordField
            label={isFirstAccess ? 'Senha temporária' : 'Senha atual'}
            error={fieldErrors.currentPassword}
            name="current-password"
            value={currentPassword}
            onChange={(event) => {
              clearField('currentPassword');
              setCurrentPassword(event.target.value);
            }}
            autoComplete="current-password"
          />
        )}
        <div className="space-y-2.5">
          <PasswordField
            label="Nova senha"
            error={fieldErrors.newPassword}
            name="new-password"
            value={newPassword}
            onChange={(event) => {
              clearField('newPassword');
              setNewPassword(event.target.value);
            }}
            autoComplete="new-password"
            maxLength={128}
          />
          <PasswordRequirements
            requirements={[
              { label: '8 caracteres ou mais', isMet: requirements.minLength },
              { label: 'Uma letra', isMet: requirements.hasLetter },
              { label: 'Um número', isMet: requirements.hasNumber },
              { label: 'Um símbolo, como ! ou @', isMet: requirements.hasSpecial },
            ]}
          />
        </div>
        <PasswordField
          label="Repita a nova senha"
          error={fieldErrors.confirmation}
          name="confirm-password"
          value={confirmation}
          onChange={(event) => {
            clearField('confirmation');
            setConfirmation(event.target.value);
          }}
          autoComplete="new-password"
          maxLength={128}
        />
        <FormError>{generalError}</FormError>
        <button
          type="submit"
          disabled={isSaving}
          className="min-h-[56px] w-full rounded-2xl bg-brand text-lg font-extrabold text-white shadow-brand transition active:scale-[0.99] disabled:opacity-60"
        >
          {isSaving ? 'Salvando…' : isFirstAccess ? 'Salvar e entrar' : 'Salvar nova senha'}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between">
        {!isFirstAccess && (
          <button
            type="button"
            onClick={goBack}
            className="min-h-[48px] text-[15px] font-bold text-muted"
          >
            Voltar
          </button>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          className="min-h-[48px] text-[15px] font-bold text-muted"
        >
          Sair da conta
        </button>
      </div>
    </main>
  );
}
