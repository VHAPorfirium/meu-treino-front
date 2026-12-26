'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ProfileChoice, Role } from '@/lib/types';
import { useAuth } from '@/lib/auth/auth-context';
import { formatLoginIdentifierInput } from '@/lib/auth/credentials';
import { roleLabel, userHome } from '@/lib/auth/storage';
import { LOGIN_ERROR_RULES, type LoginField, validateLoginFields } from '@/lib/forms/login-fields';
import { useFormErrors } from '@/lib/forms/use-form-errors';
import { triggerHaptic } from '@/lib/haptics';
import { unlockAudio } from '@/lib/audio';
import { AppLoading } from '@/components/layout/app-loading';
import { FormError, PasswordField, TextField } from '@/components/ui/form-field';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';

const ROLE_ICONS: Record<Role, NavIconName> = {
  PERSONAL: 'workouts',
  TRAINEE: 'today',
  RECEPTION: 'reception',
  ADMIN: 'shield',
};

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [profileChoices, setProfileChoices] = useState<ProfileChoice[] | null>(null);
  const [isEntering, setIsEntering] = useState(false);
  const {
    formRef,
    fieldErrors,
    generalError,
    clearErrors,
    clearField,
    showFieldErrors,
    showRequestError,
  } = useFormErrors<LoginField>();

  useEffect(() => {
    if (!loading && user) router.replace(userHome(user));
  }, [user, loading, router]);

  async function enter(selectedRole?: Role) {
    if (isEntering) return;
    unlockAudio();
    if (showFieldErrors(validateLoginFields({ identifier, password }))) {
      triggerHaptic('warning');
      return;
    }

    triggerHaptic('medium');
    setIsEntering(true);
    try {
      const result = await login(identifier.trim(), password, selectedRole);
      if (result.requiresProfileSelection) setProfileChoices(result.profiles);
      triggerHaptic('success');
    } catch (error) {
      triggerHaptic('warning');
      // volta ao formulário com tudo preenchido: a pessoa confere e corrige
      setProfileChoices(null);
      showRequestError(error, LOGIN_ERROR_RULES);
    } finally {
      setIsEntering(false);
    }
  }

  if (loading || user) return <AppLoading label="Conferindo seu acesso" />;

  return (
    <main className="app-shell safe-top safe-bottom justify-center px-5 py-8">
      <p className="font-display text-[22px] font-extrabold uppercase tracking-[0.22em] text-brand">
        Ritmo
      </p>

      {profileChoices ? (
        <ProfileSelection
          profiles={profileChoices}
          isEntering={isEntering}
          onSelect={(role) => void enter(role)}
          onBack={() => {
            setProfileChoices(null);
            clearErrors();
          }}
        />
      ) : (
        <>
          <h1 className="mt-6 font-display text-[34px] font-extrabold leading-tight tracking-tight text-ink">
            Entrar
          </h1>
          <form
            ref={formRef}
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              void enter();
            }}
            noValidate
            className="mt-6 space-y-5"
          >
            <TextField
              label="CPF ou apelido"
              error={fieldErrors.identifier}
              name="username"
              value={identifier}
              onChange={(event) => {
                clearField('identifier');
                setIdentifier(formatLoginIdentifierInput(event.target.value));
              }}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="000.000.000-00 ou nome.sobrenome"
            />
            <PasswordField
              label="Senha"
              error={fieldErrors.password}
              name="password"
              value={password}
              onChange={(event) => {
                clearField('password');
                setPassword(event.target.value);
              }}
              autoComplete="current-password"
            />
            <FormError>{generalError}</FormError>
            <button
              type="submit"
              disabled={isEntering}
              className="min-h-[56px] w-full rounded-2xl bg-brand text-lg font-extrabold text-white shadow-brand transition active:scale-[0.99] disabled:opacity-60"
            >
              {isEntering ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
          <AccessHelp />
        </>
      )}
    </main>
  );
}

/** Como conseguir acesso hoje: a recepção cadastra e gera senha nova. */
function AccessHelp() {
  return (
    <dl className="mt-8 space-y-4 border-t border-line pt-6 text-[15px]">
      <div>
        <dt className="font-extrabold text-ink">Esqueceu a senha?</dt>
        <dd className="mt-0.5 font-medium text-muted">
          Peça uma senha nova na recepção. Ela é gerada na hora.
        </dd>
      </div>
      <div>
        <dt className="font-extrabold text-ink">Primeiro acesso?</dt>
        <dd className="mt-0.5 font-medium text-muted">
          Use a senha temporária que veio com o seu cadastro. Ainda não tem? Fale com a recepção ou
          com seu personal.
        </dd>
      </div>
    </dl>
  );
}

/** Quem é aluno e personal com o mesmo CPF escolhe como entrar. */
function ProfileSelection({
  profiles,
  isEntering,
  onSelect,
  onBack,
}: {
  profiles: ProfileChoice[];
  isEntering: boolean;
  onSelect: (role: Role) => void;
  onBack: () => void;
}) {
  return (
    <>
      <h1 className="mt-6 font-display text-[34px] font-extrabold leading-tight tracking-tight text-ink">
        Como você quer entrar?
      </h1>
      <p className="mt-2 text-[15px] font-medium text-muted">
        Você tem mais de um perfil. Dá para trocar depois, sem sair do app.
      </p>
      <div className="mt-6 space-y-3">
        {profiles.map((profile) => (
          <button
            key={profile.role}
            type="button"
            disabled={isEntering}
            onClick={() => onSelect(profile.role)}
            className="flex min-h-[72px] w-full items-center gap-3.5 rounded-2xl border border-line bg-card px-4 text-left transition active:scale-[0.99] disabled:opacity-60"
          >
            <NavIcon name={ROLE_ICONS[profile.role]} className="h-6 w-6 shrink-0 text-muted" />
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold text-ink">
                {roleLabel(profile.role)}
              </span>
              <span className="block truncate text-sm font-semibold text-muted">
                @{profile.username}
              </span>
            </span>
            <NavIcon name="chevron-right" className="h-5 w-5 shrink-0 text-muted" />
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={isEntering}
        onClick={onBack}
        className="mt-4 inline-flex min-h-[48px] items-center gap-2 text-[15px] font-bold text-muted"
      >
        <NavIcon name="arrow-left" />
        Voltar
      </button>
    </>
  );
}
