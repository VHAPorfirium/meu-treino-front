'use client';

import type { ProgressPhoto } from '@/lib/types';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { PhotoEvolution } from '@/components/evolution/photo-evolution';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { ProfileSection } from './profile-section';

/** Fotos de progresso que o aluno enviou pelo app. */
export function PhotosSection({
  id,
  photos,
  firstName,
  onAskForPhoto,
}: {
  id: string;
  photos: AsyncResource<ProgressPhoto[]>;
  firstName: string;
  onAskForPhoto: () => void;
}) {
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
            <PhotoEvolution photos={sentPhotos} />
          )
        }
      </AsyncContent>
    </ProfileSection>
  );
}
