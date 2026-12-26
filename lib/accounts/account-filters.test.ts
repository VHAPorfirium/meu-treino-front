import { describe, expect, it } from 'vitest';
import type { UserSummary } from '@/lib/types';
import { computeAccountFilterSummary } from './account-filters';

const SAMPLE_ACCOUNTS: UserSummary[] = [
  {
    id: '1',
    name: 'Admin Principal',
    username: 'admin',
    role: 'ADMIN',
    active: true,
    mustChangePassword: false,
    cpfMasked: '***.111.222-**',
  },
  {
    id: '2',
    name: 'Maria Silva',
    username: 'maria.silva',
    role: 'TRAINEE',
    active: true,
    mustChangePassword: false,
    cpfMasked: '***.333.444-**',
  },
  {
    id: '3',
    name: 'João Silva',
    username: 'joao.personal',
    role: 'PERSONAL',
    active: true,
    mustChangePassword: false,
    cpfMasked: '***.555.666-**',
  },
  {
    id: '4',
    name: 'Carla Silva',
    username: 'carla.silva',
    role: 'TRAINEE',
    active: false,
    mustChangePassword: true,
    cpfMasked: '***.777.888-**',
  },
  {
    id: '5',
    name: 'Portaria Central',
    username: 'portaria',
    role: 'RECEPTION',
    active: true,
    mustChangePassword: false,
    cpfMasked: '***.999.000-**',
  },
];

describe('computeAccountFilterSummary', () => {
  it('retorna todos os contadores completos quando não há filtro ativo', () => {
    const summary = computeAccountFilterSummary(SAMPLE_ACCOUNTS, {
      searchText: '',
      statusFilter: 'all',
      roleFilter: 'ALL',
    });

    expect(summary.hasActiveFilter).toBe(false);
    expect(summary.totalAll).toBe(5);
    expect(summary.kpis).toEqual({
      visible: 5,
      active: 4,
      inactive: 1,
      activePersonal: 1,
      activeTrainee: 1,
    });
    expect(summary.roleCounts).toEqual({
      ALL: 5,
      ADMIN: 1,
      RECEPTION: 1,
      PERSONAL: 1,
      TRAINEE: 2,
    });
  });

  it('atualiza KPIs e contadores de perfil conforme o termo buscado (inclusive com @ e espaços extras)', () => {
    const summary = computeAccountFilterSummary(SAMPLE_ACCOUNTS, {
      searchText: '  Silva  ',
      statusFilter: 'all',
      roleFilter: 'ALL',
    });

    expect(summary.hasActiveFilter).toBe(true);
    expect(summary.visibleAccounts.map((a) => a.id)).toEqual(['2', '3', '4']);
    expect(summary.kpis).toEqual({
      visible: 3,
      active: 2,
      inactive: 1,
      activePersonal: 1,
      activeTrainee: 1,
    });
    expect(summary.roleCounts).toEqual({
      ALL: 3,
      ADMIN: 0,
      RECEPTION: 0,
      PERSONAL: 1,
      TRAINEE: 2,
    });

    // Busca com @ no começo casa apelido
    const byHandle = computeAccountFilterSummary(SAMPLE_ACCOUNTS, {
      searchText: '@joao.personal',
      statusFilter: 'all',
      roleFilter: 'ALL',
    });
    expect(byHandle.kpis.visible).toBe(1);
    expect(byHandle.roleCounts.PERSONAL).toBe(1);
    expect(byHandle.roleCounts.TRAINEE).toBe(0);
  });

  it('mantém KPIs iguais ao conjunto visível ao combinar busca, status e perfil', () => {
    const summary = computeAccountFilterSummary(SAMPLE_ACCOUNTS, {
      searchText: 'silva',
      statusFilter: 'active',
      roleFilter: 'TRAINEE',
    });

    expect(summary.visibleAccounts.map((a) => a.id)).toEqual(['2']);
    expect(summary.kpis).toEqual({
      visible: 1,
      active: 1,
      inactive: 0,
      activePersonal: 0,
      activeTrainee: 1,
    });
    // Contadores por perfil refletem busca + status para permitir trocar de aba sabendo quantos há
    expect(summary.roleCounts).toEqual({
      ALL: 2,
      ADMIN: 0,
      RECEPTION: 0,
      PERSONAL: 1,
      TRAINEE: 1,
    });
  });
});
