export interface ChartPoint {
  dayKey: string;
  value: number;
}

/** Posição de cada ponto em % da área do gráfico, a partir do canto de baixo à esquerda. */
export interface ChartScale {
  /** Valores redondos das linhas de apoio, de baixo para cima. */
  ticks: number[];
  positionOf: (point: ChartPoint) => { left: number; bottom: number };
}

const NICE_STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200];
const MAXIMUM_INTERVALS = 4;

/**
 * Escala com o tempo de verdade na horizontal (duas semanas paradas ocupam duas semanas)
 * e, na vertical, só a faixa dos valores: do zero, a linha pareceria sempre reta.
 */
export function buildChartScale(points: ChartPoint[]): ChartScale {
  const values = points.map(({ value }) => value);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const step =
    NICE_STEPS.find((niceStep) => highest - lowest <= niceStep * (MAXIMUM_INTERVALS - 1)) ??
    Math.ceil((highest - lowest) / MAXIMUM_INTERVALS);
  const bottomTick = Math.floor(lowest / step) * step;
  // valores todos iguais ainda precisam de um intervalo para a linha ficar no meio
  const topTick = Math.max(Math.ceil(highest / step) * step, bottomTick + step);
  const tickCount = Math.round((topTick - bottomTick) / step) + 1;

  const firstTime = Date.parse(points[0].dayKey);
  const totalTime = Date.parse(points[points.length - 1].dayKey) - firstTime;

  return {
    ticks: Array.from({ length: tickCount }, (_, index) => bottomTick + index * step),
    positionOf: ({ dayKey, value }) => ({
      left: totalTime === 0 ? 50 : ((Date.parse(dayKey) - firstTime) / totalTime) * 100,
      bottom: ((value - bottomTick) / (topTick - bottomTick)) * 100,
    }),
  };
}
