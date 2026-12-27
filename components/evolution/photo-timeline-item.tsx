'use client';

import { useState } from 'react';
import type { ProgressPhoto } from '@/lib/types';
import { photoDay } from '@/lib/evolution/photos';
import { ProgressPhotoImage } from '@/components/ui/progress-photo-image';

export function PhotoTimelineItem({
  photo,
  onDelete,
}: {
  photo: ProgressPhoto;
  onDelete?: (photo: ProgressPhoto) => Promise<void>;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  async function confirmDeletion() {
    setIsDeleting(true);
    await onDelete?.(photo);
    setIsDeleting(false);
    setIsConfirming(false);
  }

  return (
    <li className="min-w-0 overflow-hidden rounded-xl border border-line">
      <div className="relative">
        <ProgressPhotoImage
          src={photo.url}
          alt={photo.note ?? `Foto de progresso, ${photoDay(photo)}`}
          className="aspect-[3/4] w-full object-cover"
        />
        {isConfirming && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 p-3 text-center">
            <p className="text-sm font-extrabold text-white">Apagar esta foto?</p>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void confirmDeletion()}
              className="min-h-[44px] w-full rounded-xl bg-brand text-sm font-extrabold text-white disabled:opacity-60"
            >
              {isDeleting ? 'Apagando…' : 'Apagar'}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setIsConfirming(false)}
              className="min-h-[44px] w-full rounded-xl bg-white/20 text-sm font-extrabold text-white"
            >
              Manter
            </button>
          </div>
        )}
      </div>
      <div className="px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[13px] font-extrabold text-ink">{photoDay(photo)}</p>
          {onDelete && (
            <button
              type="button"
              onClick={() => setIsConfirming(true)}
              aria-label={`Apagar a foto de ${photoDay(photo)}`}
              className="min-h-[40px] text-[13px] font-bold text-muted underline"
            >
              Apagar
            </button>
          )}
        </div>
        {photo.note && <p className="break-words text-[13px] text-muted">{photo.note}</p>}
      </div>
    </li>
  );
}
