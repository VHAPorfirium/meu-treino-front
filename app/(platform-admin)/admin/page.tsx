'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { AdminOverview, Role } from '@/lib/types';
import { adminApi } from '@/lib/api/endpoints';
import { limpar as limparCache } from '@/lib/api/cache-modulo';
import { useAuth } from '@/lib/auth/auth-context';
import { buildAdminTabSearch, parseAdminTab, type AdminTab } from '@/lib/admin/formatters';
import { applyThemePreference, readInitialIsDark } from '@/lib/theme';
import { AdminOverviewTab } from '@/components/admin/admin-overview-tab';
import { AdminPerformanceTab } from '@/components/admin/admin-performance-tab';
import { AdminAuditLogsTab } from '@/components/admin/admin-audit-logs-tab';
import { AccountManagementPanel } from '@/components/accounts/account-management-panel';
import { FirstStepsCard } from '@/components/onboarding/first-steps-card';
import { buildAdminFirstSteps } from '@/lib/onboarding/first-steps';
import { usePendingFirstSteps } from '@/lib/onboarding/use-pending-first-steps';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';
import { AppLoading } from '@/components/layout/app-loading';
import { ScrollableRow } from '@/components/navigation/scrollable-row';
import { ErrorState, LoadingState } from '@/components/ui/screen-states';

const TABS: { value: AdminTab; label: string; icon: NavIconName }[] = [
  { value: 'overview', label: 'Visão geral', icon: 'overview' },
  { value: 'accounts', label: 'Contas e equipe', icon: 'accounts' },
  { value: 'audit', label: 'Auditoria', icon: 'audit' },
  { value: 'performance', label: 'Saúde técnica', icon: 'performance' },
];

