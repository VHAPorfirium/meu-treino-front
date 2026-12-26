'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Role, UserSummary } from '@/lib/types';
import { usersApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-context';
import { roleLabel } from '@/lib/auth/storage';
import { applyThemePreference, readInitialIsDark } from '@/lib/theme';
import {
  computeAccountFilterSummary,
  type AccountRoleFilter,
  type AccountStatusFilter,
} from '@/lib/accounts/account-filters';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';
import {
  OneTimePasswordBanner,
  useOneTimePassword,
} from '@/components/ui/one-time-password-banner';
import { NavIcon } from '@/components/ui/nav-icons';
import { CreateAccountForm } from './create-account-form';
import { EditAccountForm } from './edit-account-form';
import { ResetPasswordForm } from './reset-password-form';
import { FirstStepsCard } from '@/components/onboarding/first-steps-card';
import { buildReceptionFirstSteps } from '@/lib/onboarding/first-steps';
import { usePendingFirstSteps } from '@/lib/onboarding/use-pending-first-steps';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';

type PanelMode = 'ADMIN' | 'RECEPTION';

const ADMIN_CREATABLE_ROLES: Role[] = ['TRAINEE', 'PERSONAL', 'RECEPTION', 'ADMIN'];
const RECEPTION_CREATABLE_ROLES: Role[] = ['TRAINEE'];

function roleBadgeStyle(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return 'bg-gold-bg text-gold';
    case 'RECEPTION':
      return 'bg-replace-bg text-replace';
    case 'PERSONAL':
      return 'bg-brand/10 text-brand-ink';
    case 'TRAINEE':
      return 'bg-chip text-muted';
  }
}

const listAccounts = () => usersApi.list();

