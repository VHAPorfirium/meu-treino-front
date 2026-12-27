'use client';

import { useEffect, useState } from 'react';
import { NavIcon } from './nav-icons';

/** Foto de progresso; se não abrir, um aviso no mesmo espaço em vez do ícone quebrado. */
export function ProgressPhotoImage({
  src,
  alt,
  className,
  compact = false,
}: {
  src: string;
  alt: string;
  className: string;
  compact?: boolean;
}) {
  const [hasFailed, setHasFailed] = useState(false);
  useEffect(() => setHasFailed(false), [src]);

  if (hasFailed) {
    return (
      <div
        className={`${className} flex flex-col items-center justify-center gap-1.5 bg-chip px-2 text-center text-muted`}
      >
        <NavIcon name="photos" className={compact ? 'h-5 w-5' : 'h-6 w-6'} />
        <p className="text-xs font-extrabold leading-tight text-ink">Foto indisponível</p>
        {!compact && (
          <p className="text-xs leading-snug text-muted2">Não deu para carregar a imagem.</p>
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} onError={() => setHasFailed(true)} />
  );
}
