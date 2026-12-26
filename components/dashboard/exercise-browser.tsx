'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import type {
  ConfigExercicio,
  EquipamentoOpcao,
  Exercise,
  ExercicioSelecionado,
  MuscleGroup,
  PaginatedExercises,
} from '@/lib/types';
import {
  equipamentoExercicio,
  musculoExercicio,
  nomeExercicio,
} from '@/lib/exercicios/modo';
import {
  deriveCatalogViewState,
  matchesFixedExerciseSearch,
  normalizeExerciseSearch,
} from '@/lib/exercicios/busca';
import { GifModal } from './gif-modal';
import { exercisesApi, muscleGroupsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';

const STRIPE =
  'repeating-linear-gradient(135deg,rgb(var(--color-chip)) 0 6px,rgb(var(--color-line)) 6px 12px)';

const PAGE_SIZES = [24, 48, 96, 200];

function errorMessage(e: unknown): string {
  return e instanceof ApiError
    ? `${e.message} (HTTP ${e.status})`
    : 'Falha de rede — verifique sua conexão.';
}

const nf = new Intl.NumberFormat('pt-BR');

/**
 * Modo de seleção múltipla (E7). Quando presente, cada card vira um toggle e o
 * painel de séries/reps/descanso abre **embaixo do próprio card**, sem trocar de
 * tela. A seleção mora fora daqui (no modal), então ela sobrevive a troca de
 * página, filtro e busca — que é o ponto todo da melhoria.
 */
export interface SelecaoMultipla {
  itens: Map<string, ExercicioSelecionado>;
  onToggle: (ex: Exercise) => void;
  onConfig: (exerciseId: string, patch: Partial<ConfigExercicio>) => void;
}

export function ExerciseBrowser({
  selecao,
  cardActions,
  onlyTheseExercises,
  onlyOwn = false,
  reloadKey = 0,
}: {
  selecao?: SelecaoMultipla;
  /** Ações extras embaixo de cada card do catálogo (favoritar, adicionar a um treino). */
  cardActions?: (exercise: Exercise) => ReactNode;
  /** Quando vem preenchido, mostra só estes exercícios (ex.: favoritos), sem paginação. */
  onlyTheseExercises?: Exercise[] | null;
  /** Quando true (PERSONAL), exibe apenas exercícios próprios criados pelo personal. */
  onlyOwn?: boolean;
  /** Incrementar após criar um exercício próprio força recarga imediata do catálogo. */
  reloadKey?: number;
}) {
  const isShowingFixedList = Array.isArray(onlyTheseExercises);

  const [groups, setGroups] = useState<MuscleGroup[]>([]);
  const [equipments, setEquipments] = useState<EquipamentoOpcao[]>([]);

  // filtros
  const [group, setGroup] = useState('');
  const [equipment, setEquipment] = useState('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');

  // paginação
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);

  // E12 — qual exercício está com o GIF aberto (null = nenhum)
  const [vendoGif, setVendoGif] = useState<Exercise | null>(null);
  const [data, setData] = useState<PaginatedExercises | null>(null);
  const [loading, setLoading] = useState(!isShowingFixedList);
  const [hasLoaded, setHasLoaded] = useState(isShowingFixedList);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // chips de grupo + lista de equipamentos (recarrega quando novo exercício é criado)
  useEffect(() => {
    muscleGroupsApi.list().then(setGroups).catch((e) => setError(errorMessage(e)));
    exercisesApi.equipment().then(setEquipments).catch(() => {});
  }, [attempt, reloadKey]);

  const normalizedSearch = useMemo(() => normalizeExerciseSearch(search), [search]);
  const isDebouncing = !isShowingFixedList && normalizedSearch !== debounced;

  // debounce da busca + volta pra página 1 numa única transição de estado
  useEffect(() => {
    if (normalizedSearch === debounced) return;
    const t = setTimeout(() => {
      setDebounced(normalizedSearch);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [normalizedSearch, debounced]);

  useEffect(() => {
    setPage(1);
  }, [onlyOwn]);

  useEffect(() => {
    if (isShowingFixedList) {
      setLoading(false);
      setHasLoaded(true);
      return;
    }
    let cancelado = false;
    setLoading(true);
    setError(null);
    exercisesApi
      .list({
        muscleGroup: group || undefined,
        equipment: equipment || undefined,
        search: debounced || undefined,
        onlyOwn: onlyOwn || undefined,
        page,
        pageSize,
      })
      .then((r) => {
        if (cancelado) return;
        setData(r);
        setHasLoaded(true);
        // o backend ajusta a página ao intervalo válido — refletimos aqui
        if (r.page !== page) setPage(r.page);
      })
      .catch((e) => {
        if (cancelado) return;
        setData(null);
        setHasLoaded(true);
        setError(errorMessage(e));
      })
      .finally(() => !cancelado && setLoading(false));
    return () => {
      cancelado = true;
    };
  }, [group, equipment, debounced, onlyOwn, page, pageSize, attempt, reloadKey, isShowingFixedList]);

  const chips = useMemo(
    () => [{ id: '', name: '', displayName: 'Todos', exerciseCount: 0 }, ...groups],
    [groups],
  );

  const filteredFixedList = useMemo(() => {
    if (!isShowingFixedList) return [];
    return onlyTheseExercises.filter((ex) => {
      if (group && ex.bodyPart !== group) return false;
      if (equipment && ex.equipment !== equipment) return false;
      return matchesFixedExerciseSearch(ex, normalizedSearch);
    });
  }, [isShowingFixedList, onlyTheseExercises, group, equipment, normalizedSearch]);

  const items = isShowingFixedList ? filteredFixedList : (data?.items ?? []);
  const total = isShowingFixedList ? filteredFixedList.length : (data?.total ?? 0);
  const totalPages = isShowingFixedList ? 1 : (data?.totalPages ?? 1);

  const viewState = deriveCatalogViewState({
    isFixedList: isShowingFixedList,
    hasLoaded,
    isFetching: loading,
    isDebouncing,
    error,
    itemCount: items.length,
  });

  const irPara = useCallback(
    (p: number) => {
      setPage(Math.min(Math.max(1, p), totalPages));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [totalPages],
  );

  const temFiltro = Boolean(group || equipment || normalizedSearch);

  return (
    <div>
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar em português ou inglês (nome, aparelho, músculo)…"
        className="mb-3 w-full rounded-xl border border-line2 bg-card px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-faint"
      />

      {/* grupos musculares */}
      <div className="mb-2 flex flex-wrap gap-2">
        {chips.map((g) => (
          <button
            key={g.id || 'all'}
            onClick={() => {
              setGroup(g.name);
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-95 ${
              group === g.name ? 'bg-brand text-white shadow-sm' : 'bg-chip text-muted hover:text-ink'
            }`}
          >
            {g.displayName}
          </button>
        ))}
      </div>

      {/* equipamento + tamanho da página */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          value={equipment}
          onChange={(e) => {
            setEquipment(e.target.value);
            setPage(1);
          }}
          className="max-w-full rounded-full border border-line2 bg-card px-3 py-1.5 text-xs font-bold capitalize text-ink"
          aria-label="Filtrar por equipamento"
        >
          <option value="">Todos os equipamentos</option>
          {/* valor em inglês (é o que o filtro casa), rótulo em pt (E11) */}
          {equipments.map((eq) => (
            <option key={eq.valor} value={eq.valor}>
              {eq.rotulo}
            </option>
          ))}
        </select>

        {!isShowingFixedList && (
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="max-w-full rounded-full border border-line2 bg-card px-3 py-1.5 text-xs font-bold text-ink"
            aria-label="Exercícios por página"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n} por página
              </option>
            ))}
          </select>
        )}

        {temFiltro && (
          <button
            onClick={() => {
              setGroup('');
              setEquipment('');
              setSearch('');
              setDebounced('');
              setPage(1);
            }}
            className="rounded-full bg-chip px-3 py-1.5 text-xs font-bold text-muted"
          >
            Limpar filtros
          </button>
        )}

        {/* contador — só mostra resultado vazio depois que a resposta chegou */}
        {viewState === 'loading' ? (
          <span
            role="status"
            aria-live="polite"
            className="w-full text-xs font-semibold text-muted2 sm:ml-auto sm:w-auto"
          >
            {normalizedSearch ? 'Buscando…' : 'Carregando…'}
          </span>
        ) : (
          viewState !== 'error' && (
            <span className="w-full text-xs font-semibold text-muted2 sm:ml-auto sm:w-auto">
              {viewState === 'empty'
                ? 'Nenhum resultado'
                : `${nf.format(total)} exercício${total > 1 ? 's' : ''}${
                    temFiltro ? ' (filtrado)' : ''
                  }${isShowingFixedList ? '' : ` · página ${data?.page ?? 1} de ${nf.format(totalPages)}`}`}
            </span>
          )
        )}
      </div>

      {viewState === 'loading' && (
        <p
          role="status"
          aria-live="polite"
          className="py-6 text-center text-sm font-semibold text-muted2"
        >
          {normalizedSearch ? 'Buscando exercícios…' : 'Carregando exercícios…'}
        </p>
      )}

      {viewState === 'error' && (
        <div className="my-4 rounded-2xl border border-line bg-card p-4 text-center">
          <p className="text-sm font-extrabold text-brand-ink">
            Não foi possível carregar o catálogo.
          </p>
          <p className="mt-1 text-xs font-semibold text-muted2">{error}</p>
          <button
            onClick={() => setAttempt((n) => n + 1)}
            className="mt-3 rounded-full bg-inverse px-4 py-2 text-xs font-bold text-on-inverse"
          >
            Tentar de novo
          </button>
        </div>
      )}

      {viewState === 'results' &&
        (selecao ? (
          <div className="space-y-2">
            {items.map((ex) => {
              const escolhido = selecao.itens.get(ex.id);
              const displayName = nomeExercicio(ex);
              return (
                <div
                  key={ex.id}
                  className={`overflow-hidden rounded-2xl border bg-card transition ${
                    escolhido ? 'border-brand' : 'border-line'
                  }`}
                >
                  {/*
                    E12 — dois alvos de clique separados. Antes o card inteiro era
                    um <button>; botão dentro de botão é HTML inválido e o clique
                    interno não funcionaria. Agora: a miniatura abre o GIF, o resto
                    seleciona. Quem não quer ver o GIF não muda nada no fluxo.
                  */}
                  <div className="flex items-center gap-3 p-2.5">
                    <button
                      type="button"
                      onClick={() => setVendoGif(ex)}
                      title="Ver o exercício em movimento"
                      aria-label={`Ver o GIF de ${displayName}`}
                      className="group relative shrink-0 rounded-xl"
                    >
                      <Thumb url={ex.thumbnailUrl} />
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/0 text-transparent transition group-hover:bg-black/55 group-hover:text-white">
                        ▶
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => selecao.onToggle(ex)}
                      aria-pressed={Boolean(escolhido)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          title={displayName}
                          className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold leading-snug"
                        >
                          <span className="line-clamp-2">{displayName}</span>
                          {ex.createdById && (
                            <span className="shrink-0 rounded-full bg-chip px-1.5 py-0.5 text-[10px] font-extrabold text-brand-ink">
                              Próprio
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-muted2">
                          {musculoExercicio(ex)} · {equipamentoExercicio(ex)}
                        </p>
                      </div>
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-lg font-extrabold ${
                          escolhido ? 'bg-brand text-white' : 'bg-chip text-ink'
                        }`}
                      >
                        {escolhido ? '✓' : '+'}
                      </span>
                    </button>
                  </div>

                  {escolhido && (
                    <div className="space-y-2 border-t border-line px-2.5 pb-2.5 pt-2">
                      {escolhido.config.mode === 'TIME' ? (
                        // E10 — cardio (e prancha, alongamento): o que importa é o tempo
                        <div className="grid grid-cols-2 gap-2">
                          <CampoConfig
                            label="Minutos"
                            value={escolhido.config.minutes}
                            onChange={(v) => selecao.onConfig(ex.id, { minutes: v })}
                          />
                          <CampoConfig
                            label="Descanso (s)"
                            value={escolhido.config.rest}
                            onChange={(v) => selecao.onConfig(ex.id, { rest: v })}
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          <CampoConfig
                            label="Séries"
                            value={escolhido.config.sets}
                            onChange={(v) => selecao.onConfig(ex.id, { sets: v })}
                          />
                          <CampoConfig
                            label="Reps"
                            value={escolhido.config.reps}
                            onChange={(v) => selecao.onConfig(ex.id, { reps: v })}
                            texto
                          />
                          <CampoConfig
                            label="Descanso (s)"
                            value={escolhido.config.rest}
                            onChange={(v) => selecao.onConfig(ex.id, { rest: v })}
                          />
                        </div>
                      )}

                      {/* o grupo muscular só SUGERE o modo — prancha é abdômen e é por tempo */}
                      <button
                        type="button"
                        onClick={() =>
                          selecao.onConfig(ex.id, {
                            mode: escolhido.config.mode === 'TIME' ? 'REPS' : 'TIME',
                          })
                        }
                        className="text-[11px] font-bold text-muted2 underline"
                      >
                        {escolhido.config.mode === 'TIME'
                          ? 'medir por séries e repetições'
                          : 'medir por tempo'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {items.map((ex) => {
              const displayName = nomeExercicio(ex);
              return (
                <div
                  key={ex.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-line bg-card text-left transition hover:border-line2"
                >
                  <button
                    type="button"
                    onClick={() => setVendoGif(ex)}
                    title={`Ver ${displayName} em movimento`}
                    className="block w-full flex-1 text-left"
                  >
                    {ex.thumbnailUrl ? (
                      <Image
                        src={ex.thumbnailUrl}
                        alt={displayName}
                        width={200}
                        height={120}
                        className="h-28 w-full bg-white object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="h-28" style={{ background: STRIPE }} />
                    )}
                    <div className="px-3 pt-3">
                      <p
                        title={displayName}
                        className="flex items-start justify-between gap-1.5 text-[13px] font-extrabold leading-snug"
                      >
                        <span className="line-clamp-2">{displayName}</span>
                        {ex.createdById && (
                          <span className="shrink-0 rounded-full bg-chip px-1.5 py-0.5 text-[10px] font-extrabold text-brand-ink">
                            Próprio
                          </span>
                        )}
                      </p>
                      <p className="mt-1 truncate text-[11px] font-semibold text-muted2">
                        {musculoExercicio(ex)} · {equipamentoExercicio(ex)}
                      </p>
                    </div>
                  </button>
                  <div className="px-3 pb-3 pt-2">{cardActions?.(ex)}</div>
                </div>
              );
            })}
          </div>
        ))}

      {viewState === 'empty' && (
        <p className="py-8 text-center text-sm font-semibold text-muted2">
          Nenhum exercício encontrado.
        </p>
      )}

      {vendoGif && (
        <GifModal exercise={vendoGif} onClose={() => setVendoGif(null)} />
      )}

      {viewState === 'results' && totalPages > 1 && (
        <Paginacao
          page={data?.page ?? 1}
          totalPages={totalPages}
          onGo={irPara}
        />
      )}
    </div>
  );
}

/** Controles de página: primeira/anterior · números com reticências · próxima/última. */
function Paginacao({
  page,
  totalPages,
  onGo,
}: {
  page: number;
  totalPages: number;
  onGo: (p: number) => void;
}) {
  // janela de até 5 números em volta da página atual
  const numeros = useMemo(() => {
    const janela = 5;
    let ini = Math.max(1, page - Math.floor(janela / 2));
    const fim = Math.min(totalPages, ini + janela - 1);
    ini = Math.max(1, fim - janela + 1);
    const out: (number | '…')[] = [];
    if (ini > 1) out.push(1);
    if (ini > 2) out.push('…');
    for (let p = ini; p <= fim; p++) out.push(p);
    if (fim < totalPages - 1) out.push('…');
    if (fim < totalPages) out.push(totalPages);
    return out;
  }, [page, totalPages]);

  const btn =
    'min-w-9 rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition disabled:opacity-40';

  return (
    <nav
      aria-label="Paginação do catálogo"
      className="mt-5 flex flex-wrap items-center justify-center gap-1.5"
    >
      <button
        className={`${btn} bg-chip text-ink`}
        onClick={() => onGo(1)}
        disabled={page === 1}
        aria-label="Primeira página"
      >
        ««
      </button>
      <button
        className={`${btn} bg-chip text-ink`}
        onClick={() => onGo(page - 1)}
        disabled={page === 1}
      >
        ‹ Anterior
      </button>

      {numeros.map((n, i) =>
        n === '…' ? (
          <span key={`e${i}`} className="px-1 text-xs text-muted2">
            …
          </span>
        ) : (
          <button
            key={n}
            onClick={() => onGo(n)}
            aria-current={n === page ? 'page' : undefined}
            className={`${btn} ${
              n === page ? 'bg-brand text-white shadow-brand' : 'bg-chip text-ink'
            }`}
          >
            {n}
          </button>
        ),
      )}

      <button
        className={`${btn} bg-chip text-ink`}
        onClick={() => onGo(page + 1)}
        disabled={page === totalPages}
      >
        Próxima ›
      </button>
      <button
        className={`${btn} bg-chip text-ink`}
        onClick={() => onGo(totalPages)}
        disabled={page === totalPages}
        aria-label="Última página"
      >
        »»
      </button>
    </nav>
  );
}

/** Campo compacto do painel inline de configuração (E7). */
function CampoConfig({
  label,
  value,
  onChange,
  texto,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  texto?: boolean;
}) {
  return (
    <label className="text-[10px] font-extrabold uppercase tracking-wide text-muted2">
      {label}
      <input
        inputMode={texto ? 'text' : 'numeric'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-lg border border-line bg-paper px-2 py-1.5 text-center text-sm font-extrabold text-ink focus:border-brand focus:outline-none"
      />
    </label>
  );
}

function Thumb({ url }: { url: string | null }) {
  return url ? (
    <Image
      src={url}
      alt=""
      width={44}
      height={44}
      className="h-11 w-11 rounded-xl bg-white object-cover"
      unoptimized
    />
  ) : (
    <div className="h-11 w-11 rounded-xl" style={{ background: STRIPE }} />
  );
}
