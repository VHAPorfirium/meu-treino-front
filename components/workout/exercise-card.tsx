'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type {
  AlternativeExercise,
  LastPerformance,
  PatchExercisePayload,
  SetLogInput,
  TodayExercise,
  WorkoutExerciseLog,
} from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  descrevePrescricao,
  equipamentoExercicio,
  nomeExercicio,
} from '@/lib/exercicios/modo';
import type { RascunhoExercicio } from '@/lib/offline/rascunho';
import { StatusBadge, STATUS_COLOR } from '@/components/ui/status-badge';
import { resolveExerciseSetProgress } from '@/lib/workout/set-progress';
import { AlternativesModal } from './alternatives-modal';
import { SkipModal } from './skip-modal';
import { triggerHaptic } from '@/lib/haptics';
import { unlockAudio } from '@/lib/audio';
import { NavIcon } from '@/components/ui/nav-icons';

const STRIPE =
  'repeating-linear-gradient(135deg,rgb(var(--color-chip)) 0 6px,rgb(var(--color-line)) 6px 12px)';

type SetRow = { weight: string; reps: string; done: boolean };

/**
 * Linhas de série iniciais: preserva sempre o número de séries prescritas (`item.sets`),
 * marcando `done: true` SOMENTE nas séries efetivamente salvas no log (nunca na sugestão de carga).
 */
function initialRows(
  item: TodayExercise,
  log?: WorkoutExerciseLog,
  suggestedWeight?: number | null,
): SetRow[] {
  const prescribedCount = Math.max(1, item.sets);
  const savedByNumber = new Map(
    (log?.sets ?? []).map((s) => [s.setNumber, s]),
  );
  const maxSavedNumber = log?.sets?.length
    ? Math.max(...log.sets.map((s) => s.setNumber))
    : 0;
  const totalRows = Math.max(prescribedCount, maxSavedNumber);
  const fallbackWeight =
    log?.loadUsed != null
      ? String(log.loadUsed)
      : suggestedWeight != null
        ? String(suggestedWeight)
        : '';

  return Array.from({ length: totalRows }, (_, idx) => {
    const saved = savedByNumber.get(idx + 1);
    if (saved) {
      return {
        weight: saved.weight != null ? String(saved.weight) : fallbackWeight,
        reps: saved.reps != null ? String(saved.reps) : '',
        done: true,
      };
    }
    const legacyDone =
      !log?.sets?.length &&
      (log?.status === 'DONE' || log?.status === 'REPLACED') &&
      idx < (log.setsCompleted ?? prescribedCount);
    return {
      weight: fallbackWeight,
      reps: '',
      done: legacyDone,
    };
  });
}

