import { Button } from '@/components/ui/button';

/** Ao voltar para uma sessão aberta, mostra onde o aluno parou e leva até lá. */
export function ResumeSessionCard({
  currentExerciseName,
  onResume,
}: {
  /** `undefined` quando todos os exercícios já foram marcados e só falta finalizar. */
  currentExerciseName: string | undefined;
  onResume: () => void;
}) {
  return (
    <section className="rounded-2xl border-2 border-brand bg-card p-4">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-brand-ink">
        Treino em andamento
      </p>
      <p className="mt-1 text-sm font-extrabold text-ink">
        {currentExerciseName
          ? `Próximo exercício: ${currentExerciseName}`
          : 'Tudo marcado! Só falta finalizar o treino.'}
      </p>
      <Button className="mt-3 w-full" onClick={onResume}>
        {currentExerciseName ? '▶ Continuar de onde parei' : 'Ir para finalizar'}
      </Button>
    </section>
  );
}
