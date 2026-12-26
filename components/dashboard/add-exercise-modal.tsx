'use client';

import { useCallback, useState } from 'react';
import type { ConfigExercicio, Exercise, ExercicioSelecionado, WorkoutDetail } from '@/lib/types';
import { workoutsApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { modoSugerido, nomeExercicio } from '@/lib/exercicios/modo';
import { useModalDismiss } from '@/lib/navigation/use-modal-dismiss';
import { ExerciseBrowser } from '@/components/dashboard/exercise-browser';
import { NavIcon } from '@/components/ui/nav-icons';

/** Defaults do painel inline: quem só quer marcar vários não precisa digitar nada. */
const CONFIG_PADRAO: Omit<ConfigExercicio, 'mode'> = {
  sets: '3',
  reps: '10-12',
  minutes: '20',
  rest: '60',
};

/**
 * Picker de exercícios com **seleção múltipla** (E7).
 *
 * Antes: escolher um exercício trocava a tela inteira pelo formulário de
 * séries/reps, e voltar zerava filtro, busca e página — montar um treino de 8
 * exercícios eram 8 idas e voltas. Agora a configuração abre embaixo do próprio
 * card, a seleção mora aqui (não na lista), então atravessa páginas e filtros, e
 * tudo entra de uma vez num único POST transacional.
 */
export function AddExerciseModal({
  workout,
  onClose,
  onAdded,
}: {
  workout: WorkoutDetail;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [selecionados, setSelecionados] = useState<Map<string, ExercicioSelecionado>>(
    () => new Map(),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onToggle = useCallback((ex: Exercise) => {
    setSelecionados((atual) => {
      const proximo = new Map(atual);
      if (proximo.has(ex.id)) proximo.delete(ex.id);
      else
        proximo.set(ex.id, {
          exercise: ex,
          // E10 — cardio já entra medido em tempo; o admin pode trocar no painel
          config: { ...CONFIG_PADRAO, mode: modoSugerido(ex) },
        });
      return proximo;
    });
  }, []);

  const onConfig = useCallback((exerciseId: string, patch: Partial<ConfigExercicio>) => {
    setSelecionados((atual) => {
      const item = atual.get(exerciseId);
      if (!item) return atual;
      const proximo = new Map(atual);
      proximo.set(exerciseId, { ...item, config: { ...item.config, ...patch } });
      return proximo;
    });
  }, []);

  // Map preserva ordem de inserção → a ordem no treino é a ordem em que o admin marcou
  const escolhidos = Array.from(selecionados.values());

  async function confirmar() {
    if (escolhidos.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await workoutsApi.addExercisesBatch(
        workout.id,
        escolhidos.map(({ exercise, config }) => {
          const restTrimmed = config.rest.trim();
          const rest = restTrimmed === '' ? NaN : Number(restTrimmed);
          const restSeconds = Number.isFinite(rest) && rest >= 0 ? Math.round(rest) : undefined;

          if (config.mode === 'TIME') {
            const min = Number(config.minutes);
            return {
              exerciseId: exercise.id,
              mode: 'TIME' as const,
              durationSeconds: Math.round((Number.isFinite(min) && min > 0 ? min : 20) * 60),
              restSeconds,
            };
          }
          const parsedSets = Math.round(Number(config.sets));
          return {
            exerciseId: exercise.id,
            mode: 'REPS' as const,
            sets: Number.isFinite(parsedSets) && parsedSets >= 1 ? parsedSets : 3,
            reps: config.reps.trim() || '10-12',
            restSeconds,
          };
        }),
      );
      onAdded();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível adicionar');
    } finally {
      setBusy(false);
    }
  }

  useModalDismiss(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Escolher exercícios"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 md:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-t-3xl bg-paper md:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between px-5 pb-3 pt-5">
          <h2 className="font-display text-[22px] font-extrabold">Escolher exercícios</h2>
          <button
            onClick={onClose}
            className="rounded-full bg-chip px-3 min-h-[40px] text-[13px] font-bold text-muted"
          >
            Fechar
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
          <ExerciseBrowser selecao={{ itens: selecionados, onToggle, onConfig }} />
        </div>

        {/* barra fixa: a seleção continua visível mesmo com a lista rolada ou filtrada */}
        <div className="shrink-0 space-y-2.5 rounded-b-3xl border-t border-line bg-paper p-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
          {escolhidos.length > 0 && (
            <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
              {escolhidos.map(({ exercise }) => (
                <button
                  key={exercise.id}
                  onClick={() => onToggle(exercise)}
                  title="Remover da seleção"
                  className="flex max-w-full items-center gap-1 rounded-full bg-chip px-2.5 min-h-[40px] text-[13px] font-bold text-ink"
                >
                  <span className="truncate">{nomeExercicio(exercise)}</span>
                  <NavIcon name="close" className="h-3 w-3 shrink-0 text-muted" />
                </button>
              ))}
            </div>
          )}

          {error && <p className="text-sm font-semibold text-brand-ink">{error}</p>}

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-muted2">
              {escolhidos.length === 0
                ? 'Nenhum selecionado'
                : `${escolhidos.length} selecionado${escolhidos.length > 1 ? 's' : ''}`}
            </span>
            <button
              onClick={confirmar}
              disabled={busy || escolhidos.length === 0}
              className="ml-auto rounded-xl bg-brand px-5 min-h-[40px] text-sm font-extrabold text-white shadow-brand disabled:opacity-50"
            >
              {busy ? 'Adicionando…' : 'Adicionar ao treino'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
