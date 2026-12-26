import { describe, expect, it } from 'vitest';
import { buildAccessLogsQueryString } from '../api/endpoints';
import {
  buildAdminTabSearch,
  describeAccessEvent,
  formatAuditLogForDisplay,
  formatLatencyMs,
  formatShortBrDay,
  formatUptime,
  parseAdminTab,
  resolvePeriodFromIso,
} from './formatters';

describe('admin formatters & query builder', () => {
  it('resolve e serializa a aba do admin na URL mantendo parâmetros existentes', () => {
    expect(parseAdminTab('audit')).toBe('audit');
    expect(parseAdminTab(' ACCOUNTS ')).toBe('accounts');
    expect(parseAdminTab('performance')).toBe('performance');
    expect(parseAdminTab('invalida')).toBe('overview');
    expect(parseAdminTab(null)).toBe('overview');

    expect(buildAdminTabSearch('', 'audit')).toBe('?tab=audit');
    expect(buildAdminTabSearch('?tab=overview&foo=1', 'accounts')).toBe(
      '?tab=accounts&foo=1',
    );
  });

  it('formata uptime de forma legível para segundos, minutos, horas e dias', () => {
    expect(formatUptime(42)).toBe('42s');
    expect(formatUptime(125)).toBe('2m 5s');
    expect(formatUptime(7_500)).toBe('2h 5m');
    expect(formatUptime(2 * 86_400 + 3 * 3_600)).toBe('2d 3h');
  });

  it('formata latência em ms e segundos acima de 1000ms', () => {
    expect(formatLatencyMs(38.4)).toBe('38 ms');
    expect(formatLatencyMs(1250)).toBe('1.25 s');
    expect(formatLatencyMs(-5)).toBe('0 ms');
  });

  it('descreve eventos conhecidos em linguagem de negócio pt-BR e faz fallback seguro', () => {
    expect(describeAccessEvent('auth.login.locked')).toMatchObject({
      label: 'Acesso bloqueado temporariamente',
      tone: 'brand',
    });
    expect(describeAccessEvent('auth.login.success').tone).toBe('done');
    expect(describeAccessEvent('evento.futuro')).toEqual({
      value: 'evento.futuro',
      label: 'Atividade registrada',
      tone: 'neutral',
    });
  });

  it('oculta IP, rota técnica, método, status e requestId para admin de academia e exibe apenas para plataforma', () => {
    const rawLog = {
      id: 'log-1',
      event: 'auth.login.failure',
      eventLabel: 'Tentativa de login recusada',
      summary: 'Tentativa de login recusada para Ana Paula (@ana.paula).',
      detail: 'Credenciais incorretas',
      identifierMasked: '***.111.222-**',
      ip: '198.51.100.10',
      method: 'POST',
      path: '/api/auth/login',
      statusCode: 401,
      reason: 'invalid_credentials',
      requestId: 'req-abc123',
      durationMs: 18,
      createdAt: '2026-12-25T15:00:00.000Z',
      user: { id: 'u1', name: 'Ana Paula', username: 'ana.paula', role: 'TRAINEE' as const },
      actor: null,
    };

    const academyView = formatAuditLogForDisplay(rawLog, 'academy');
    expect(academyView.showTechnicalDetails).toBe(false);
    expect(academyView.technicalMeta).toBeNull();
    expect(academyView.label).toBe('Tentativa de login recusada');
    expect(academyView.summary).toContain('Ana Paula');
    expect(academyView.detail).toBe('Credenciais incorretas');

    const platformView = formatAuditLogForDisplay(rawLog, 'platform');
    expect(platformView.showTechnicalDetails).toBe(true);
    expect(platformView.technicalMeta).toMatchObject({
      ip: '198.51.100.10',
      routeLine: 'POST /api/auth/login · 401',
      durationLabel: '18 ms',
      requestId: 'req-abc123',
      rawReason: 'invalid_credentials',
    });
  });

  it('resolve períodos rápidos e monta query string de AccessLog sem campos vazios', () => {
    const fixedNow = Date.parse('2026-11-27T12:00:00.000Z');
    expect(resolvePeriodFromIso('24h', fixedNow)).toBe('2026-11-26T12:00:00.000Z');
    expect(resolvePeriodFromIso('7d', fixedNow)).toBe('2026-11-20T12:00:00.000Z');
    expect(resolvePeriodFromIso('all', fixedNow)).toBeUndefined();
    expect(formatShortBrDay('2026-11-27')).toBe('27/11');

    expect(
      buildAccessLogsQueryString({
        event: 'auth.login.failure',
        ip: ' 10.0.0.1 ',
        search: '',
        limit: 25,
        offset: 50,
      }),
    ).toBe('?event=auth.login.failure&ip=10.0.0.1&limit=25&offset=50');
    expect(buildAccessLogsQueryString({})).toBe('');
  });
});
