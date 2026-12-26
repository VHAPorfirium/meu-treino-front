'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { roleLabel } from '@/lib/auth/storage';
import { applyThemePreference, readInitialIsDark } from '@/lib/theme';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';

/** Menu agrupado do Personal: o dia a dia, a montagem dos treinos e o acompanhamento. */
const NAVIGATION_GROUPS: {
  title: string;
  links: { href: string; label: string; icon: NavIconName }[];
}[] = [
  { title: 'Hoje', links: [{ href: '/dashboard', label: 'Dashboard', icon: 'dashboard' }] },
  {
    title: 'Programação',
    links: [
      { href: '/dashboard/treinos', label: 'Treinos', icon: 'workouts' },
      { href: '/dashboard/programas', label: 'Programas', icon: 'programs' },
      { href: '/dashboard/exercicios', label: 'Catálogo', icon: 'catalog' },
    ],
  },
  {
    title: 'Acompanhamento',
    links: [
      { href: '/dashboard/alunos', label: 'Alunos', icon: 'students' },
      { href: '/dashboard/historico', label: 'Histórico', icon: 'history' },
      { href: '/dashboard/evolucao', label: 'Evolução', icon: 'evolution' },
    ],
  },
];

const NAV = NAVIGATION_GROUPS.flatMap((navigationGroup) => navigationGroup.links);

function isActive(pathname: string, href: string) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, linkedProfiles, switchProfile, logout } = useAuth();
  const [isDark, setIsDark] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    setIsDark(readInitialIsDark());
  }, []);

  const updateScrollIndicators = useCallback(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScrollLeft - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    const frameId = window.requestAnimationFrame(updateScrollIndicators);
    el.addEventListener('scroll', updateScrollIndicators, { passive: true });
    window.addEventListener('resize', updateScrollIndicators);
    return () => {
      window.cancelAnimationFrame(frameId);
      el.removeEventListener('scroll', updateScrollIndicators);
      window.removeEventListener('resize', updateScrollIndicators);
    };
  }, [updateScrollIndicators]);

  useEffect(() => {
    const el = mobileNavRef.current;
    if (!el) return;
    const activeLink = el.querySelector<HTMLElement>('[data-active="true"]');
    if (activeLink && typeof activeLink.scrollIntoView === 'function') {
      activeLink.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    const frameId = window.requestAnimationFrame(updateScrollIndicators);
    return () => window.cancelAnimationFrame(frameId);
  }, [pathname, updateScrollIndicators]);

  function scrollMobileNav(direction: 'left' | 'right') {
    const el = mobileNavRef.current;
    if (!el) return;
    const delta = Math.max(160, Math.round(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === 'right' ? delta : -delta,
      behavior: 'smooth',
    });
  }

  function toggleTheme() {
    const willBeDark = !isDark;
    setIsDark(willBeDark);
    applyThemePreference(willBeDark);
  }

  async function handleSwitch(targetRole: (typeof linkedProfiles)[number]['role']) {
    if (switching) return;
    setSwitching(true);
    setSwitchError(null);
    try {
      await switchProfile(targetRole);
    } catch (err) {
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
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col gap-6 bg-inverse p-6 text-on-inverse md:flex">
        <div className="flex items-center justify-between">
          <div className="font-display text-[20px] font-extrabold tracking-[0.16em] text-brand">
            RITMO
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
            title="Alternar modo claro / escuro"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-on-inverse transition hover:bg-white/15 active:scale-90"
          >
            <NavIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
          </button>
        </div>
        <nav aria-label="Navegação principal do personal" className="flex flex-col gap-1">
          {NAVIGATION_GROUPS.map((navigationGroup) => (
            <div key={navigationGroup.title} className="mb-2 flex flex-col gap-1">
              <p className="mx-3.5 mb-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-on-inverse-muted">
                {navigationGroup.title}
              </p>
              {navigationGroup.links.map((n) => {
                const active = isActive(pathname, n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                      active
                        ? 'bg-brand text-white'
                        : 'text-on-inverse/90 hover:bg-white/10 hover:text-on-inverse'
                    }`}
                  >
                    <NavIcon name={n.icon} className="h-4 w-4" />
                    <span>{n.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-auto space-y-3 border-t border-white/10 pt-4">
          {switchError && (
            <div
              role="alert"
              className="rounded-xl bg-brand/20 p-2.5 text-[11px] font-semibold text-on-inverse"
            >
              <p>{switchError}</p>
              <button
                type="button"
                onClick={() => setSwitchError(null)}
                className="mt-1 font-extrabold underline"
              >
                fechar
              </button>
            </div>
          )}

          {linkedProfiles.map((p) => (
            <button
              key={p.role}
              type="button"
              disabled={switching}
              onClick={() => void handleSwitch(p.role)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-extrabold text-on-inverse transition hover:bg-white/15 disabled:opacity-50"
            >
              <NavIcon name="switch" className="h-3.5 w-3.5" />
              <span>Modo {roleLabel(p.role)}</span>
            </button>
          ))}

          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
              {(user?.name ?? 'P').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold">{user?.name ?? 'Personal'}</p>
              <p className="truncate text-[11px] text-on-inverse-muted">
                @{user?.username || 'personal'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="text-xs font-bold text-on-inverse-muted hover:text-on-inverse"
            >
              Sair
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="safe-top sticky top-0 z-30 w-full max-w-full bg-inverse px-4 pb-2.5 text-on-inverse shadow-md md:hidden">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="font-display text-[17px] font-extrabold tracking-[0.16em] text-brand">
            RITMO
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {linkedProfiles.map((p) => (
              <button
                key={p.role}
                type="button"
                disabled={switching}
                onClick={() => void handleSwitch(p.role)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-bold text-on-inverse transition active:scale-95 disabled:opacity-50"
              >
                <NavIcon name="switch" className="h-3.5 w-3.5" />
                <span>{roleLabel(p.role)}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
              title="Alternar modo claro / escuro"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-on-inverse transition active:scale-90"
            >
              <NavIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-on-inverse transition active:scale-95"
            >
              Sair
            </button>
          </div>
        </div>

        {switchError && (
          <div
            role="alert"
            className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-brand/25 px-3 py-1.5 text-xs font-semibold text-on-inverse"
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

        <div className="relative flex items-center">
          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-inverse via-inverse/90 to-transparent pr-4">
              <button
                type="button"
                onClick={() => scrollMobileNav('left')}
                aria-label="Ver opções anteriores do menu"
                className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-on-inverse shadow-sm transition active:scale-90"
              >
                <NavIcon name="chevron-left" className="h-4 w-4" />
              </button>
            </div>
          )}

          <nav
            ref={mobileNavRef}
            aria-label="Navegação do painel"
            className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 pr-6"
          >
            {NAV.map((n) => {
              const active = isActive(pathname, n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  data-active={active ? 'true' : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                    active ? 'bg-brand text-white' : 'bg-white/10 text-on-inverse/90'
                  }`}
                >
                  <NavIcon name={n.icon} className="h-3.5 w-3.5" />
                  <span>{n.label}</span>
                </Link>
              );
            })}
          </nav>

          {canScrollRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-inverse via-inverse/90 to-transparent pl-4">
              <button
                type="button"
                onClick={() => scrollMobileNav('right')}
                aria-label="Ver mais opções do menu"
                className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-on-inverse shadow-sm transition active:scale-90"
              >
                <NavIcon name="chevron-right" className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>
    </>
  );
}
