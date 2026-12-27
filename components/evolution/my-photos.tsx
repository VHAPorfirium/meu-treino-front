'use client';

import { useRef, useState } from 'react';
import type { ProgressPhoto } from '@/lib/types';
import { ApiError } from '@/lib/api/client';
import { photosApi } from '@/lib/api/endpoints';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { convertPhotoToJpeg } from '@/lib/media/to-jpeg';
import { describeUploadError } from '@/lib/media/upload-error';
import { ProfileSection } from '@/components/trainee-profile/profile-section';
import { AsyncContent } from '@/components/ui/async-content';
import { TextField } from '@/components/ui/form-field';
import { NavIcon } from '@/components/ui/nav-icons';
import { EmptyState, Notice } from '@/components/ui/screen-states';
import { PhotoEvolution } from './photo-evolution';

/** Lado maior: dá para comparar de perto sem ocupar o servidor com a foto original. */
const MAXIMUM_PHOTO_SIDE = 1600;

/** As fotos do próprio aluno: enviar, comparar e apagar. */
export function MyPhotos({ id }: { id: string }) {
  const photos = useAsyncData(photosApi.mine);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const openPhotoPicker = () => fileInputRef.current?.click();

  async function uploadPhoto(photoFile: File) {
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const photo = await convertPhotoToJpeg(photoFile, MAXIMUM_PHOTO_SIDE);
      if (!photo) {
        setErrorMessage('Esta foto não abre no navegador. Escolha em JPG, PNG ou WebP.');
        return;
      }
      await photosApi.send(photo, photoNote.trim());
      setPhotoNote('');
      await photos.reload();
    } catch (error) {
      setErrorMessage(describeUploadError(error));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function removePhoto(photo: ProgressPhoto) {
    setErrorMessage(null);
    try {
      await photosApi.remove(photo.id);
      photos.setData(
        (currentPhotos) =>
          currentPhotos?.filter((currentPhoto) => currentPhoto.id !== photo.id) ?? null,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError ? error.message : 'Não deu para apagar. Tente de novo.',
      );
    }
  }

  return (
    <ProfileSection id={id} title="Fotos">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => event.target.files?.[0] && void uploadPhoto(event.target.files[0])}
      />
      {errorMessage && (
        <div className="mb-3">
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        </div>
      )}
      <AsyncContent resource={photos} errorTitle="Não deu para carregar suas fotos" isInline>
        {(sentPhotos) =>
          sentPhotos.length === 0 ? (
            <EmptyState
              title="Nenhuma foto ainda"
              action={{
                label: isUploading ? 'Enviando…' : 'Escolher a primeira foto',
                onClick: openPhotoPicker,
              }}
              isInline
            >
              Tire uma hoje e compare daqui a algumas semanas. Só você e o seu personal veem.
            </EmptyState>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[160px] flex-1">
                  <TextField
                    label="Observação (opcional)"
                    value={photoNote}
                    onChange={(event) => setPhotoNote(event.target.value)}
                    placeholder="Ex.: de frente"
                  />
                </div>
                <button
                  type="button"
                  onClick={openPhotoPicker}
                  disabled={isUploading}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-inverse px-5 text-[15px] font-extrabold text-on-inverse disabled:opacity-60"
                >
                  <NavIcon name="photos" />
                  {isUploading ? 'Enviando…' : 'Nova foto'}
                </button>
              </div>
              <PhotoEvolution photos={sentPhotos} onDelete={removePhoto} />
              <p className="text-center text-[13px] font-medium text-muted">
                Suas fotos são privadas: só você e o seu personal atual veem.
              </p>
            </div>
          )
        }
      </AsyncContent>
    </ProfileSection>
  );
}