function isSafeHttpUrl(url: string | null | undefined): url is string {
  return Boolean(url && /^https?:\/\//i.test(url));
}

function PlatformAdminPageContent() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab: AdminTab = parseAdminTab(searchParams.get('tab'));

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [windowMinutes, setWindowMinutes] = useState(1440);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [auditIpFilter, setAuditIpFilter] = useState('');
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [isDark, setIsDark] = useState(false);
  const [roleToCreate, setRoleToCreate] = useState<Role | undefined>();

  const requestSeqRef = useRef(0);
  const hasOverviewRef = useRef(false);

  useEffect(() => {
    setIsDark(readInitialIsDark());
  }, []);

  const selectTab = useCallback(
    (nextTab: AdminTab) => {
      if (nextTab === activeTab) return;
      const nextSearch = buildAdminTabSearch(searchParams.toString(), nextTab);
      router.push(`${pathname}${nextSearch}`, { scroll: false });
    },
    [activeTab, pathname, router, searchParams],
  );

  const fetchOverview = useCallback(
    async (silent = false) => {
      const seq = ++requestSeqRef.current;
      if (silent || hasOverviewRef.current) setRefreshing(true);
      else setLoading(true);
      setHasFailed(false);
      try {
        const data = await adminApi.overview(windowMinutes);
        if (seq !== requestSeqRef.current) return;
        hasOverviewRef.current = true;
        setOverview(data);
      } catch {
        if (seq === requestSeqRef.current) setHasFailed(true);
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [windowMinutes],
  );

  useEffect(() => {
    void fetchOverview(hasOverviewRef.current);
  }, [fetchOverview]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void fetchOverview(true);
    }, 30_000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchOverview]);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    applyThemePreference(next);
  }

  function handleInspectIp(ip: string) {
    setAuditIpFilter(ip);
    selectTab('audit');
  }

  function handleManualRefresh() {
    if (activeTab === 'accounts') {
      limparCache('users:');
    }
    setRefreshSeq((n) => n + 1);
    void fetchOverview(true);
  }

  const accountCounts = overview?.academy.users.byRole;
  const { pendingSteps } = usePendingFirstSteps(
    user?.userId,
    accountCounts
      ? buildAdminFirstSteps({
          personalCount: accountCounts.PERSONAL,
          receptionCount: accountCounts.RECEPTION,
          traineeCount: accountCounts.TRAINEE,
          onCreateAccount: (role) => {
            setRoleToCreate(role);
            selectTab('accounts');
          },
        })
      : null,
  );
  // sem personal e sem aluno todos os números seriam zero: fica só o guia
  const isAcademyEmpty = accountCounts?.PERSONAL === 0 && accountCounts.TRAINEE === 0;

  const isOverviewNeeded = activeTab === 'overview' || activeTab === 'performance';
  const lastUpdatedLabel = overview
    ? new Date(overview.generatedAt).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : null;

  const safeGrafanaUrl = isSafeHttpUrl(overview?.externalGrafanaUrl)
    ? overview!.externalGrafanaUrl
    : null;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-sand">
      {/* Barra superior com safe-top para iOS PWA / Dynamic Island */}
      <header className="safe-top sticky top-0 z-30 border-b border-white/10 bg-inverse pb-3.5 text-on-inverse shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-display text-lg font-extrabold tracking-[0.18em] text-brand">
              RITMO
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-extrabold text-on-inverse sm:inline-flex">
              <NavIcon name="shield" className="h-3.5 w-3.5" />
              <span>Administração</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {safeGrafanaUrl && (
              <a
                href={safeGrafanaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center rounded-full bg-white/10 px-2.5 min-h-[44px] text-[13px] font-extrabold text-on-inverse transition hover:bg-white/15 sm:px-3"
              >
                Grafana
              </a>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-on-inverse transition hover:bg-white/15 active:scale-90"
            >
              <NavIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-extrabold leading-tight">{user?.name}</p>
              <p className="text-xs text-on-inverse-muted">@{user?.username}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="shrink-0 rounded-full bg-white/10 px-3 min-h-[44px] text-[13px] font-bold text-on-inverse transition hover:bg-white/15 active:scale-95 sm:px-3.5"
            >
              Sair
            </button>
          </div>
        </div>
        {/* fica no topo fixo para a aba atual estar sempre visível */}
        <nav
          aria-label="Seções do painel administrativo"
          className="mx-auto mt-3 max-w-6xl px-4 sm:px-6 md:px-8"
        >
          <ScrollableRow activeKey={activeTab} tone="inverse" className="gap-1.5">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  data-active={isActive}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setRoleToCreate(undefined);
                    selectTab(tab.value);
                  }}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-bold transition active:scale-95 ${
                    isActive ? 'bg-brand text-white' : 'bg-white/10 text-on-inverse/90'
                  }`}
                >
                  <NavIcon name={tab.icon} className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </ScrollableRow>
        </nav>
      </header>

      {/* Cabeçalho e navegação em abas */}
      <div className="border-b border-line bg-paper">
        <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-6 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-muted2">
                Indicadores da academia, equipe, auditoria e saúde técnica
              </p>
              <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
                Painel administrativo
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {lastUpdatedLabel && (
                <span className="text-xs font-bold text-muted2">
                  Atualizado às {lastUpdatedLabel}
                </span>
              )}
              <button
                type="button"
                aria-pressed={autoRefresh}
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-xl border px-3 min-h-[40px] text-[13px] font-extrabold transition ${
                  autoRefresh
                    ? 'border-done bg-done-bg text-done-ink'
                    : 'border-line bg-card text-muted hover:text-ink'
                }`}
              >
                Atualizar a cada 30 s
              </button>
              <button
                type="button"
                disabled={refreshing}
                onClick={handleManualRefresh}
                className="rounded-xl bg-chip px-3.5 min-h-[40px] text-[13px] font-extrabold text-ink transition active:scale-95 disabled:opacity-60"
              >
                {refreshing ? 'Atualizando…' : 'Atualizar'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <main className="mx-auto max-w-6xl space-y-5 p-4 pb-16 sm:p-6 md:p-8">
        {isOverviewNeeded && hasFailed && (
          <ErrorState
            title="Não deu para carregar os indicadores"
            onRetry={() => void fetchOverview()}
          />
        )}
        {isOverviewNeeded && loading && !overview && <LoadingState rowCount={5} />}

        {activeTab === 'overview' && pendingSteps && (
          <FirstStepsCard title="Comece por aqui" steps={pendingSteps} />
        )}
        {activeTab === 'overview' && overview && !(pendingSteps && isAcademyEmpty) && (
          <AdminOverviewTab
            overview={overview}
            onInspectIp={handleInspectIp}
            onOpenAccounts={() => selectTab('accounts')}
            onOpenTechnicalHealth={() => selectTab('performance')}
          />
        )}

        {activeTab === 'performance' && overview && (
          <AdminPerformanceTab
            http={overview.http}
            database={overview.database}
            cache={overview.cache}
            storage={overview.storage}
            windowMinutes={windowMinutes}
            refreshing={refreshing}
            onChangeWindow={(mins) => setWindowMinutes(mins)}
          />
        )}

        {activeTab === 'audit' && (
          <AdminAuditLogsTab
            initialScope={overview?.scope ?? (user?.isPlatformAdmin ? 'platform' : 'academy')}
            initialIpFilter={auditIpFilter}
            refreshSignal={refreshSeq}
            onClearInitialIp={() => setAuditIpFilter('')}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountManagementPanel
            mode="ADMIN"
            embedded
            refreshSignal={refreshSeq}
            roleToCreate={roleToCreate}
            onAccountsChanged={() => void fetchOverview(true)}
          />
        )}
      </main>
    </div>
  );
}

export default function PlatformAdminPage() {
  return (
    <Suspense fallback={<AppLoading />}>
      <PlatformAdminPageContent />
    </Suspense>
  );
}
