'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/auth-context';
import { roleLabel } from '@/lib/auth/storage';
import { triggerHaptic } from '@/lib/haptics';
import { applyThemePreference, readInitialIsDark } from '@/lib/theme';
import { NavIcon } from '@/components/ui/nav-icons';
import { BackButton } from '@/components/navigation/back-button';
import { TrainerSignature } from '@/components/trainee/trainer-signature';

export function AppHeader({
  title,
  eyebrow,
  backFallbackHref,
}: {
  title: string;
  eyebrow?: string;
  /** Mostra o voltar; é para onde ele leva quem abriu o app direto nesta tela. */
  backFallbackHref?: string;
}) {
  const { linkedProfiles, switchProfile, logout } = useAuth();
  const [isDark, setIsDark] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    const dark = readInitialIsDark();
    setIsDark(dark);
  }, []);

  function toggleTheme() {
    triggerHaptic('light');
    const willBeDark = !isDark;
    setIsDark(willBeDark);
    applyThemePreference(willBeDark);
  }

  async function handleSwitch(targetRole: (typeof linkedProfiles)[number]['role']) {
    if (switching) return;
    triggerHaptic('light');
    setSwitching(true);
    setSwitchError(null);
    try {
      await switchProfile(targetRole);
    } catch (err) {
      triggerHaptic('warning');
      setSwitchError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível alternar o perfil agora.',
      );
    } finally {
      setSwitching(false);
    }
  }

  return (
    <header className="safe-top sticky top-0 z-20 w-full border-b border-line bg-paper/95 px-4 pb-3.5 backdrop-blur sm:px-5">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {backFallbackHref && <BackButton fallbackHref={backFallbackHref} />}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className="truncate text-[13px] font-semibold text-muted first-letter:uppercase">
              {eyebrow}
            </p>
          )}
          <h1 className="truncate font-display text-[20px] font-extrabold leading-tight tracking-tight text-ink sm:text-[24px]">
            {title}
          </h1>
          <TrainerSignature />
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          {linkedProfiles.map((p) => (
            <button
              key={p.role}
              type="button"
              disabled={switching}
              onClick={() => void handleSwitch(p.role)}
              title={`Alternar para ${roleLabel(p.role)} (@${p.username})`}
              className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1.5 text-xs font-extrabold text-brand-ink transition active:scale-95 disabled:opacity-50 sm:px-3 sm:text-xs"
            >
              <NavIcon name="switch" className="h-3.5 w-3.5" />
              <span>{roleLabel(p.role)}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
            title="Alternar modo claro / escuro para academia"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-chip text-ink transition active:scale-90"
          >
            <NavIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              void logout();
            }}
            className="h-10 rounded-full bg-chip px-3.5 text-[13px] font-bold text-muted transition active:scale-95"
          >
            Sair
          </button>
        </div>
      </div>

      {switchError && (
        <div
          role="alert"
          className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-xs font-semibold text-brand-ink"
        >
          <span>{switchError}</span>
          <button
            type="button"
            onClick={() => setSwitchError(null)}
            className="shrink-0 font-extrabold underline"
          >
            fechar
          </button>
        </div>
      )}
    </header>
  );
}