/** Aceita tanto "42.5" quanto "42,5" (teclado numérico pt-BR) e rejeita NaN/negativos. */
function parseDecimal(raw: string): number | undefined {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return undefined;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** Reps precisa ser inteiro >= 0 (o backend valida com @IsInt). */
function parseNonNegativeInt(raw: string): number | undefined {
  const value = parseDecimal(raw);
  return value === undefined ? undefined : Math.round(value);
}

/** Envia ao servidor SOMENTE as séries efetivamente concluídas/registradas pelo aluno. */
function toCompletedSets(rows: SetRow[]): SetLogInput[] {
  return rows
    .map((r, i) => ({
      done: r.done,
      setNumber: i + 1,
      weight: parseDecimal(r.weight),
      reps: parseNonNegativeInt(r.reps),
    }))
    .filter((s) => s.done)
    .map(({ setNumber, weight, reps }) => ({ setNumber, weight, reps }));
}

export function ExerciseCard({
  item,
  log,
  disabled,
  pending,
  onPatch,
  onTimer,
  rascunho,
  onRascunho,
  lastPerformance,
  isCurrent = false,
  onOpenDetails,
}: {
  item: TodayExercise;
  log?: WorkoutExerciseLog;
  disabled?: boolean;
  /** true = última escrita ficou na fila offline (E5) */
  pending?: boolean;
  onPatch: (weId: string, payload: PatchExercisePayload) => Promise<void>;
  /** E3/E10 — pede ao pai que abra o cronômetro (descanso ou bloco de cardio) */
  onTimer?: (seconds: number | null, label: string) => void;
  /** E13 — o que foi digitado e ainda não salvo, recuperado ao voltar pro app */
  rascunho?: RascunhoExercicio;
  /** E13 — avisa cada digitação pro pai gravar o rascunho (com atraso) */
  onRascunho?: (weId: string, dados: RascunhoExercicio) => void;
  /** Como o aluno fez este exercício da última vez + carga sugerida para hoje. */
  lastPerformance?: LastPerformance;
  /** Exercício da vez: fica destacado e já abre com as séries. */
  isCurrent?: boolean;
  /** Avisa antes de abrir o detalhe do exercício, para o voltar cair no mesmo card. */
  onOpenDetails?: () => void;
}) {
  const [open, setOpen] = useState(isCurrent);
  const [showAlts, setShowAlts] = useState(false);
  const [showSkip, setShowSkip] = useState(false);
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0);
  const ehTempo = item.mode === 'TIME';

  // E13 — o rascunho vence: ele é mais NOVO que o log
  const [rows, setRows] = useState<SetRow[]>(() => {
    const base = initialRows(item, log, lastPerformance?.suggestedWeight);
    if (!rascunho?.linhas) return base;
    return rascunho.linhas.map((linha, idx) => ({
      weight: linha.weight,
      reps: linha.reps,
      done: linha.done ?? base[idx]?.done ?? false,
    }));
  });

  // E10 — no modo TIME o registro é um bloco de minutos
  const [minutos, setMinutos] = useState<string>(() => {
    if (rascunho?.minutos !== undefined) return rascunho.minutos;
    const seg =
      log?.sets?.[0]?.durationSeconds ?? log?.totalSeconds ?? item.durationSeconds;
    return seg ? String(Math.round(seg / 60)) : '';
  });

  const [note, setNote] = useState(rascunho?.nota ?? log?.note ?? '');
  // Hidrata a troca a partir do log salvo (sobrevive a recarregamento de página)
  const [replaced, setReplaced] = useState<AlternativeExercise | null>(() => {
    if (log?.status !== 'REPLACED' || !log.actualExerciseId) return null;
    return item.alternatives.find((alt) => alt.id === log.actualExerciseId) ?? null;
  });
  const [saving, setSaving] = useState(false);
  // Só persiste no onBlur quando houve digitação real, sem bloquear cliques em botões.
  const dirtyRef = useRef(false);

  const completedSetsCount = rows.filter((r) => r.done).length;
  const setProgress = resolveExerciseSetProgress({
    mode: item.mode,
    prescribedSets: item.sets,
    completedSets: ehTempo ? (log?.status === 'DONE' ? 1 : 0) : completedSetsCount,
    currentStatus: log?.status,
  });

  const status = log?.status;
  const bar = status ? STATUS_COLOR[status].fg : 'transparent';

  const effectiveActualExerciseId =
    status === 'REPLACED'
      ? (replaced?.id ?? log?.actualExerciseId ?? undefined)
      : undefined;
  const effectiveReplaced =
    status === 'REPLACED'
      ? (replaced ??
        (effectiveActualExerciseId
          ? (item.alternatives.find((alt) => alt.id === effectiveActualExerciseId) ?? null)
          : null))
      : replaced;

  // carga/séries derivadas das linhas concluídas (aceita overrides para evitar closures obsoletas)
  function buildCommon(overrides?: {
    rows?: SetRow[];
    minutos?: string;
    note?: string;
  }): Partial<PatchExercisePayload> {
    const currentRows = overrides?.rows ?? rows;
    const currentMinutos = overrides?.minutos ?? minutos;
    const currentNote = overrides?.note ?? note;
    if (ehTempo) {
      const seg = Math.round((parseDecimal(currentMinutos) ?? 0) * 60);
      return {
        // Envia `sets: []` ao zerar o tempo para limpar SetLog órfãos no servidor.
        sets: seg > 0 ? [{ setNumber: 1, durationSeconds: seg }] : [],
        totalSeconds: seg > 0 ? seg : undefined,
        note: currentNote.trim() || undefined,
      };
    }
    const sets = toCompletedSets(currentRows);
    const weights = sets.map((s) => s.weight).filter((w): w is number => w !== undefined);
    return {
      sets,
      loadUsed: weights.length ? Math.max(...weights) : undefined,
      setsCompleted: sets.length,
      note: currentNote.trim() || undefined,
    };
  }

  function resolveNextStatus(nextRows: SetRow[]) {
    if (status === 'SKIPPED' || status === 'REPLACED') return status;
    const progress = resolveExerciseSetProgress({
      mode: item.mode,
      prescribedSets: item.sets,
      completedSets: nextRows.filter((r) => r.done).length,
      currentStatus: status,
    });
    return progress.resolvedStatus ?? 'IN_PROGRESS';
  }

  async function mark(
    payload: PatchExercisePayload,
    options?: { silent?: boolean },
  ) {
    if (disabled) return;
    dirtyRef.current = false;
    const silent = Boolean(options?.silent);
    if (!silent) {
      unlockAudio();
      triggerHaptic('light');
      setSaving(true);
    }
    try {
      await onPatch(item.id, payload);
    } finally {
      if (!silent) {
        setSaving(false);
      }
    }
  }

  function persist(
    overrides?: { rows?: SetRow[]; minutos?: string; note?: string },
    options?: { silent?: boolean },
  ) {
    if (disabled || !status) return;
    if (status === 'REPLACED' && !effectiveActualExerciseId) return;
    const nextRows = overrides?.rows ?? rows;
    const nextStatus = ehTempo ? status : resolveNextStatus(nextRows);
    return mark(
      {
        status: nextStatus,
        ...buildCommon(overrides),
        actualExerciseId: effectiveActualExerciseId,
      },
      options,
    );
  }

  /**
   * Persiste edições de input no onBlur sem acionar `setSaving(true)`, evitando que
   * um toque direto em `✓`, `+2.5kg`, `+1 rep` ou `✓ Feito` seja engolido entre
   * `pointerdown` (`blur`) e `pointerup` (`click`).
   */
  function persistOnBlur(overrides?: { rows?: SetRow[]; minutos?: string; note?: string }) {
    if (!dirtyRef.current) return;
    void persist(overrides, { silent: true });
  }

  async function pickAlternative(alt: AlternativeExercise) {
    if (disabled) return;
    unlockAudio();
    triggerHaptic('medium');
    setReplaced(alt);
    setShowAlts(false);
    setOpen(true);
    await mark({ status: 'REPLACED', actualExerciseId: alt.id, ...buildCommon() });
  }

  function updateRow(i: number, patch: Partial<SetRow>) {
    if (disabled) return;
    dirtyRef.current = true;
    setRows((rs) => {
      const novo = rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r));
      onRascunho?.(item.id, { linhas: novo });
      return novo;
    });
  }

  /** Ajuste rápido de carga para a série selecionada */
  function adjustWeight(delta: number) {
    if (disabled) return;
    triggerHaptic('light');
    const idx = Math.min(Math.max(0, activeRowIdx), rows.length - 1);
    const current = parseDecimal(rows[idx]?.weight ?? '') ?? 0;
    const next = Math.max(0, Math.round((current + delta) * 100) / 100);
    const nextRows = rows.map((r, rowIdx) =>
      rowIdx === idx ? { ...r, weight: next === 0 ? '' : String(next) } : r,
    );
    setRows(nextRows);
    onRascunho?.(item.id, { linhas: nextRows });
    void persist({ rows: nextRows }, { silent: true });
  }

  /** Ajuste rápido de repetições para a série selecionada */
  function adjustReps(delta: number) {
    if (disabled) return;
    triggerHaptic('light');
    const idx = Math.min(Math.max(0, activeRowIdx), rows.length - 1);
    const current = parseNonNegativeInt(rows[idx]?.reps ?? '') ?? 0;
    const next = Math.max(0, current + delta);
    const nextRows = rows.map((r, rowIdx) =>
      rowIdx === idx ? { ...r, reps: next === 0 ? '' : String(next) } : r,
    );
    setRows(nextRows);
    onRascunho?.(item.id, { linhas: nextRows });
    void persist({ rows: nextRows }, { silent: true });
  }

  /** Copia carga e repetições da série anterior */
  function copyPreviousRow(i: number) {
    if (disabled || i <= 0) return;
    triggerHaptic('light');
    const prev = rows[i - 1];
    const nextRows = rows.map((r, rowIdx) =>
      rowIdx === i ? { ...r, weight: prev.weight, reps: prev.reps } : r,
    );
    setRows(nextRows);
    onRascunho?.(item.id, { linhas: nextRows });
    void persist({ rows: nextRows }, { silent: true });
  }

  /**
   * "✓" numa série: alterna conclusão daquela série específica.
   * O exercício só passa a `DONE` quando TODAS as séries prescritas estiverem registradas;
   * antes disso fica `IN_PROGRESS` com progresso proporcional (ex.: 1/3).
   */
  function toggleSetCompletion(i: number) {
    if (disabled) return;
    unlockAudio();
    const r = rows[i];
    const willBeDone = !r.done;
    triggerHaptic(willBeDone ? 'success' : 'light');

    const defaultReps = String((item.reps ?? '').split(/[^\d]/)[0] || '');
    const nextRows = rows.map((row, rowIdx) => {
      if (rowIdx !== i) return row;
      return {
        ...row,
        reps: willBeDone && !row.reps.trim() ? defaultReps : row.reps,
        done: willBeDone,
      };
    });
    setRows(nextRows);
    onRascunho?.(item.id, { linhas: nextRows });

    const nextPendingIdx = nextRows.findIndex((row) => !row.done);
    if (nextPendingIdx >= 0) setActiveRowIdx(nextPendingIdx);

    const nextStatus = resolveNextStatus(nextRows);
    void mark(
      {
        status: nextStatus,
        ...buildCommon({ rows: nextRows }),
        actualExerciseId: effectiveActualExerciseId,
      },
      { silent: true },
    );

    if (willBeDone) {
      const doneNow = nextRows.filter((row) => row.done).length;
      onTimer?.(
        item.restSeconds,
        `Descanso · Série ${doneNow}/${Math.max(1, item.sets)}`,
      );
    }
  }

  function handlePrimaryAction() {
    if (disabled) return;
    setReplaced(null);
    setOpen(true);

    if (ehTempo) {
      void mark({ status: 'DONE', ...buildCommon() });
      return;
    }

    // No modo REPS, nunca conclui o exercício antes de registrar todas as séries.
    const nextPendingIdx = rows.findIndex((row) => !row.done);
    if (nextPendingIdx >= 0 && !setProgress.isAllSetsDone) {
      toggleSetCompletion(nextPendingIdx);
      return;
    }

    void mark({ status: 'DONE', ...buildCommon() });
  }

  const badgeLabel =
    status === 'IN_PROGRESS' && !ehTempo ? setProgress.progressLabel : undefined;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-card shadow-sm transition ${
        isCurrent ? 'border-2 border-brand' : 'border-line'
      }`}
    >
      <div className="absolute bottom-0 left-0 top-0 w-[5px]" style={{ background: bar }} />

      <div className="flex items-center gap-3 p-3 pl-4">
        <Link href={`/treino/exercicio/${item.exercise.id}`} onClick={onOpenDetails} className="shrink-0">
          {item.exercise.thumbnailUrl ? (
            <Image
              src={item.exercise.thumbnailUrl}
              alt={nomeExercicio(item.exercise)}
              width={68}
              height={68}
              className="h-[68px] w-[68px] rounded-[14px] bg-card object-cover"
              unoptimized
            />
          ) : (
            <div className="h-[68px] w-[68px] rounded-[14px]" style={{ background: STRIPE }} />
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <Link href={`/treino/exercicio/${item.exercise.id}`} onClick={onOpenDetails}>
              <p className="text-[16px] font-extrabold leading-tight text-ink">
                {nomeExercicio(item.exercise)}
              </p>
            </Link>
            <div className="flex shrink-0 items-center gap-1.5">
              {pending && (
                <span title="Salvo no aparelho — envia quando voltar a rede" className="text-muted">
                  <NavIcon name="clock" className="h-4 w-4" />
                </span>
              )}
              {status && <StatusBadge status={status} label={badgeLabel} />}
            </div>
          </div>
          <p className="mt-1 text-[13px] font-semibold text-muted2">
            {descrevePrescricao(item)}
            {item.restSeconds ? ` · ${item.restSeconds}s desc.` : ''}
            <span> · {equipamentoExercicio(item.exercise)}</span>
          </p>
          {!ehTempo && status === 'IN_PROGRESS' && (
            <div className="mt-1.5 flex items-center gap-2">
              <div
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-chip"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={setProgress.prescribedSets}
                aria-valuenow={setProgress.completedSets}
              >
                <div
                  className="h-full rounded-full bg-gold transition-all"
                  style={{ width: `${setProgress.percentage}%` }}
                />
              </div>
              <span className="text-xs font-extrabold tabular-nums text-gold">
                {setProgress.progressLabel} séries
              </span>
            </div>
          )}
          {lastPerformance && <LastPerformanceLine lastPerformance={lastPerformance} isTimeMode={ehTempo} />}
          {(effectiveReplaced || (status === 'REPLACED' && effectiveActualExerciseId)) && (
            <p className="mt-1 text-xs font-bold text-replace">
              <NavIcon name="switch" className="mr-1 inline-block h-3.5 w-3.5 align-[-2px]" />
              Trocado por{' '}
              <span>
                {effectiveReplaced ? nomeExercicio(effectiveReplaced) : 'exercício substituto'}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Botões de Ação na Zona do Polegar */}
      <div className="flex gap-2 px-3 pb-3 pl-4">
        <Button
          variant="done"
          active={status === 'DONE'}
          disabled={disabled || saving}
          className="flex-1 gap-1.5 whitespace-nowrap px-1.5 py-3 text-sm font-extrabold max-[359px]:!px-1"
          onClick={handlePrimaryAction}
        >
          <NavIcon name="check" className="h-4 w-4 shrink-0" strokeWidth={3} />
          {ehTempo || setProgress.isAllSetsDone
            ? 'Feito'
            : `Série ${Math.min(completedSetsCount + 1, setProgress.prescribedSets)}/${setProgress.prescribedSets}`}
        </Button>
        <Button
          variant="skip"
          active={status === 'SKIPPED'}
          disabled={disabled || saving}
          className="flex-1 gap-1.5 whitespace-nowrap px-1.5 py-3 text-sm font-extrabold max-[359px]:!px-1"
          onClick={() => {
            unlockAudio();
            triggerHaptic('light');
            setShowSkip(true);
          }}
        >
          Pular
        </Button>
        <Button
          variant="replace"
          active={status === 'REPLACED'}
          disabled={disabled || saving}
          className="flex-1 gap-1.5 whitespace-nowrap px-1.5 py-3 text-sm font-extrabold max-[359px]:!px-1"
          onClick={() => {
            unlockAudio();
            triggerHaptic('light');
            setShowAlts(true);
          }}
        >
          Trocar
        </Button>
      </div>

      <button
        onClick={() => {
          triggerHaptic('light');
          setOpen((o) => !o);
        }}
        className="flex w-full items-center justify-center gap-1.5 border-t border-line py-2.5 text-xs font-bold text-muted2 transition active:bg-chip/50"
      >
        <NavIcon name={open ? 'chevron-up' : 'chevron-down'} className="h-3.5 w-3.5" />
        <span>
          {open
            ? 'Ocultar séries'
            : ehTempo
              ? `Tempo${minutos ? ` (${minutos} min)` : ''} / observação`
              : `Séries (${setProgress.progressLabel}) / observação`}
        </span>
      </button>

      {open && (
        <div className="space-y-3.5 border-t border-line p-3 pl-4 bg-paper/30">
          {/* E10 — cardio/prancha: um bloco de tempo com cronômetro */}
          {ehTempo && (
            <div className="flex items-end gap-2">
              <label className="flex-1 text-xs font-extrabold text-muted2">
                Tempo (min)
                <input
                  inputMode="decimal"
                  value={minutos}
                  onChange={(e) => {
                    dirtyRef.current = true;
                    setMinutos(e.target.value);
                    onRascunho?.(item.id, { minutos: e.target.value });
                  }}
                  onBlur={(e) => persistOnBlur({ minutos: e.currentTarget.value })}
                  placeholder={
                    item.durationSeconds
                      ? String(Math.round(item.durationSeconds / 60))
                      : 'min'
                  }
                  disabled={disabled}
                  className="mt-1 w-full rounded-xl border-2 border-line2 bg-card px-3 py-2 text-center text-base font-bold text-ink placeholder:font-medium placeholder:text-faint disabled:opacity-60"
                />
              </label>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  unlockAudio();
                  triggerHaptic('medium');
                  onTimer?.(
                    Math.round((parseDecimal(minutos) ?? 0) * 60) ||
                      item.durationSeconds ||
                      0,
                    nomeExercicio(item.exercise),
                  );
                }}
                className="h-[44px] rounded-xl bg-inverse px-4 text-sm font-extrabold text-on-inverse shadow-sm transition active:scale-95 disabled:bg-chip disabled:text-muted2 disabled:shadow-none"
              >
                Cronômetro
              </button>
            </div>
          )}

          {/* E4 — registro por série (modo REPS) */}
          <div className={`space-y-2 ${ehTempo ? 'hidden' : ''}`}>
            {/* Atalhos rápidos de carga/repetição para mãos cansadas */}
            <div className="flex flex-wrap items-center justify-between gap-1 pb-1 border-b border-line/60 text-xs">
              <span className="text-xs font-extrabold text-muted2">
                Série #{activeRowIdx + 1}:
              </span>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => adjustWeight(-2)}
                  className="rounded-lg bg-chip px-2 py-1 text-xs font-bold text-muted transition active:scale-90 disabled:opacity-40"
                >
                  -2kg
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => adjustWeight(1)}
                  className="rounded-lg bg-chip px-2 py-1 text-xs font-bold text-ink transition active:scale-90 disabled:opacity-40"
                >
                  +1kg
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => adjustWeight(2.5)}
                  className="rounded-lg bg-chip px-2 py-1 text-xs font-bold text-ink transition active:scale-90 disabled:opacity-40"
                >
                  +2.5kg
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => adjustWeight(5)}
                  className="rounded-lg bg-chip px-2 py-1 text-xs font-bold text-ink transition active:scale-90 disabled:opacity-40"
                >
                  +5kg
                </button>
                <span className="text-muted2/50">|</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => adjustReps(1)}
                  className="rounded-lg bg-chip px-2 py-1 text-xs font-bold text-brand-ink transition active:scale-90 disabled:opacity-40"
                >
                  +1 rep
                </button>
              </div>
            </div>

            <div className="grid grid-cols-[28px_1fr_1fr_48px] gap-2 px-1 text-xs font-extrabold text-muted2">
              <span className="text-center">#</span>
              <span>Peso (kg)</span>
              <span>Reps</span>
              <span className="text-center">Feito</span>
            </div>

            {rows.map((r, i) => {
              const isSelected = activeRowIdx === i;
              const isEmpty = !r.weight.trim() && !r.reps.trim();
              const canCopy = i > 0 && isEmpty && (rows[i - 1].weight || rows[i - 1].reps);

              return (
                <div key={i} className="space-y-1">
                  <div
                    onClick={() => setActiveRowIdx(i)}
                    className={`grid grid-cols-[28px_1fr_1fr_48px] items-center gap-2 rounded-xl p-0.5 transition ${
                      isSelected ? 'ring-2 ring-brand/40 bg-card/60' : ''
                    }`}
                  >
                    <span className="text-center text-sm font-extrabold text-muted2">{i + 1}</span>
                    <input
                      inputMode="decimal"
                      value={r.weight}
                      onFocus={() => setActiveRowIdx(i)}
                      onChange={(e) => updateRow(i, { weight: e.target.value })}
                      onBlur={() => persistOnBlur()}
                      placeholder={i > 0 && rows[i - 1].weight ? rows[i - 1].weight : 'kg'}
                      disabled={disabled}
                      className="min-w-0 w-full rounded-xl border-2 border-line2 bg-card px-2.5 py-2 text-center text-base font-bold text-ink placeholder:font-medium placeholder:text-faint disabled:opacity-60"
                    />
                    <input
                      inputMode="numeric"
                      value={r.reps}
                      onFocus={() => setActiveRowIdx(i)}
                      onChange={(e) => updateRow(i, { reps: e.target.value })}
                      onBlur={() => persistOnBlur()}
                      placeholder={item.reps ?? ''}
                      disabled={disabled}
                      className="min-w-0 w-full rounded-xl border-2 border-line2 bg-card px-2.5 py-2 text-center text-base font-bold text-ink placeholder:font-medium placeholder:text-faint disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => toggleSetCompletion(i)}
                      disabled={disabled}
                      aria-pressed={r.done}
                      aria-label={
                        r.done
                          ? `Desmarcar série ${i + 1}`
                          : `Concluir série ${i + 1} e descansar`
                      }
                      title={
                        r.done
                          ? 'Série registrada — toque para desmarcar'
                          : 'Concluir série e iniciar descanso'
                      }
                      className={`h-11 w-full rounded-xl text-base font-extrabold transition active:scale-95 disabled:opacity-40 ${
                        r.done
                          ? 'bg-done-bg text-done-ink border border-done/40 shadow-sm'
                          : 'bg-chip text-muted'
                      }`}
                    >
                      <NavIcon name="check" className="mx-auto h-5 w-5" strokeWidth={3} />
                    </button>
                  </div>

                  {/* Sugestão de copiar série anterior com 1 toque */}
                  {!disabled && canCopy && (
                    <div className="flex justify-end pr-1">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => copyPreviousRow(i)}
                        className="text-xs font-bold text-brand-ink hover:underline disabled:opacity-40"
                      >
                        Repetir série {i} ({rows[i - 1].weight || '0'}kg × {rows[i - 1].reps || '0'} reps)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  if (disabled) return;
                  triggerHaptic('light');
                  const nextRows = [...rows, { weight: '', reps: '', done: false }];
                  setRows(nextRows);
                  onRascunho?.(item.id, { linhas: nextRows });
                  setActiveRowIdx(nextRows.length - 1);
                }}
                className="flex-1 rounded-xl bg-chip py-2.5 text-xs font-bold text-ink transition active:scale-95 disabled:opacity-40"
              >
                Adicionar série
              </button>
              {rows.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    if (disabled || rows.length <= 1) return;
                    triggerHaptic('light');
                    const nextRows = rows.slice(0, -1);
                    setRows(nextRows);
                    onRascunho?.(item.id, { linhas: nextRows });
                    setActiveRowIdx((prev) => Math.min(prev, nextRows.length - 1));
                    void persist({ rows: nextRows }, { silent: true });
                  }}
                  className="rounded-xl bg-chip px-4 py-2.5 text-xs font-bold text-muted transition active:scale-95 disabled:opacity-40"
                >
                  Remover
                </button>
              )}
            </div>
          </div>

          <label className="block text-xs font-bold text-muted2">
            Observações pessoais
            <textarea
              value={note}
              disabled={disabled}
              maxLength={500}
              onChange={(e) => {
                dirtyRef.current = true;
                setNote(e.target.value);
                onRascunho?.(item.id, { nota: e.target.value });
              }}
              onBlur={(e) => persistOnBlur({ note: e.currentTarget.value })}
              rows={2}
              placeholder="Ex: senti ombro na 3ª série, subir peso na próxima…"
              className="mt-1 w-full rounded-xl border-2 border-line2 bg-card px-3 py-2 text-sm font-medium text-ink placeholder:text-faint disabled:opacity-60"
            />
          </label>
        </div>
      )}

      {showAlts && (
        <AlternativesModal
          exerciseId={item.exercise.id}
          exerciseName={nomeExercicio(item.exercise)}
          onPick={pickAlternative}
          onClose={() => setShowAlts(false)}
        />
      )}

      {showSkip && (
        <SkipModal
          exerciseName={nomeExercicio(item.exercise)}
          onClose={() => setShowSkip(false)}
          onConfirm={(skipNote) => {
            setReplaced(null);
            setNote(skipNote);
            setShowSkip(false);
            void mark({ status: 'SKIPPED', ...buildCommon({ note: skipNote }), note: skipNote || undefined });
          }}
        />
      )}
    </div>
  );
}

/** "Última vez: 40 kg × 12 · tente 42,5 kg" */
function LastPerformanceLine({
  lastPerformance,
  isTimeMode,
}: {
  lastPerformance: LastPerformance;
  isTimeMode: boolean;
}) {
  const heaviestSet = [...lastPerformance.sets]
    .filter((performedSet) => performedSet.weight != null)
    .sort((first, second) => (second.weight ?? 0) - (first.weight ?? 0))[0];

  const lastPerformanceDescription = isTimeMode
    ? lastPerformance.totalSeconds
      ? `${Math.round(lastPerformance.totalSeconds / 60)} min`
      : null
    : heaviestSet
      ? `${formatWeight(heaviestSet.weight)} kg${heaviestSet.reps ? ` × ${heaviestSet.reps}` : ''}`
      : lastPerformance.loadUsed != null
        ? `${formatWeight(lastPerformance.loadUsed)} kg`
        : null;

  if (!lastPerformanceDescription) return null;

  return (
    <p className="mt-1.5 rounded-lg bg-chip px-2 py-1 text-xs font-bold text-muted">
      <span className="text-muted2">Última vez:</span> {lastPerformanceDescription}
      {lastPerformance.suggestionKind === 'increase' && lastPerformance.suggestedWeight != null && (
        <span className="text-done"> · tente {formatWeight(lastPerformance.suggestedWeight)} kg</span>
      )}
    </p>
  );
}

/** 42.5 → "42,5" */
function formatWeight(weight: number | null): string {
  return weight == null ? '' : weight.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
}