function describeError(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function AccountManagementPanel({
  mode,
  headerExtra,
  embedded = false,
  refreshSignal = 0,
  roleToCreate,
  onAccountsChanged,
}: {
  mode: PanelMode;
  headerExtra?: ReactNode;
  embedded?: boolean;
  refreshSignal?: number;
  /** Já abre o cadastro deste perfil. */
  roleToCreate?: Role;
  onAccountsChanged?: () => void;
}) {
  const { user, linkedProfiles, switchProfile, logout, refreshUserSession } = useAuth();
  const loadedAccounts = useAsyncData(listAccounts);
  const { setData: setAccounts, reload: reloadAccounts } = loadedAccounts;
  const accounts = useMemo(() => loadedAccounts.data ?? [], [loadedAccounts.data]);
  const isUnknown = loadedAccounts.data === null;
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState<AccountRoleFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<AccountStatusFilter>('all');
  const [isCreating, setIsCreating] = useState(roleToCreate !== undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const oneTimePassword = useOneTimePassword();
  const dismissOneTimePassword = oneTimePassword.dismiss;
  const [isDark, setIsDark] = useState(false);
  const [switching, setSwitching] = useState(false);

  const isAdmin = mode === 'ADMIN';
  const accountListRef = useRef<HTMLElement>(null);
  const firstSteps = usePendingFirstSteps(
    user?.userId,
    isAdmin || isUnknown
      ? null
      : buildReceptionFirstSteps({
          accounts,
          onCreateTrainee: () => setIsCreating(true),
          onSeeAccounts: () => accountListRef.current?.scrollIntoView({ behavior: 'smooth' }),
        }),
  );
  // números e filtros de uma lista vazia só atrapalham o primeiro acesso
  const showsListTools = isAdmin || firstSteps.hasFinished;

  const showError = useCallback((message: string | null) => {
    if (message) {
      setBanner(null);
    }
    setErrorMessage(message);
  }, []);

  const showBanner = useCallback(
    (message: string | null) => {
      if (message) {
        setErrorMessage(null);
        dismissOneTimePassword();
      }
      setBanner(message);
    },
    [dismissOneTimePassword],
  );

  useEffect(() => {
    setIsDark(readInitialIsDark());
  }, []);

  useEffect(() => {
    if (refreshSignal > 0) void reloadAccounts();
  }, [reloadAccounts, refreshSignal]);

  function toggleTheme() {
    const next = !isDark;
    setIsDark(next);
    applyThemePreference(next);
  }

  async function handleSwitch(targetRole: Role) {
    if (switching) return;
    setSwitching(true);
    showError(null);
    dismissOneTimePassword();
    try {
      await switchProfile(targetRole);
    } catch (err) {
      showError(
        err instanceof Error && err.message
          ? err.message
          : 'Não foi possível alternar o perfil agora.',
      );
    } finally {
      setSwitching(false);
    }
  }

  function handleAccountUpdated(updated: UserSummary) {
    setAccounts((current) =>
      (current ?? [])
        .map((item) => (item.id === updated.id ? updated : item))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    );
    if (updated.id === user?.userId) {
      refreshUserSession({
        name: updated.name,
        username: updated.username,
      });
    }
    onAccountsChanged?.();
  }

  const filterSummary = useMemo(
    () =>
      computeAccountFilterSummary(accounts, {
        searchText,
        statusFilter,
        roleFilter,
      }),
    [accounts, searchText, statusFilter, roleFilter],
  );

  const { visibleAccounts, hasActiveFilter, totalAll, roleCounts, kpis } = filterSummary;

  // zero só aparece quando é zero de verdade, não enquanto a lista não chegou
  const formatCount = (count: number) => (isUnknown ? '–' : String(count));

  function clearFilters() {
    setSearchText('');
    setStatusFilter('all');
    setRoleFilter('ALL');
  }

  const roleFilterChoices: { value: AccountRoleFilter; label: string; count: number }[] = isAdmin
    ? [
        { value: 'ALL', label: 'Todos', count: roleCounts.ALL },
        { value: 'TRAINEE', label: 'Alunos', count: roleCounts.TRAINEE },
        { value: 'PERSONAL', label: 'Personais', count: roleCounts.PERSONAL },
        { value: 'RECEPTION', label: 'Recepção', count: roleCounts.RECEPTION },
        { value: 'ADMIN', label: 'Admins', count: roleCounts.ADMIN },
      ]
    : [
        { value: 'ALL', label: 'Todos', count: roleCounts.ALL },
        { value: 'TRAINEE', label: 'Alunos', count: roleCounts.TRAINEE },
        { value: 'PERSONAL', label: 'Personais', count: roleCounts.PERSONAL },
      ];

  const bodyContent = (
    <div className={embedded ? 'space-y-5' : 'mx-auto max-w-6xl space-y-5 p-4 pb-16 sm:p-6 md:p-8'}>
      {embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold text-muted2">Gestão de acessos</p>
            <h2 className="font-display text-xl font-extrabold text-ink">
              Contas de admin, recepção, personal e alunos
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              dismissOneTimePassword();
              setIsCreating((open) => !open);
            }}
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand transition active:scale-[0.99]"
          >
            {isCreating ? 'Fechar formulário' : 'Nova conta'}
          </button>
        </div>
      )}

      {headerExtra}

      {/* KPIs rápidos — sempre acompanham busca e filtros */}
      {showsListTools && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiCard
            label="Contas visíveis"
            value={formatCount(kpis.visible)}
            sub={hasActiveFilter ? `de ${totalAll} no total` : undefined}
          />
          <KpiCard label="Ativas" value={formatCount(kpis.active)} tone="done" />
          <KpiCard
            label="Desativadas"
            value={formatCount(kpis.inactive)}
            tone={kpis.inactive > 0 ? 'skip' : undefined}
          />
          <KpiCard
            label={isAdmin ? 'Personais ativos' : 'Alunos ativos'}
            value={formatCount(isAdmin ? kpis.activePersonal : kpis.activeTrainee)}
          />
        </div>
      )}

      {errorMessage && (
        <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
          {errorMessage}
        </Notice>
      )}

      {oneTimePassword.notice && (
        <OneTimePasswordBanner
          notice={oneTimePassword.notice}
          onToggleReveal={oneTimePassword.toggleReveal}
          onMarkCopied={oneTimePassword.markCopied}
          onConfirmCopied={oneTimePassword.confirmCopied}
        />
      )}

      {banner && (
        <Notice tone="success" onDismiss={() => setBanner(null)}>
          {banner}
        </Notice>
      )}

      {isCreating && (
        <CreateAccountForm
          title={isAdmin ? 'Nova conta' : 'Novo aluno'}
          description={
            isAdmin
              ? undefined
              : 'Depois do cadastro, passe o @apelido ao personal para ele convidar o aluno.'
          }
          availableRoles={isAdmin ? ADMIN_CREATABLE_ROLES : RECEPTION_CREATABLE_ROLES}
          initialRole={roleToCreate}
          onCancel={() => setIsCreating(false)}
          onCreated={async (created, temporaryPassword) => {
            setIsCreating(false);
            await reloadAccounts();
            onAccountsChanged?.();
            setErrorMessage(null);
            setBanner(null);
            oneTimePassword.show({
              headline: `Conta criada: ${created.name} (@${created.username} · ${roleLabel(created.role)})`,
              username: created.username,
              temporaryPassword,
              copyLabel: 'Copiar acesso',
            });
          }}
        />
      )}

      {firstSteps.pendingSteps && !isCreating && (
        <FirstStepsCard title="Comece por aqui" steps={firstSteps.pendingSteps} />
      )}

      {/* Busca + filtros */}
      {showsListTools && (
        <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar por nome, @apelido ou final do CPF"
              className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { value: 'all', label: 'Todos' },
                  { value: 'active', label: 'Ativos' },
                  { value: 'inactive', label: 'Inativos' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                    statusFilter === opt.value
                      ? 'bg-inverse text-on-inverse'
                      : 'bg-chip text-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-xl border border-line bg-paper px-3 py-2 text-xs font-extrabold text-muted hover:text-ink"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {roleFilterChoices.map((choice) => (
              <button
                key={choice.value}
                type="button"
                onClick={() => setRoleFilter(choice.value)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                  roleFilter === choice.value
                    ? 'bg-brand text-white shadow-brand'
                    : 'bg-chip text-muted hover:text-ink'
                }`}
              >
                {choice.label}
                {isUnknown ? '' : ` (${choice.count})`}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lista de contas */}
      <section ref={accountListRef} className="scroll-mt-24 space-y-2.5">
        {loadedAccounts.hasFailed && (
          <ErrorState
            title="Não deu para carregar os cadastros"
            onRetry={() => void reloadAccounts()}
          />
        )}
        {isUnknown && !loadedAccounts.hasFailed && <LoadingState rowCount={5} />}
        {!isUnknown &&
          showsListTools &&
          visibleAccounts.length === 0 &&
          (hasActiveFilter ? (
            <EmptyState
              icon="search"
              title="Nenhuma conta com esses filtros"
              action={{ label: 'Limpar filtros', onClick: clearFilters }}
            >
              Confira o nome, o @apelido ou o final do CPF.
            </EmptyState>
          ) : (
            <EmptyState
              icon="accounts"
              title="Nenhum cadastro ainda"
              action={{
                label: isAdmin ? 'Nova conta' : 'Novo aluno',
                onClick: () => setIsCreating(true),
              }}
            >
              As contas criadas aparecem aqui.
            </EmptyState>
          ))}
        {visibleAccounts.map((account) => (
          <AccountRow
            key={account.id}
            account={account}
            isAdmin={isAdmin}
            isSelf={account.id === user?.userId}
            onUpdated={handleAccountUpdated}
            onFeedback={(message) => showBanner(message)}
            onTemporaryPasswordIssued={(target, temporaryPassword) => {
              setErrorMessage(null);
              setBanner(null);
              oneTimePassword.show({
                headline: `Senha de ${target.name} redefinida`,
                username: target.username,
                temporaryPassword,
                copyLabel: 'Copiar acesso',
              });
            }}
            onError={showError}
          />
        ))}
      </section>
    </div>
  );

  if (embedded) return bodyContent;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-sand">
      {/* Barra superior */}
      <header className="safe-top sticky top-0 z-30 border-b border-white/10 bg-inverse pb-3.5 text-on-inverse shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-display text-lg font-extrabold tracking-[0.18em] text-brand">
              RITMO
            </span>
            <span className="hidden items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-extrabold text-on-inverse sm:inline-flex">
              <NavIcon name={isAdmin ? 'shield' : 'reception'} className="h-3.5 w-3.5" />
              <span>{isAdmin ? 'Administração' : 'Recepção'}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {linkedProfiles.map((p) => (
              <button
                key={p.role}
                type="button"
                disabled={switching}
                onClick={() => void handleSwitch(p.role)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-3 min-h-[44px] text-[13px] font-extrabold text-on-inverse transition hover:bg-white/15 active:scale-95 disabled:opacity-50"
              >
                <NavIcon name="switch" className="h-3.5 w-3.5" />
                <span>{roleLabel(p.role)}</span>
              </button>
            ))}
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
              onClick={() => {
                dismissOneTimePassword();
                void logout();
              }}
              className="shrink-0 rounded-full bg-white/10 px-3.5 min-h-[44px] text-[13px] font-bold text-on-inverse transition hover:bg-white/15 active:scale-95"
            >
              Sair
            </button>
          </div>
        </div>
      </header>

      {/* Cabeçalho da página */}
      <div className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-3 px-4 py-5 sm:px-6 sm:py-6 md:px-8">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-muted2">
              {isAdmin
                ? 'Gestão completa da plataforma'
                : 'Cadastro de alunos e suporte operacional'}
            </p>
            <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
              {isAdmin ? 'Contas & Sistema' : 'Recepção'}
            </h1>
          </div>
          {/* no primeiro acesso, quem chama para o cadastro é o guia */}
          {(!firstSteps.pendingSteps || isCreating) && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                dismissOneTimePassword();
                setIsCreating((open) => !open);
              }}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-extrabold text-white shadow-brand transition active:scale-[0.99]"
            >
              {isCreating ? 'Fechar formulário' : isAdmin ? 'Nova conta' : 'Novo aluno'}
            </button>
          )}
        </div>
      </div>

      <main>{bodyContent}</main>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: 'done' | 'skip';
}) {
  const toneClass = tone === 'done' ? 'text-done' : tone === 'skip' ? 'text-skip' : 'text-ink';
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-3.5">
      <div className="flex items-baseline gap-1.5">
        <p className={`font-display text-2xl font-extrabold ${toneClass}`}>{value}</p>
        {sub && <span className="text-xs font-bold text-muted2">{sub}</span>}
      </div>
      <p className="mt-0.5 text-xs font-bold text-muted2">{label}</p>
    </div>
  );
}

function AccountRow({
  account,
  isAdmin,
  isSelf,
  onUpdated,
  onFeedback,
  onTemporaryPasswordIssued,
  onError,
}: {
  account: UserSummary;
  isAdmin: boolean;
  isSelf: boolean;
  onUpdated: (updated: UserSummary) => void;
  onFeedback: (message: string) => void;
  onTemporaryPasswordIssued: (target: UserSummary, temporaryPassword: string) => void;
  onError: (message: string | null) => void;
}) {
  const [action, setAction] = useState<null | 'edit' | 'reset' | 'toggle'>(null);
  const [busy, setBusy] = useState(false);
  const [rowError, setRowError] = useState<string | null>(null);

  const reportRowError = (message: string | null) => {
    setRowError(message);
    onError(message);
  };

  const canEdit = isAdmin || account.role === 'TRAINEE';
  const canReset =
    !isSelf && (isAdmin || account.role === 'TRAINEE' || account.role === 'PERSONAL');
  const canDeactivate =
    account.active &&
    !isSelf &&
    (isAdmin || account.role === 'TRAINEE' || account.role === 'PERSONAL');
  const canReactivate = !account.active && (isAdmin || account.role === 'TRAINEE');

  async function confirmToggle() {
    setBusy(true);
    reportRowError(null);
    try {
      const nextActive = !account.active;
      const updated = await usersApi.setActive(account.id, nextActive);
      onUpdated(updated);
      setAction(null);
      if (!nextActive && account.role === 'PERSONAL') {
        onFeedback(
          `Personal ${account.name} desativado. Acesso revogado e vínculos encerrados automaticamente (treinos dos alunos preservados).`,
        );
      } else {
        onFeedback(
          nextActive
            ? `Conta de ${account.name} reativada!`
            : `Conta de ${account.name} desativada e acesso revogado imediatamente.`,
        );
      }
    } catch (error) {
      reportRowError(describeError(error, 'Não foi possível alterar o status da conta.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border border-line bg-card p-4 transition ${
        !account.active ? 'opacity-80' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <TraineeAvatar name={account.name} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="break-words text-sm font-extrabold text-ink">{account.name}</p>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${roleBadgeStyle(
                account.role,
              )}`}
            >
              {roleLabel(account.role)}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                account.active ? 'bg-done-bg text-done-ink' : 'bg-skip-bg text-skip'
              }`}
            >
              {account.active ? 'Ativo' : 'Desativado'}
            </span>
            {account.mustChangePassword && (
              <span className="rounded-full bg-gold-bg px-2 py-0.5 text-xs font-extrabold text-gold">
                Trocar senha
              </span>
            )}
            {isSelf && (
              <span className="rounded-full bg-chip px-2 py-0.5 text-xs font-extrabold text-muted">
                Você
              </span>
            )}
          </div>
          <p className="mt-0.5 select-text truncate text-xs font-bold text-muted2">
            @{account.username} · CPF {account.cpfMasked ?? 'não cadastrado'}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                reportRowError(null);
                setAction((prev) => (prev === 'edit' ? null : 'edit'));
              }}
              className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-extrabold text-ink hover:border-brand"
            >
              Editar
            </button>
          )}
          {canReset && (
            <button
              type="button"
              onClick={() => {
                reportRowError(null);
                setAction((prev) => (prev === 'reset' ? null : 'reset'));
              }}
              className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-extrabold text-ink hover:border-brand"
            >
              Senha
            </button>
          )}
          {canDeactivate && (
            <button
              type="button"
              onClick={() => {
                reportRowError(null);
                setAction((prev) => (prev === 'toggle' ? null : 'toggle'));
              }}
              className="rounded-xl border border-line bg-paper px-3 py-1.5 text-xs font-extrabold text-skip hover:border-skip"
            >
              Desativar
            </button>
          )}
          {canReactivate && (
            <button
              type="button"
              onClick={() => {
                reportRowError(null);
                setAction((prev) => (prev === 'toggle' ? null : 'toggle'));
              }}
              className="rounded-xl border border-done bg-done-bg px-3 py-1.5 text-xs font-extrabold text-done-ink"
            >
              Reativar
            </button>
          )}
          {!account.active && !canReactivate && !isAdmin && account.role === 'PERSONAL' && (
            <span className="text-xs font-bold text-muted2">Reativação via Admin</span>
          )}
        </div>
      </div>

      {action === 'edit' && (
        <div className="mt-3 rounded-2xl border border-line bg-paper p-3.5">
          <EditAccountForm
            account={account}
            onCancel={() => setAction(null)}
            onSaved={(updated) => {
              setAction(null);
              onUpdated(updated);
              onFeedback(`Cadastro de ${updated.name} atualizado.`);
            }}
          />
        </div>
      )}

      {action === 'reset' && (
        <div className="mt-3 rounded-2xl border border-line bg-paper p-3.5">
          <ResetPasswordForm
            account={account}
            onCancel={() => setAction(null)}
            onReset={(updated, temporaryPassword) => {
              setAction(null);
              onUpdated(updated);
              onTemporaryPasswordIssued(updated, temporaryPassword);
            }}
          />
        </div>
      )}

      {action === 'toggle' && (
        <div className="mt-3 space-y-2 rounded-2xl border border-line bg-paper p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-ink">
              {account.active
                ? account.role === 'PERSONAL'
                  ? `Desativar o personal ${account.name}? O acesso será revogado imediatamente e todos os vínculos ativos com alunos serão encerrados (os treinos dos alunos são preservados).`
                  : `Desativar ${account.name}? O acesso ao app é bloqueado imediatamente, mantendo histórico e treinos preservados.`
                : `Reativar a conta de ${account.name}?`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRowError(null);
                  setAction(null);
                }}
                className="rounded-xl border border-line px-3 py-1.5 text-xs font-extrabold text-muted"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void confirmToggle()}
                className="rounded-xl bg-brand px-4 py-1.5 text-xs font-extrabold text-white disabled:opacity-60"
              >
                {busy ? 'Aguarde…' : account.active ? 'Sim, desativar' : 'Sim, reativar'}
              </button>
            </div>
          </div>
          {rowError && (
            <p role="alert" className="text-xs font-semibold text-brand-ink">
              {rowError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
