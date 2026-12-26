'use client';

import { useCurrentTrainer } from '@/lib/trainee/current-trainer';
import { TraineeAvatar } from '@/components/dashboard/trainee-avatar';

/** Marca do personal no topo das telas do aluno. Some para quem não tem vínculo. */
export function TrainerSignature() {
  const { link, isLoading } = useCurrentTrainer();
  // reserva a linha enquanto carrega, para o conteúdo não descer depois
  if (isLoading) return <div aria-hidden className="mt-1 h-5" />;
  if (!link?.trainer) return null;

  return (
    <p className="mt-1 flex h-5 items-center gap-1.5 text-[13px] font-semibold text-muted">
      <TraineeAvatar name={link.trainer.name} size={20} />
      <span className="truncate">
        {/* em tela muito estreita sobra só o nome, que é o que importa */}
        <span className="max-[359px]:hidden">Treinando com </span>
        {link.trainer.name}
      </span>
    </p>
  );
}
