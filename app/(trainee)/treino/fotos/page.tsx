'use client';

import { useRef, useState } from 'react';
import type { ProgressPhoto } from '@/lib/types';
import { convertPhotoToJpeg } from '@/lib/media/to-jpeg';
import { describeUploadError } from '@/lib/media/upload-error';
import { photosApi } from '@/lib/api/endpoints';
import { ApiError } from '@/lib/api/client';
import { AppHeader } from '@/components/layout/app-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { SectionTitle } from '@/components/trainee/section-title';
import { PhotoComparison } from '@/components/trainee/photo-comparison';
import { ProgressPhotoImage } from '@/components/ui/progress-photo-image';
import { useAsyncData } from '@/lib/hooks/use-async-data';
import { EmptyState, ErrorState, LoadingState, Notice } from '@/components/ui/screen-states';
import { NavIcon } from '@/components/ui/nav-icons';

const formatShortDate = (isoDate: string) =>
  new Date(isoDate).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '').toUpperCase();

/** Lado maior: dá para comparar de perto sem ocupar o servidor com a foto original. */
const MAXIMUM_PHOTO_SIDE = 1600;

type PhotosView = 'comparison' | 'timeline';

/**
 * Fotos de progresso: comparador antes × depois e linha do tempo.
 */
export default function FotosPage() {
  const loadedPhotos = useAsyncData(photosApi.mine);
  const { data: photos, setData: setPhotos } = loadedPhotos;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState('');
  const [selectedView, setSelectedView] = useState<PhotosView>('comparison');
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      await loadedPhotos.reload();
    } catch (error) {
      setErrorMessage(describeUploadError(error));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function confirmRemovePhoto(photo: ProgressPhoto) {
    setDeletingId(photo.id);
    setErrorMessage(null);
    try {
      await photosApi.remove(photo.id);
      setConfirmDeleteId(null);
      setPhotos((currentPhotos) => currentPhotos?.filter((currentPhoto) => currentPhoto.id !== photo.id) ?? null);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Não deu para apagar');
    } finally {
      setDeletingId(null);
    }
  }

  const photosByDate = [...(photos ?? [])].sort(
    (first, second) => new Date(first.takenAt).getTime() - new Date(second.takenAt).getTime(),
  );
  const oldestPhoto = photosByDate[0];
  const newestPhoto = photosByDate[photosByDate.length - 1];
  const newestFirstPhotos = [...photosByDate].reverse();

  return (
    <>
      <AppHeader title="Fotos" />
      <div className="space-y-3.5 p-4 pb-28">
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <input
            value={photoNote}
            onChange={(event) => setPhotoNote(event.target.value)}
            placeholder="Observação (opcional)"
            className="min-w-0 flex-1 rounded-xl border border-line bg-card px-3.5 py-2.5 text-base font-medium text-ink placeholder:text-muted2 focus:border-brand focus:outline-none"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => event.target.files?.[0] && uploadPhoto(event.target.files[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-[15px] font-extrabold text-white disabled:opacity-50"
          >
            <NavIcon name="photos" />
            {isUploading ? 'Enviando…' : 'Nova foto'}
          </button>
        </div>

        {errorMessage && (
          <Notice tone="error" onDismiss={() => setErrorMessage(null)}>
            {errorMessage}
          </Notice>
        )}
        {photos === null && loadedPhotos.hasFailed && (
          <ErrorState
            title="Não deu para carregar suas fotos"
            onRetry={() => void loadedPhotos.reload()}
          />
        )}
        {photos === null && !loadedPhotos.hasFailed && <LoadingState />}
        {photos?.length === 0 && (
          <EmptyState icon="photos" title="Nenhuma foto ainda">
            Tire a primeira hoje e compare daqui a algumas semanas.
          </EmptyState>
        )}

        {photos && photos.length > 0 && (
          <>
            <SegmentedControl<PhotosView>
              options={[
                { value: 'comparison', label: 'Antes × Depois' },
                { value: 'timeline', label: 'Linha do tempo' },
              ]}
              selectedValue={selectedView}
              onChange={setSelectedView}
            />

            {selectedView === 'comparison' &&
              (photosByDate.length >= 2 ? (
                <PhotoComparison beforePhoto={oldestPhoto} afterPhoto={newestPhoto} />
              ) : (
                <p className="rounded-2xl bg-chip p-4 text-center text-sm font-bold text-muted">
                  Adicione mais uma foto para comparar o antes e o depois.
                </p>
              ))}

            <section>
              <SectionTitle>Todas as fotos · {photos.length}</SectionTitle>
              <div className={`grid gap-2 ${selectedView === 'timeline' ? 'grid-cols-2' : 'grid-cols-3'}`}>
                {newestFirstPhotos.map((photo) => {
                  const isConfirming = confirmDeleteId === photo.id;
                  const isDeleting = deletingId === photo.id;
                  return (
                    <figure key={photo.id} className="relative overflow-hidden rounded-2xl bg-chip">
                      <ProgressPhotoImage
                        src={photo.url}
                        alt={photo.note ?? 'Foto de progresso'}
                        className="aspect-[3/4] w-full object-cover"
                        compact={selectedView === 'comparison'}
                      />
                      {isConfirming ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 p-2 text-center">
                          <p className="text-[13px] font-extrabold text-white">Apagar foto?</p>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-white/20 px-2.5 py-1 text-xs font-extrabold text-white"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void confirmRemovePhoto(photo)}
                              className="rounded-lg bg-brand px-2.5 py-1 text-xs font-extrabold text-white disabled:opacity-50"
                            >
                              {isDeleting ? '…' : 'Sim'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <figcaption className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                          <span className="truncate rounded-md bg-black/45 px-1.5 py-0.5 text-xs font-extrabold text-white">
                            {formatShortDate(photo.takenAt)}
                            {selectedView === 'timeline' && photo.note ? ` · ${photo.note}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(photo.id)}
                            aria-label="Apagar foto"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-black/45 text-white"
                          >
                            <NavIcon name="close" className="h-3.5 w-3.5" />
                          </button>
                        </figcaption>
                      )}
                    </figure>
                  );
                })}
              </div>
            </section>
            <p className="text-center text-xs text-muted2">
              Suas fotos são privadas: só você e seu personal atual veem.
            </p>
          </>
        )}
      </div>
    </>
  );
}
