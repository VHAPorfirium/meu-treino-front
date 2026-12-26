'use client';

import { useCallback } from 'react';
import { photosApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { ProgressPhotoImage } from '@/components/ui/progress-photo-image';
import { EmptyState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

/** Fotos de progresso que o aluno enviou pelo app. */
export function PhotosSection({
  id,
  traineeId,
  firstName,
  onAskForPhoto,
}: {
  id: string;
  traineeId: string;
  firstName: string;
  onAskForPhoto: () => void;
}) {
  const photos = useAsyncData(useCallback(() => photosApi.ofUser(traineeId), [traineeId]));

  return (
    <ProfileSection id={id} title="Fotos">
      <AsyncContent resource={photos} errorTitle="Não deu para carregar as fotos" isInline>
        {(sentPhotos) =>
          sentPhotos.length === 0 ? (
            <EmptyState
              title="Nenhuma foto ainda"
              action={{ label: 'Pedir por recado', onClick: onAskForPhoto }}
              isInline
            >
              As fotos de progresso que {firstName} enviar pelo app aparecem aqui.
            </EmptyState>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {sentPhotos.map((photo) => (
                <figure key={photo.id} className="overflow-hidden rounded-xl border border-line">
                  <ProgressPhotoImage
                    src={photo.url}
                    storagePath={photo.path}
                    alt={photo.note ?? 'Foto de progresso'}
                    className="aspect-[3/4] w-full object-cover"
                  />
                  <figcaption className="p-2.5">
                    <p className="text-[13px] font-extrabold">
                      {new Date(photo.takenAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                    {photo.note && (
                      <p className="break-words text-[13px] text-muted">{photo.note}</p>
                    )}
                  </figcaption>
                </figure>
              ))}
            </div>
          )
        }
      </AsyncContent>
    </ProfileSection>
  );
}
