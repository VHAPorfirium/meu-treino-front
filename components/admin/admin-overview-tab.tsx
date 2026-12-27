'use client';

import { useState } from 'react';
import type { AdminOverview } from '@/lib/types';
import { formatShortBrDay } from '@/lib/admin/formatters';
import { describeDiskAlert } from '@/lib/admin/storage-usage';
import { NavIcon } from '@/components/ui/nav-icons';
import { computeAdminBusinessSummary } from '@/lib/admin/business-overview';

export function AdminOverviewTab({
  overview,
  onInspectIp,
  onOpenAccounts,
  onOpenTechnicalHealth,
}: {
  overview: AdminOverview;
  onInspectIp: (ip: string) => void;
  onOpenAccounts?: () => void;
  onOpenTechnicalHealth?: () => void;
}) {
  const { security } = overview;
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const business = computeAdminBusinessSummary(overview);
  const diskAlert = describeDiskAlert(overview.storage);

  const maxDailyLogins = Math.max(
    1,
    ...security.loginDaily7d.map((d) => d.success + d.failure + d.locked),
  );
  const selectedDay =
    security.loginDaily7d.find((d) => d.day === selectedDayKey) ?? null;

  const weeklyWorkoutsDetail = (() => {
    if (business.workoutsThisWeek === 0) {
      return business.workoutsThisWeekBasis === 'current_week_completed'
        ? 'nenhum concluído nesta semana'
        : 'nenhum registrado nos últimos 7 dias';
    }
    const parts: string[] = [];
    if (business.activeTraineesThisWeek !== null) {
      parts.push(
        `${business.activeTraineesThisWeek} ${
          business.activeTraineesThisWeek === 1 ? 'aluno treinou' : 'alunos treinaram'
        }`,
      );
    }
    if (business.workoutsToday > 0) {
      parts.push(`${business.workoutsToday} hoje`);
    }
    if (parts.length > 0) return parts.join(' · ');
    return business.workoutsThisWeekBasis === 'current_week_completed'
      ? 'concluídos nesta semana'
      : 'registrados nos últimos 7 dias';
  })();

  return (
    <div className="space-y-5">
      {diskAlert && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl bg-skip-bg px-4 py-3 text-sm font-bold text-skip sm:flex-row sm:items-center"
        >
          <p className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
            <NavIcon name="alert" className="h-5 w-5 shrink-0" />
            {diskAlert} Libere espaço antes que o app pare de aceitar fotos e vídeos.
          </p>
          {onOpenTechnicalHealth && (
            <button
              type="button"
              onClick={onOpenTechnicalHealth}
              className="min-h-[44px] rounded-xl bg-card px-4 text-sm font-extrabold text-ink"
            >
              Ver o disco
            </button>
          )}
        </div>
      )}

      {/* 1. Números de negócio da academia em primeiro plano */}
      <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-muted2">
              Resumo da academia
            </p>
            <h2 className="font-display text-lg font-extrabold text-ink">
              Alunos, personais e ritmo de treinos
            </h2>
          </div>
          {onOpenAccounts && (
            <button
              type="button"
              onClick={onOpenAccounts}
              className="rounded-xl bg-chip px-3 min-h-[40px] text-[13px] font-extrabold text-ink transition hover:bg-chip/80"
            >
              Gerenciar contas
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <BusinessKpiCard
            label="Alunos ativos"
            value={String(business.activeTrainees)}
            sub={
              business.traineesWithoutTrainer > 0
                ? `de ${business.totalTrainees} cadastrados · ${business.traineesWithoutTrainer} sem personal`
                : `de ${business.totalTrainees} cadastrados`
            }
          />
          <BusinessKpiCard
            label="Personais ativos"
            value={String(business.activePersonals)}
            sub={`de ${business.totalPersonals} cadastrados · ${business.activeLinks} vínculo${business.activeLinks === 1 ? '' : 's'}`}
          />
          <BusinessKpiCard
            label="Treinos na semana"
            value={String(business.workoutsThisWeek)}
            tone="done"
            sub={weeklyWorkoutsDetail}
          />
          <BusinessKpiCard
            label="Acessos ao app (7d)"
            value={String(business.appLogins7d)}
            sub={`${business.appLogins24h} entrada${business.appLogins24h === 1 ? '' : 's'} nas últimas 24h`}
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
            <p className="text-xs font-extrabold text-muted2">
              Acompanhamento com personal
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-ink">
              {business.activeLinks} vínculo{business.activeLinks === 1 ? '' : 's'} ativo
              {business.activeLinks === 1 ? '' : 's'}
            </p>
            <p className="mt-0.5 text-xs font-bold text-muted2">
              {business.pendingLinks > 0
                ? `${business.pendingLinks} convite${business.pendingLinks === 1 ? '' : 's'} aguardando aceite`
                : 'Nenhum convite pendente'}
              {business.traineesWithoutTrainer > 0
                ? ` · ${business.traineesWithoutTrainer} sem personal`
                : ''}
            </p>
          </div>

          <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
            <p className="text-xs font-extrabold text-muted2">
              Treinos nos últimos 30 dias
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-ink">
              {business.workoutsLast30Days}{' '}
              <span className="text-xs font-bold text-done">
                ({business.completionRate30dPct}% concluídos)
              </span>
            </p>
            <p className="mt-0.5 text-xs font-bold text-muted2">
              {business.completedLast30Days} finalizados · {business.workoutsToday} hoje
            </p>
          </div>

          <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
            <p className="text-xs font-extrabold text-muted2">
              Equipe de atendimento
            </p>
            <p className="mt-1 font-display text-xl font-extrabold text-ink">
              {business.activeReception} recepção · {business.activeAdmins} admin
              {business.activeAdmins === 1 ? '' : 's'}
            </p>
            <p className="mt-0.5 text-xs font-bold text-muted2">
              {overview.academy.users.active} contas ativas no total
            </p>
          </div>
        </div>
      </section>

      {/* 2. Movimentação de acessos ao app e alertas em linguagem de negócio */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-muted2">
                Movimento nos últimos 7 dias
              </p>
              <h2 className="font-display text-lg font-extrabold text-ink">
                Acessos ao aplicativo por dia
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs font-bold text-muted2">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-done" />
                Entradas
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-skip" />
                Recusados
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-brand" />
                Bloqueios
              </span>
            </div>
          </div>

          <div className="flex h-44 items-end justify-between gap-2 pt-4">
            {security.loginDaily7d.map((day) => {
              const total = day.success + day.failure + day.locked;
              const barHeightPct =
                total > 0 ? Math.max(10, Math.round((total / maxDailyLogins) * 100)) : 0;
              const lockedShare = total > 0 ? (day.locked / total) * 100 : 0;
              const failureShare = total > 0 ? (day.failure / total) * 100 : 0;
              const successShare = total > 0 ? (day.success / total) * 100 : 0;
              const isSelected = selectedDayKey === day.day;
              const label = `${formatShortBrDay(day.day)}: ${day.success} entradas, ${day.failure} recusados, ${day.locked} bloqueios`;
              return (
                <button
                  key={day.day}
                  type="button"
                  aria-label={label}
                  aria-pressed={isSelected}
                  title={label}
                  onClick={() =>
                    setSelectedDayKey((prev) => (prev === day.day ? null : day.day))
                  }
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 rounded-xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="text-xs font-extrabold text-muted2">
                    {total > 0 ? total : ''}
                  </span>
                  <div
                    className={`flex h-28 w-full max-w-[36px] flex-col justify-end overflow-hidden rounded-lg transition ${
                      isSelected
                        ? 'bg-chip ring-2 ring-brand'
                        : 'bg-chip/60 group-hover:bg-chip'
                    }`}
                  >
                    {barHeightPct > 0 && (
                      <div
                        className="flex w-full flex-col justify-end overflow-hidden"
                        style={{ height: `${barHeightPct}%` }}
                      >
                        {lockedShare > 0 && (
                          <div
                            className="w-full bg-brand"
                            style={{ height: `${lockedShare}%`, minHeight: 2 }}
                          />
                        )}
                        {failureShare > 0 && (
                          <div
                            className="w-full bg-skip"
                            style={{ height: `${failureShare}%`, minHeight: 2 }}
                          />
                        )}
                        {successShare > 0 && (
                          <div
                            className="w-full bg-done"
                            style={{ height: `${successShare}%`, minHeight: 2 }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      isSelected ? 'text-brand-ink' : 'text-muted2'
                    }`}
                  >
                    {formatShortBrDay(day.day)}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedDay ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-xs font-bold">
              <span className="text-ink">{formatShortBrDay(selectedDay.day)}</span>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-done-ink">
                  {selectedDay.success} entrada{selectedDay.success === 1 ? '' : 's'}
                </span>
                <span className="text-skip">
                  {selectedDay.failure} recusado{selectedDay.failure === 1 ? '' : 's'}
                </span>
                <span className="text-brand-ink">
                  {selectedDay.locked} bloqueio{selectedDay.locked === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-center text-xs font-semibold text-muted2">
              Toque em um dia para ver o detalhamento de acessos.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
          <p className="text-xs font-extrabold text-muted2">
            Proteção das contas (últimas 24h)
          </p>
          <h2 className="mb-3 font-display text-lg font-extrabold text-ink">
            Entradas, senhas recusadas e bloqueios
          </h2>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <MetricTile
              label="Entradas no app"
              value={String(security.last24h.loginSuccess)}
              tone="done"
            />
            <MetricTile
              label="Senhas recusadas"
              value={String(security.last24h.loginFailure)}
              tone={security.last24h.loginFailure > 0 ? 'skip' : undefined}
            />
            <MetricTile
              label="Contas bloqueadas"
              value={String(security.last24h.loginLocked)}
              tone={security.last24h.loginLocked > 0 ? 'brand' : undefined}
            />
            <MetricTile
              label="Acessos sem permissão"
              value={String(security.last24h.authzDenied)}
              tone={security.last24h.authzDenied > 0 ? 'brand' : undefined}
            />
            <MetricTile
              label="Excesso de tentativas"
              value={String(security.last24h.rateLimitExceeded)}
              tone={security.last24h.rateLimitExceeded > 0 ? 'skip' : undefined}
            />
            <MetricTile
              label="Trocas de perfil"
              value={String(security.last24h.profileSwitched)}
            />
          </div>

          {overview.scope === 'platform' && security.topSuspiciousIps24h.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-line pt-3">
              <p className="text-xs font-extrabold text-muted2">
                IPs com eventos de alerta (24h)
              </p>
              {security.topSuspiciousIps24h.map((item) => (
                <div
                  key={item.ip}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2"
                >
                  <span className="min-w-0 select-text break-all font-mono text-xs font-bold text-ink">
                    {item.ip}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-skip-bg px-2 py-0.5 text-xs font-extrabold text-skip">
                      {item.count} alerta{item.count > 1 ? 's' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectIp(item.ip)}
                      className="text-xs font-extrabold text-brand-ink hover:underline"
                    >
                      Ver auditoria
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 3. Saúde técnica em segundo plano, sem jargão técnico na primeira tela */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-extrabold ${
              business.systemHealth.status === 'healthy'
                ? 'bg-done-bg text-done-ink'
                : 'bg-skip-bg text-skip'
            }`}
          >
            {business.systemHealth.label}
          </span>
          <p className="min-w-0 text-xs font-semibold text-muted2">
            {business.systemHealth.summary}
          </p>
        </div>
        {onOpenTechnicalHealth && (
          <button
            type="button"
            onClick={onOpenTechnicalHealth}
            className="min-h-[44px] shrink-0 text-[13px] font-extrabold text-brand-ink hover:underline"
          >
            Ver saúde técnica
          </button>
        )}
      </section>
    </div>
  );
}

function BusinessKpiCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: 'done' | 'skip' | 'brand';
}) {
  const toneClass =
    tone === 'done'
      ? 'text-done'
      : tone === 'skip'
        ? 'text-skip'
        : tone === 'brand'
          ? 'text-brand-ink'
          : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-paper p-3.5 sm:p-4">
      <p className="text-xs font-extrabold text-muted2">
        {label}
      </p>
      <p className={`mt-1.5 font-display text-[28px] font-extrabold leading-none sm:text-[32px] ${toneClass}`}>
        {value}
      </p>
      <p className="mt-1.5 text-xs font-semibold text-muted2">{sub}</p>
    </div>
  );
}

function MetricTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'done' | 'skip' | 'brand';
}) {
  const toneClass =
    tone === 'done'
      ? 'text-done'
      : tone === 'skip'
        ? 'text-skip'
        : tone === 'brand'
          ? 'text-brand-ink'
          : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
      <p className={`font-display text-xl font-extrabold ${toneClass}`}>
        {value}
      </p>
      <p className="mt-0.5 text-xs font-bold text-muted2">{label}</p>
    </div>
  );
}
