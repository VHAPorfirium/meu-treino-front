'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminAccessLogItem, AdminAuditScope } from '@/lib/types';
import { adminApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import {
  ACCESS_EVENT_OPTIONS,
  formatAuditLogForDisplay,
  isPlatformAuditScope,
  resolvePeriodFromIso,
  type EventTone,
} from '@/lib/admin/formatters';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';

type PeriodKey = '24h' | '7d' | '30d' | 'all';

const PAGE_SIZE = 30;

function eventBadgeClasses(tone: EventTone): string {
  switch (tone) {
    case 'done':
      return 'bg-done-bg text-done-ink';
    case 'brand':
      return 'bg-brand/10 text-brand-ink';
    case 'skip':
      return 'bg-skip-bg text-skip';
    case 'neutral':
      return 'bg-chip text-muted';
  }
}

function formatDateTimeBr(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminAuditLogsTab({
  initialScope = 'academy',
  initialIpFilter = '',
  refreshSignal = 0,
  onClearInitialIp,
}: {
  initialScope?: AdminAuditScope;
  initialIpFilter?: string;
  refreshSignal?: number;
  onClearInitialIp?: () => void;
}) {
  const [auditScope, setAuditScope] = useState<AdminAuditScope>(initialScope);
  const canViewTechnical = isPlatformAuditScope(auditScope);

  const [eventFilter, setEventFilter] = useState('');
  const [period, setPeriod] = useState<PeriodKey>('7d');
  const [ipFilter, setIpFilter] = useState(canViewTechnical ? initialIpFilter : '');
  const [searchFilter, setSearchFilter] = useState('');
  const [appliedIp, setAppliedIp] = useState(canViewTechnical ? initialIpFilter : '');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [offset, setOffset] = useState(0);

  const [items, setItems] = useState<AdminAccessLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [hasLoadFailed, setHasLoadFailed] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    setAuditScope(initialScope);
  }, [initialScope]);

  useEffect(() => {
    if (canViewTechnical && initialIpFilter) {
      setIpFilter(initialIpFilter);
      setAppliedIp(initialIpFilter);
      setOffset(0);
    }
  }, [canViewTechnical, initialIpFilter]);

  const loadLogs = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setHasLoadFailed(false);
    try {
      // Calcula o timestamp de corte DENTRO do efeito — nunca no corpo do render
      // (evita nova string a cada render e loop infinito de requisições).
      const fromIso = resolvePeriodFromIso(period);
      const page = await adminApi.accessLogs({
        event: eventFilter || undefined,
        ip: canViewTechnical ? appliedIp || undefined : undefined,
        search: appliedSearch || undefined,
        from: fromIso,
        limit: PAGE_SIZE,
        offset,
      });
      if (seq !== requestSeqRef.current) return;
      if (page.scope) setAuditScope(page.scope);
      setItems(page.items);
      setTotal(page.total);
    } catch {
      if (seq === requestSeqRef.current) setHasLoadFailed(true);
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [eventFilter, canViewTechnical, appliedIp, appliedSearch, period, offset]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs, refreshSignal]);

  function applyTextFilters() {
    setOffset(0);
    setAppliedIp(canViewTechnical ? ipFilter.trim() : '');
    setAppliedSearch(searchFilter.trim());
  }

  function clearFilters() {
    setEventFilter('');
    setPeriod('7d');
    setIpFilter('');
    setSearchFilter('');
    setAppliedIp('');
    setAppliedSearch('');
    setOffset(0);
    onClearInitialIp?.();
  }

  async function handleExportCsv() {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      await adminApi.downloadAccessLogsCsv({
        event: eventFilter || undefined,
        ip: canViewTechnical ? ipFilter.trim() || undefined : undefined,
        search: searchFilter.trim() || undefined,
        from: resolvePeriodFromIso(period),
      });
    } catch (err) {
      setExportError(
        err instanceof ApiError
          ? err.message
          : 'Não foi possível exportar o CSV de auditoria.',
      );
    } finally {
      setExporting(false);
    }
  }

  const showingFrom = total === 0 ? 0 : offset + 1;
  const showingTo = Math.min(total, offset + items.length);

  return (
    <div className="space-y-4">
      {/* Filtros e exportação */}
      <section className="space-y-3 rounded-2xl border border-line bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted2">
              {canViewTechnical
                ? 'Auditoria da plataforma (retenção 90 dias)'
                : 'Histórico de atividades da academia (retenção 90 dias)'}
            </p>
            <h2 className="font-display text-lg font-extrabold text-ink">
              {canViewTechnical
                ? 'Logs de acesso e eventos de segurança'
                : 'Acessos, contas e vínculos registrados'}
            </h2>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-inverse px-3.5 py-2 text-xs font-extrabold text-on-inverse transition hover:opacity-90 active:scale-95 disabled:opacity-60"
          >
            {exporting ? 'Exportando…' : 'Exportar CSV'}
          </button>
        </div>

        <div
          className={`grid gap-2.5 sm:grid-cols-2 ${
            canViewTechnical ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          <select
            aria-label="Filtrar por tipo de atividade"
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setOffset(0);
            }}
            className="w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-semibold text-ink focus:border-brand focus:outline-none"
          >
            <option value="">Todas as atividades</option>
            {ACCESS_EVENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {canViewTechnical ? `${opt.label} (${opt.value})` : opt.label}
              </option>
            ))}
          </select>

          {canViewTechnical && (
            <input
              value={ipFilter}
              onChange={(e) => setIpFilter(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyTextFilters()}
              placeholder="IP exato (ex.: 198.51.100.1)"
              className="w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
            />
          )}

          <input
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyTextFilters()}
            placeholder={
              canViewTechnical
                ? 'Buscar @apelido, rota, motivo, requestId…'
                : 'Buscar por nome ou @apelido…'
            }
            className="w-full rounded-xl border border-line bg-paper px-3 py-2.5 text-sm font-semibold text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={applyTextFilters}
              className="flex-1 rounded-xl bg-brand px-3 py-2.5 text-xs font-extrabold text-white shadow-brand"
            >
              Filtrar
            </button>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl border border-line bg-paper px-3 py-2.5 text-xs font-extrabold text-muted hover:text-ink"
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { value: '24h', label: '24h' },
                { value: '7d', label: '7 dias' },
                { value: '30d', label: '30 dias' },
                { value: 'all', label: 'Tudo (90d)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setPeriod(opt.value);
                  setOffset(0);
                }}
                className={`rounded-full px-3 py-1 text-xs font-extrabold transition ${
                  period === opt.value
                    ? 'bg-brand text-white shadow-brand'
                    : 'bg-chip text-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {!loading && total > 0 && (
            <p className="text-xs font-bold text-muted2">
              Mostrando {showingFrom} a {showingTo} de {total} registro{total > 1 ? 's' : ''}
            </p>
          )}
        </div>
      </section>

      {exportError && (
        <Notice tone="error" onDismiss={() => setExportError(null)}>
          {exportError}
        </Notice>
      )}

      {loading && <LoadingState rowCount={5} />}

      {!loading && hasLoadFailed && (
        <ErrorState title="Não deu para carregar a auditoria" onRetry={() => void loadLogs()} />
      )}

      {!loading && !hasLoadFailed && items.length === 0 && (
        <EmptyState
          icon="search"
          title="Nenhuma atividade com esses filtros"
          action={{ label: 'Limpar filtros', onClick: clearFilters }}
        >
          Escolha um período maior ou outro tipo de atividade.
        </EmptyState>
      )}

      {/* Lista responsiva */}
      {!loading && !hasLoadFailed && items.length > 0 && (
        <section className="space-y-2">
          {items.map((log) => {
            const view = formatAuditLogForDisplay(log, auditScope);

            return (
              <article
                key={log.id}
                className="rounded-2xl border border-line bg-card p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${eventBadgeClasses(
                        view.tone,
                      )}`}
                    >
                      {view.label}
                    </span>
                    <span className="select-text break-all text-xs font-extrabold text-ink">
                      {view.targetLabel}
                    </span>
                    {view.actorLabel && (
                      <span className="select-text rounded-full bg-chip px-2 py-0.5 text-xs font-bold text-muted">
                        {view.actorLabel}
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-xs font-bold text-muted2">
                    {formatDateTimeBr(log.createdAt)}
                  </span>
                </div>

                <p className="mt-2 text-xs font-semibold text-ink">{view.summary}</p>

                {view.detail && (
                  <p className="mt-1 text-xs font-semibold text-muted">
                    Detalhe: <span className="text-ink">{view.detail}</span>
                  </p>
                )}

                {view.showTechnicalDetails && view.technicalMeta && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line/70 pt-2 text-xs font-semibold text-muted2">
                    {view.technicalMeta.ip && (
                      <span className="select-text break-all font-mono">
                        IP {view.technicalMeta.ip}
                      </span>
                    )}
                    {view.technicalMeta.routeLine && (
                      <span className="select-text break-all font-mono">
                        {view.technicalMeta.routeLine}
                      </span>
                    )}
                    {view.technicalMeta.durationLabel && (
                      <span>{view.technicalMeta.durationLabel}</span>
                    )}
                    {view.technicalMeta.requestId && (
                      <span
                        title={view.technicalMeta.requestId}
                        className="select-text font-mono text-xs"
                      >
                        req:{view.technicalMeta.requestId.slice(0, 12)}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Paginação */}
      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_SIZE))}
            className="rounded-xl border border-line bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="text-xs font-bold text-muted2">
            Página {Math.floor(offset / PAGE_SIZE) + 1} de{' '}
            {Math.max(1, Math.ceil(total / PAGE_SIZE))}
          </span>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => setOffset((prev) => prev + PAGE_SIZE)}
            className="rounded-xl border border-line bg-paper px-3.5 py-1.5 text-xs font-extrabold text-ink disabled:opacity-40"
          >
            Próxima
          </button>
        </div>
      )}
    </div>
  );
}
