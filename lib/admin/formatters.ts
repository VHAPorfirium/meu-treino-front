import type { AdminAccessLogItem, AdminAuditScope } from '../types';

export type AdminTab = 'overview' | 'performance' | 'audit' | 'accounts';

export const ADMIN_TABS: readonly AdminTab[] = [
  'overview',
  'performance',
  'audit',
  'accounts',
];

const ADMIN_TAB_SET = new Set<string>(ADMIN_TABS);

export function parseAdminTab(raw: string | null | undefined): AdminTab {
  const normalized = raw?.trim().toLowerCase();
  if (normalized && ADMIN_TAB_SET.has(normalized)) {
    return normalized as AdminTab;
  }
  return 'overview';
}

export function buildAdminTabSearch(
  currentSearch: string,
  tab: AdminTab,
): string {
  const params = new URLSearchParams(currentSearch);
  params.set('tab', tab);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export type EventTone = 'done' | 'brand' | 'skip' | 'neutral';

export interface AccessEventMeta {
  value: string;
  label: string;
  tone: EventTone;
}

export const ACCESS_EVENT_OPTIONS: AccessEventMeta[] = [
  { value: 'auth.login.success', label: 'Login realizado', tone: 'done' },
  { value: 'auth.login.failure', label: 'Tentativa de login recusada', tone: 'skip' },
  { value: 'auth.login.locked', label: 'Acesso bloqueado temporariamente', tone: 'brand' },
  { value: 'auth.logout', label: 'Saída do sistema', tone: 'neutral' },
  {
    value: 'auth.unauthorized',
    label: 'Sessão expirada ou não autenticada',
    tone: 'skip',
  },
  { value: 'authz.denied', label: 'Ação bloqueada por permissão', tone: 'brand' },
  { value: 'ratelimit.exceeded', label: 'Excesso de tentativas', tone: 'brand' },
  { value: 'auth.profile.switched', label: 'Troca de perfil', tone: 'neutral' },
  { value: 'auth.password.changed', label: 'Senha alterada pelo usuário', tone: 'done' },
  { value: 'auth.password.reset', label: 'Senha temporária redefinida', tone: 'skip' },
  { value: 'auth.account.created', label: 'Conta criada', tone: 'done' },
  { value: 'auth.account.updated', label: 'Cadastro atualizado', tone: 'neutral' },
  { value: 'auth.account.deactivated', label: 'Conta desativada', tone: 'skip' },
  { value: 'auth.account.reactivated', label: 'Conta reativada', tone: 'done' },
  { value: 'link.requested', label: 'Convite de vínculo enviado', tone: 'neutral' },
  { value: 'link.accepted', label: 'Vínculo aceito pelo aluno', tone: 'done' },
  { value: 'link.rejected', label: 'Convite de vínculo recusado', tone: 'neutral' },
  { value: 'link.ended', label: 'Vínculo encerrado', tone: 'skip' },
];

const EVENT_MAP = new Map<string, AccessEventMeta>(
  ACCESS_EVENT_OPTIONS.map((item) => [item.value, item]),
);

export function describeAccessEvent(event: string): AccessEventMeta {
  return (
    EVENT_MAP.get(event) ?? {
      value: event,
      label: 'Atividade registrada',
      tone: 'neutral',
    }
  );
}

export function isPlatformAuditScope(scope?: AdminAuditScope | null): boolean {
  return scope === 'platform';
}

export interface AuditLogDisplayModel {
  label: string;
  tone: EventTone;
  targetLabel: string;
  actorLabel: string | null;
  summary: string;
  detail: string | null;
  showTechnicalDetails: boolean;
  technicalMeta: {
    ip?: string;
    routeLine?: string;
    durationLabel?: string;
    requestId?: string;
    rawReason?: string;
  } | null;
}

/**
 * Monta o modelo de exibição de um registro de auditoria respeitando o papel:
 *  - Admin de academia (`academy`): linguagem de negócio pura, sem IP, rota técnica,
 *    método HTTP, statusCode, latência ou requestId.
 *  - Admin da plataforma (`platform`): inclui metadados técnicos adicionais.
 */
export function formatAuditLogForDisplay(
  log: AdminAccessLogItem,
  scope: AdminAuditScope = 'academy',
): AuditLogDisplayModel {
  const meta = describeAccessEvent(log.event);
  const label = log.eventLabel || meta.label;
  const targetLabel = log.user
    ? `${log.user.name} (@${log.user.username})`
    : log.identifierMasked ?? 'Conta não identificada';
  const actorLabel = log.actor
    ? `por ${log.actor.name} (@${log.actor.username})`
    : null;
  const summary =
    log.summary ||
    (log.user ? `${label} envolvendo ${targetLabel}.` : `${label}.`);
  const detail = log.detail ?? null;

  if (!isPlatformAuditScope(scope)) {
    return {
      label,
      tone: meta.tone,
      targetLabel,
      actorLabel,
      summary,
      detail,
      showTechnicalDetails: false,
      technicalMeta: null,
    };
  }

  const routeParts = [log.method, log.path].filter(Boolean).join(' ');
  const routeLine = routeParts
    ? `${routeParts}${log.statusCode ? ` · ${log.statusCode}` : ''}`
    : undefined;

  return {
    label,
    tone: meta.tone,
    targetLabel,
    actorLabel,
    summary,
    detail,
    showTechnicalDetails: true,
    technicalMeta: {
      ip: log.ip || undefined,
      routeLine,
      durationLabel:
        log.durationMs != null ? formatLatencyMs(log.durationMs) : undefined,
      requestId: log.requestId || undefined,
      rawReason: log.reason || undefined,
    },
  };
}

/** Formata duração em segundos como "3d 4h", "2h 15m" ou "12m 8s". */
export function formatUptime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const days = Math.floor(safe / 86_400);
  const hours = Math.floor((safe % 86_400) / 3_600);
  const mins = Math.floor((safe % 3_600) / 60);
  const secs = safe % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

/** Formata milissegundos de forma enxuta ("42 ms" ou "1.25 s"). */
export function formatLatencyMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0 ms';
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)} s`;
  return `${Math.round(ms)} ms`;
}

/** Converte intervalo rápido ('24h' | '7d' | '30d' | 'all') para data ISO `from`. */
export function resolvePeriodFromIso(
  period: '24h' | '7d' | '30d' | 'all',
  nowMs = Date.now(),
): string | undefined {
  if (period === 'all') return undefined;
  const hours = period === '24h' ? 24 : period === '7d' ? 24 * 7 : 24 * 30;
  return new Date(nowMs - hours * 60 * 60 * 1000).toISOString();
}

/** Formata 'YYYY-MM-DD' como '27/11'. */
export function formatShortBrDay(dayKey: string): string {
  const parts = dayKey.split('-');
  if (parts.length !== 3) return dayKey;
  return `${parts[2]}/${parts[1]}`;
}
