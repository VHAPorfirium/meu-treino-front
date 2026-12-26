'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { AdminOverview } from '@/lib/types';
import { adminApi } from '@/lib/api/endpoints';
import { limpar as limparCache } from '@/lib/api/cache-modulo';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import {
  buildAdminTabSearch,
  parseAdminTab,
  type AdminTab,
} from '@/lib/admin/formatters';
import { applyThemePreference, readInitialIsDark } from '@/lib/theme';
import { AdminOverviewTab } from '@/components/admin/admin-overview-tab';
import { AdminPerformanceTab } from '@/components/admin/admin-performance-tab';
import { AdminAuditLogsTab } from '@/components/admin/admin-audit-logs-tab';
import { AccountManagementPanel } from '@/components/accounts/account-management-panel';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';

const TABS: { value: AdminTab; label: string; icon: NavIconName }[] = [
  { value: 'overview', label: 'Visão Geral', icon: 'overview' },
  { value: 'accounts', label: 'Contas & Equipe', icon: 'accounts' },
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
  const [error, setError] = useState<string | null>(null);
  const [auditIpFilter, setAuditIpFilter] = useState('');
  const [refreshSeq, setRefreshSeq] = useState(0);
  const [isDark, setIsDark] = useState(false);

  const requestSeqRef = useRef(0);
  const hasOverviewRef = useRef(false);

  useEffect(() => {
    setIsDark(readInitialIsDark());
  }, []);

  const selectTab = useCallback(
    (nextTab: AdminTab) => {
      const nextSearch = buildAdminTabSearch(searchParams.toString(), nextTab);
      router.replace(`${pathname}${nextSearch}`, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const fetchOverview = useCallback(
    async (silent = false) => {
      const seq = ++requestSeqRef.current;
      if (silent || hasOverviewRef.current) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await adminApi.overview(windowMinutes);
        if (seq !== requestSeqRef.current) return;
        hasOverviewRef.current = true;
        setOverview(data);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Não foi possível carregar os indicadores da academia.',
        );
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
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-extrabold text-on-inverse sm:inline-flex">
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
                className="shrink-0 rounded-full bg-white/10 px-2.5 py-1.5 text-[11px] font-extrabold text-on-inverse transition hover:bg-white/15 sm:px-3 sm:text-xs"
              >
                Grafana ↗
              </a>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ativar tema claro' : 'Ativar tema escuro'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-on-inverse transition hover:bg-white/15 active:scale-90"
            >
              <NavIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
            </button>
            <div className="hidden text-right sm:block">
              <p className="text-xs font-extrabold leading-tight">{user?.name}</p>
              <p className="text-[11px] text-on-inverse-muted">@{user?.username}</p>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-on-inverse transition hover:bg-white/15 active:scale-95 sm:px-3.5"
            >
              Sair
            </button>
          </div>
        </div>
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
                Painel Administrativo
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
                onClick={() => setAutoRefresh((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                  autoRefresh
                    ? 'border-done bg-done-bg text-done-ink'
                    : 'border-line bg-card text-muted hover:text-ink'
                }`}
              >
                {autoRefresh ? '● Auto 30s' : 'Auto 30s'}
              </button>
              <button
                type="button"
                disabled={refreshing}
                onClick={handleManualRefresh}
                className="rounded-xl bg-brand px-3.5 py-2 text-xs font-extrabold text-white shadow-brand transition active:scale-95 disabled:opacity-60"
              >
                {refreshing ? 'Atualizando…' : '↻ Atualizar'}
              </button>
            </div>
          </div>

          <nav
            aria-label="Seções do painel administrativo"
            className="no-scrollbar -mb-px flex gap-5 overflow-x-auto"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectTab(tab.value)}
                  className={`flex shrink-0 items-center gap-1.5 border-b-[2.5px] py-3 text-sm font-extrabold transition ${
                    selected
                      ? 'border-brand text-ink'
                      : 'border-transparent text-muted2 hover:text-ink'
                  }`}
                >
                  <NavIcon name={tab.icon} className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Conteúdo */}
      <main className="mx-auto max-w-6xl space-y-5 p-4 pb-16 sm:p-6 md:p-8">
        {error && activeTab !== 'accounts' && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand/30 bg-card p-3.5 text-sm font-semibold text-brand-ink">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void fetchOverview(false)}
              className="shrink-0 text-xs font-extrabold underline"
            >
              tentar novamente
            </button>
          </div>
        )}

        {(activeTab === 'overview' || activeTab === 'performance') &&
          loading &&
          !overview && (
            <p className="py-12 text-center text-sm font-semibold text-muted2">
              Carregando indicadores da academia…
            </p>
          )}

        {activeTab === 'overview' && overview && (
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
            windowMinutes={windowMinutes}
            refreshing={refreshing}
            onChangeWindow={(mins) => setWindowMinutes(mins)}
          />
        )}

        {activeTab === 'audit' && (
          <AdminAuditLogsTab
            initialScope={
              overview?.scope ?? (user?.isPlatformAdmin ? 'platform' : 'academy')
            }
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
            onAccountsChanged={() => void fetchOverview(true)}
          />
        )}
      </main>
    </div>
  );
}

export default function PlatformAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-sand text-sm font-semibold text-muted2">
          Carregando painel administrativo…
        </div>
      }
    >
      <PlatformAdminPageContent />
    </Suspense>
  );
}
