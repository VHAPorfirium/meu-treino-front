'use client';

import { useState } from 'react';
import type { ProgressPhoto } from '@/lib/types';
import {
  describeInterval,
  groupByMonth,
  labelPhotos,
  photoDay,
  sortByDate,
} from '@/lib/evolution/photos';
import { FormField } from '@/components/ui/form-field';
import { ProgressPhotoImage } from '@/components/ui/progress-photo-image';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { PhotoOverlay } from './photo-overlay';
import { PhotoTimelineItem } from './photo-timeline-item';

type ComparisonMode = 'side-by-side' | 'overlay';

/** Fotos de progresso: duas datas lado a lado e a linha do tempo por mês. */
export function PhotoEvolution({
  photos,
  onDelete,
}: {
  photos: ProgressPhoto[];
  /** Só o aluno apaga as próprias fotos. */
  onDelete?: (photo: ProgressPhoto) => Promise<void>;
}) {
  return (
    <div className="space-y-6">
      {photos.length >= 2 ? (
        <PhotoComparison photos={sortByDate(photos)} />
      ) : (
        <p className="rounded-xl bg-chip p-4 text-sm font-semibold text-muted">
          Com a segunda foto, dá para comparar as duas lado a lado.
        </p>
      )}
      <div className="space-y-5">
        {groupByMonth(photos).map(({ month, photos: monthPhotos }) => (
          <div key={month}>
            <h4 className="mb-2.5 text-sm font-extrabold text-ink">{month}</h4>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {monthPhotos.map((photo) => (
                <PhotoTimelineItem key={photo.id} photo={photo} onDelete={onDelete} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function PhotoComparison({ photos }: { photos: ProgressPhoto[] }) {
  const [chosenBeforeId, setChosenBeforeId] = useState<string | null>(null);
  const [chosenAfterId, setChosenAfterId] = useState<string | null>(null);
  const [mode, setMode] = useState<ComparisonMode>('side-by-side');

  // sem escolha (ou se a escolhida foi apagada): a primeira contra a mais recente
  const beforePhoto = photos.find(({ id }) => id === chosenBeforeId) ?? photos[0];
  const afterPhoto = photos.find(({ id }) => id === chosenAfterId) ?? photos[photos.length - 1];
  const options = labelPhotos(photos);

  return (
    <div className="space-y-3">
      <SegmentedControl<ComparisonMode>
        options={[
          { value: 'side-by-side', label: 'Lado a lado' },
          { value: 'overlay', label: 'Uma sobre a outra' },
        ]}
        selectedValue={mode}
        onChange={setMode}
      />
      <div className="grid grid-cols-2 gap-3">
        <PhotoSelect
          label="Antes"
          options={options}
          selectedId={beforePhoto.id}
          onChange={setChosenBeforeId}
        />
        <PhotoSelect
          label="Depois"
          options={options}
          selectedId={afterPhoto.id}
          onChange={setChosenAfterId}
        />
      </div>
      {mode === 'side-by-side' ? (
        <div className="grid grid-cols-2 gap-3">
          <ProgressPhotoImage
            src={beforePhoto.url}
            alt={`Antes, ${photoDay(beforePhoto)}`}
            className="aspect-[3/4] w-full rounded-xl object-cover"
          />
          <ProgressPhotoImage
            src={afterPhoto.url}
            alt={`Depois, ${photoDay(afterPhoto)}`}
            className="aspect-[3/4] w-full rounded-xl object-cover"
          />
        </div>
      ) : (
        <div className="mx-auto max-w-sm">
          <PhotoOverlay beforePhoto={beforePhoto} afterPhoto={afterPhoto} />
        </div>
      )}
      <p className="text-center text-sm font-bold text-ink">
        {describeInterval(beforePhoto, afterPhoto)}
      </p>
    </div>
  );
}

function PhotoSelect({
  label,
  options,
  selectedId,
  onChange,
}: {
  label: string;
  options: { id: string; label: string }[];
  selectedId: string;
  onChange: (photoId: string) => void;
}) {
  return (
    <FormField label={label}>
      {(controlProps) => (
        <select
          {...controlProps}
          value={selectedId}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  );
}
