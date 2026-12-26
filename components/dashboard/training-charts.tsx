import { EmptyState } from '@/components/ui/screen-states';

/** Um quadrado por dia dos últimos 30: treinou, deixou em aberto ou não treinou. */
export function TrainingHeatmap({ cells }: { cells: { date: string; level: number }[] }) {
  const color = (lvl: number) => (lvl >= 3 ? 'bg-done' : lvl === 2 ? 'bg-skip' : 'bg-chip');
  if (cells.length === 0)
    return (
      <EmptyState title="Nenhum treino nos últimos 30 dias" isInline>
        Cada dia treinado pinta um quadrado aqui.
      </EmptyState>
    );
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}>
      {cells.map((c) => (
        <div key={c.date} title={c.date} className={`h-6 rounded-md ${color(c.level)}`} />
      ))}
    </div>
  );
}

export function TrainingHeatmapLegend() {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-muted2">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-done" /> treino completo
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-skip" /> em aberto
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded bg-chip" /> sem treino
      </span>
    </div>
  );
}

/** Carga usada em cada sessão de um exercício; a mais recente fica em destaque. */
export function LoadBars({ points }: { points: { label: string; kg: number }[] }) {
  const max = Math.max(...points.map((p) => p.kg), 1);
  return (
    <div className="flex h-44 items-end gap-2">
      {points.map((p, i) => {
        const last = i === points.length - 1;
        const pct = Math.max(0, Math.min(100, (p.kg / max) * 100));
        return (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className="font-display text-xs font-extrabold">{p.kg}</span>
            <div className="flex w-full flex-1 items-end">
              <div
                className={`w-full rounded-t-lg ${last ? 'bg-brand' : 'bg-ink'}`}
                style={{ height: `${pct}%`, minHeight: 4 }}
              />
            </div>
            <span className="text-xs font-bold text-muted2">{p.label}</span>
          </div>
        );
      })}
    </div>
  );
}
