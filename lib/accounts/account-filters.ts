import type { Role, UserSummary } from '@/lib/types';

export type AccountStatusFilter = 'all' | 'active' | 'inactive';
export type AccountRoleFilter = Role | 'ALL';

export interface AccountFilterCriteria {
  searchText: string;
  statusFilter: AccountStatusFilter;
  roleFilter: AccountRoleFilter;
}

export interface AccountFilterSummary {
  visibleAccounts: UserSummary[];
  hasActiveFilter: boolean;
  totalAll: number;
  /** Contagem por perfil já filtrada pela busca e pelo status atual. */
  roleCounts: {
    ALL: number;
    ADMIN: number;
    RECEPTION: number;
    PERSONAL: number;
    TRAINEE: number;
  };
  /** KPIs calculados exatamente sobre o conjunto visível (acompanham busca e filtros). */
  kpis: {
    visible: number;
    active: number;
    inactive: number;
    activePersonal: number;
    activeTrainee: number;
  };
}

function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

function matchesSearch(account: UserSummary, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const queryWithoutAt = normalizedQuery.replace(/^@+/, '');
  const digitsOnly = normalizedQuery.replace(/\D/g, '');

  if (account.name.toLocaleLowerCase('pt-BR').includes(normalizedQuery)) return true;
  if (
    queryWithoutAt &&
    account.username.toLocaleLowerCase('pt-BR').includes(queryWithoutAt)
  ) {
    return true;
  }
  if (account.cpfMasked) {
    if (account.cpfMasked.toLocaleLowerCase('pt-BR').includes(normalizedQuery)) {
      return true;
    }
    if (digitsOnly) {
      const maskedDigits = account.cpfMasked.replace(/\D/g, '');
      if (maskedDigits.includes(digitsOnly)) return true;
    }
  }
  return false;
}

function matchesStatus(
  account: UserSummary,
  statusFilter: AccountStatusFilter,
): boolean {
  if (statusFilter === 'active') return account.active;
  if (statusFilter === 'inactive') return !account.active;
  return true;
}

/**
 * Filtra contas e recalcula todos os contadores (KPIs e pílulas de perfil)
 * acompanhando a busca e os filtros ativos.
 */
export function computeAccountFilterSummary(
  accounts: UserSummary[],
  criteria: AccountFilterCriteria,
): AccountFilterSummary {
  const normalizedQuery = normalizeQuery(criteria.searchText);
  const bySearchAndStatus = accounts.filter(
    (acc) =>
      matchesStatus(acc, criteria.statusFilter) &&
      matchesSearch(acc, normalizedQuery),
  );

  const roleCounts = {
    ALL: bySearchAndStatus.length,
    ADMIN: 0,
    RECEPTION: 0,
    PERSONAL: 0,
    TRAINEE: 0,
  };
  for (const acc of bySearchAndStatus) {
    roleCounts[acc.role] += 1;
  }

  const visibleAccounts =
    criteria.roleFilter === 'ALL'
      ? bySearchAndStatus
      : bySearchAndStatus.filter((acc) => acc.role === criteria.roleFilter);

  let active = 0;
  let activePersonal = 0;
  let activeTrainee = 0;
  for (const acc of visibleAccounts) {
    if (acc.active) {
      active += 1;
      if (acc.role === 'PERSONAL') activePersonal += 1;
      if (acc.role === 'TRAINEE') activeTrainee += 1;
    }
  }

  return {
    visibleAccounts,
    hasActiveFilter:
      Boolean(normalizedQuery) ||
      criteria.statusFilter !== 'all' ||
      criteria.roleFilter !== 'ALL',
    totalAll: accounts.length,
    roleCounts,
    kpis: {
      visible: visibleAccounts.length,
      active,
      inactive: visibleAccounts.length - active,
      activePersonal,
      activeTrainee,
    },
  };
}
