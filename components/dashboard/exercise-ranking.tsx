import type { ProgressSummary } from '@/lib/types';

/** Exercícios que os alunos mais pulam ou trocam, do mais frequente para o menos. */
export function ExerciseRanking({ ranking }: { ranking: ProgressSummary['ranking'] }) {
  const highestCount = Math.max(...ranking.map((rankedExercise) => rankedExercise.count), 1);

  return (
    <div className="space-y-3.5">
      {ranking.map((rankedExercise) => {
        const isSkip = rankedExercise.type === 'skip';
        return (
          <div key={`${rankedExercise.type}-${rankedExercise.name}`} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 break-words font-semibold">{rankedExercise.name}</span>
              <span
                className={`shrink-0 text-xs font-extrabold ${isSkip ? 'text-skip' : 'text-replace'}`}
              >
                {rankedExercise.count}× {isSkip ? 'pulado' : 'trocado'}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-chip">
              <div
                className={`h-full rounded-full ${isSkip ? 'bg-skip' : 'bg-replace'}`}
                style={{ width: `${(rankedExercise.count / highestCount) * 100}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
