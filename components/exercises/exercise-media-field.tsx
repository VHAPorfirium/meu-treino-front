'use client';

import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import {
  ACCEPTED_MEDIA_TYPES,
  describeMediaProblem,
  isVideoFile,
  type ExerciseMedia,
} from '@/lib/exercicios/midia';
import { FormField } from '@/components/ui/form-field';
import { NavIcon } from '@/components/ui/nav-icons';

/** `undefined` = fica como está; `null` = tirar a que existe. */
export type MediaChoice = File | null | undefined;

const BUTTON_CLASS_NAME = 'min-h-[44px] rounded-xl px-4 text-sm font-extrabold';

/** Uma foto ou um vídeo do exercício, com prévia antes de salvar. */
export function ExerciseMediaField({
  currentMedia,
  choice,
  error,
  onChange,
  onProblem,
}: {
  /** O que o exercício já tem hoje. */
  currentMedia: ExerciseMedia | null;
  choice: MediaChoice;
  error?: string;
  onChange: (choice: MediaChoice) => void;
  onProblem: (problem: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chosenMedia = usePreview(choice);
  const visibleMedia = choice === undefined ? currentMedia : chosenMedia;

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const [file] = Array.from(event.target.files ?? []);
    // permite escolher o mesmo arquivo de novo depois de tirar
    event.target.value = '';
    if (!file) return;
    const problem = describeMediaProblem(file);
    if (problem) onProblem(problem);
    else onChange(file);
  }

  return (
    <FormField
      label="Foto ou vídeo (opcional)"
      error={error}
      hint="O aluno vê na tela do exercício. Vídeo curto, até 50 MB."
    >
      {({ className: _className, id, ...controlProps }) => (
        <div className="flex flex-wrap items-center gap-3">
          {visibleMedia && <MediaPreview media={visibleMedia} />}
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_MEDIA_TYPES}
            onChange={chooseFile}
            className="hidden"
            tabIndex={-1}
          />
          <button
            {...controlProps}
            id={id}
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-2 bg-chip text-ink ${BUTTON_CLASS_NAME}`}
          >
            <NavIcon name="photos" className="h-5 w-5" />
            {visibleMedia ? 'Trocar' : 'Escolher arquivo'}
          </button>
          {visibleMedia && (
            <button
              type="button"
              onClick={() => onChange(currentMedia ? null : undefined)}
              className={`text-brand-ink ${BUTTON_CLASS_NAME}`}
            >
              Tirar
            </button>
          )}
        </div>
      )}
    </FormField>
  );
}

function MediaPreview({ media }: { media: ExerciseMedia }) {
  const className = 'h-24 w-24 shrink-0 rounded-2xl border border-line object-cover';
  return media.kind === 'video' ? (
    <video
      src={media.url}
      poster={media.posterUrl ?? undefined}
      aria-label="Prévia do vídeo"
      muted
      playsInline
      preload="metadata"
      className={`bg-black ${className}`}
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={media.url} alt="Prévia da foto" className={`bg-white ${className}`} />
  );
}

function usePreview(choice: MediaChoice): ExerciseMedia | null {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!choice) return;
    const objectUrl = URL.createObjectURL(choice);
    setPreviewUrl(objectUrl);
    return () => {
      setPreviewUrl(null);
      URL.revokeObjectURL(objectUrl);
    };
  }, [choice]);

  if (!choice || !previewUrl) return null;
  return isVideoFile(choice)
    ? { kind: 'video', url: previewUrl, posterUrl: null }
    : { kind: 'image', url: previewUrl };
}
