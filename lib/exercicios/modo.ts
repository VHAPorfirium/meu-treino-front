import type { Exercise, ExerciseMode } from '@/lib/types';

/**
 * E10 — cardio é medido em tempo, não em repetições.
 *
 * O dataset já separa: exercícios de cardio vêm com `bodyPart = "cardio"` (é o
 * chip "Cardio" do catálogo). Isso **sugere** o modo, mas não manda nele: prancha
 * é abdômen e é por tempo, alongamento também. Por isso o modo é um campo que o
 * admin pode trocar, e não uma regra derivada do grupo muscular.
 */
export function ehCardio(ex: Pick<Exercise, 'bodyPart'>): boolean {
  return (ex.bodyPart ?? '').trim().toLowerCase() === 'cardio';
}

export function modoSugerido(ex: Pick<Exercise, 'bodyPart'>): ExerciseMode {
  return ehCardio(ex) ? 'TIME' : 'REPS';
}

/** 45s · 20 min · 1h05 — formato curto pra caber no subtítulo dos cards. */
export function formataDuracao(segundos: number | null | undefined): string {
  if (!segundos || segundos <= 0) return '—';
  if (segundos < 60) return `${segundos}s`;
  const min = Math.round(segundos / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const resto = min % 60;
  return resto ? `${h}h${String(resto).padStart(2, '0')}` : `${h}h`;
}

/** Descrição da prescrição de um exercício, nos dois modos. */
export function descrevePrescricao(item: {
  mode: ExerciseMode;
  sets: number;
  reps: string | null;
  durationSeconds: number | null;
}): string {
  return item.mode === 'TIME'
    ? formataDuracao(item.durationSeconds)
    : `${item.sets} × ${item.reps ?? '—'}`;
}

// ─── E11: rótulos em pt-BR, sempre com fallback pro inglês ───────────────────
// O catálogo veio em inglês e a tradução é incremental (onda 2 em andamento):
// cada campo cai no original quando ainda não tem tradução. Nunca mostrar vazio.

const GRUPO_MUSCULAR_PT: Record<string, string> = {
  back: 'Costas',
  cardio: 'Cardio',
  chest: 'Peito',
  'lower arms': 'Antebraços',
  'lower legs': 'Panturrilhas',
  neck: 'Pescoço',
  shoulders: 'Ombros',
  'upper arms': 'Braços',
  'upper legs': 'Pernas',
  waist: 'Abdômen',
};

export function grupoMuscular(ex: Pick<Exercise, 'bodyPart'>): string {
  return GRUPO_MUSCULAR_PT[ex.bodyPart] ?? ex.bodyPart;
}

type ComTraducao = {
  name?: string;
  namePt?: string | null;
  target?: string;
  targetPt?: string | null;
  equipment?: string | null;
  equipmentPt?: string | null;
};

function capitalizarPrimeira(texto: string): string {
  const limpo = texto.trim();
  if (!limpo) return '—';
  return limpo.charAt(0).toLocaleUpperCase('pt-BR') + limpo.slice(1);
}

export function nomeExercicio(ex: ComTraducao): string {
  const pt = ex.namePt?.trim();
  if (pt) return pt;
  return ex.name ? capitalizarPrimeira(ex.name) : '—';
}

export function musculoExercicio(ex: ComTraducao): string {
  return ex.targetPt?.trim() || ex.target || '—';
}

export function equipamentoExercicio(ex: ComTraducao): string {
  return ex.equipmentPt?.trim() || ex.equipment || '—';
}

/** "Peitoral · Barra"; exercício próprio pode não ter equipamento. */
export function resumoExercicio(ex: ComTraducao): string {
  return [musculoExercicio(ex), equipamentoExercicio(ex)]
    .filter((detalhe) => detalhe !== '—')
    .join(' · ');
}
