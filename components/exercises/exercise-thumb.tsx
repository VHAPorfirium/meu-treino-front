'use client';

import { useState } from 'react';
import Image from 'next/image';
import { NavIcon } from '@/components/ui/nav-icons';

/** Miniatura do exercício; sem foto (ou se ela não abrir), o ícone no mesmo espaço. */
export function ExerciseThumb({
  url,
  className = 'h-11 w-11 rounded-xl',
}: {
  url: string | null;
  /** Tamanho e cantos. */
  className?: string;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);

  if (!url || url === brokenUrl) {
    return (
      <span
        className={`flex shrink-0 items-center justify-center bg-chip text-muted2 ${className}`}
      >
        <NavIcon name="catalog" className="h-6 w-6" />
      </span>
    );
  }
  return (
    <Image
      src={url}
      alt=""
      width={200}
      height={200}
      onError={() => setBrokenUrl(url)}
      className={`shrink-0 bg-white object-cover ${className}`}
      unoptimized
    />
  );
}
