'use client';

import { type ReactNode, useState } from 'react';
import Image from 'next/image';
import type { Exercise } from '@/lib/types';
import { pickExerciseMedia } from '@/lib/exercicios/midia';
import { grupoMuscular, nomeExercicio } from '@/lib/exercicios/modo';
import { NavIcon } from '@/components/ui/nav-icons';

const MEDIA_CLASS_NAME = 'max-h-[60dvh] w-full rounded-3xl border border-line object-contain';

/** Vídeo, animação ou foto do exercício. Sem nenhum, um cartão curto com o grupo muscular. */
export function ExerciseMediaView({
  exercise,
  whenThereIsNone,
}: {
  exercise: Exercise;
  /** O que a pessoa pode fazer sem foto nem vídeo. */
  whenThereIsNone: ReactNode;
}) {
  const [brokenUrls, setBrokenUrls] = useState<string[]>([]);
  const media = pickExerciseMedia(exercise, brokenUrls);

  if (!media) {
    return (
      <div className="flex items-center gap-4 rounded-3xl border border-line bg-card p-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-chip text-ink">
          <NavIcon name="catalog" className="h-8 w-8" />
        </span>
        <div className="min-w-0">
          <p className="text-base font-extrabold text-ink">{grupoMuscular(exercise)}</p>
          <p className="mt-0.5 text-sm font-medium leading-snug text-muted">{whenThereIsNone}</p>
        </div>
      </div>
    );
  }

  const skipBrokenMedia = () => setBrokenUrls((currentUrls) => [...currentUrls, media.url]);
  return media.kind === 'video' ? (
    <video
      key={media.url}
      src={media.url}
      poster={media.posterUrl ?? undefined}
      aria-label={`Vídeo de ${nomeExercicio(exercise)}`}
      onError={skipBrokenMedia}
      controls
      loop
      muted
      playsInline
      preload="metadata"
      className={`bg-black ${MEDIA_CLASS_NAME}`}
    />
  ) : (
    <Image
      src={media.url}
      alt={nomeExercicio(exercise)}
      width={420}
      height={420}
      onError={skipBrokenMedia}
      className={`min-h-[240px] bg-white ${MEDIA_CLASS_NAME}`}
      unoptimized
      priority
    />
  );
}
