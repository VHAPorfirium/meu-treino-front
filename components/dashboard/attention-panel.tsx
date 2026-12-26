'use client';

import Link from 'next/link';
import type { AttentionItem } from '@/lib/types';
import type { AsyncResource } from '@/lib/hooks/use-async-data';
import { AsyncContent } from '@/components/ui/async-content';
import { EmptyState } from '@/components/ui/screen-states';
import { TraineeAvatar } from './trainee-avatar';

/** "Precisa de atenção": quem parou de treinar ou vive pulando o mesmo exercício. */
export function AttentionPanel({
  attentionItems,
}: {
  attentionItems: AsyncResource<AttentionItem[]>;
}) {
  return (
    <section className="rounded-2xl border border-line bg-card p-4 sm:p-5">
      <h2 className="mb-3 text-base font-extrabold">Precisa de atenção</h2>
      <AsyncContent resource={attentionItems} errorTitle="Não deu para carregar os alertas" isInline>
        {(loadedItems) =>
          loadedItems.length === 0 ? (
            <EmptyState title="Nenhum alerta" isInline>
              Aqui aparece quem parou de treinar ou vive pulando o mesmo exercício.
            </EmptyState>
          ) : (
            <div className="divide-y divide-line">
              {loadedItems.map((attentionItem) => (
                <AttentionRow key={`${attentionItem.userId}-${attentionItem.kind}`} attentionItem={attentionItem} />
              ))}
            </div>
          )
        }
      </AsyncContent>
    </section>
  );
}

function AttentionRow({ attentionItem }: { attentionItem: AttentionItem }) {
  const isInactive = attentionItem.kind === 'inactive';
  const profileHref = `/dashboard/alunos?aluno=${attentionItem.userId}`;
  return (
    <div className="flex items-center gap-3 py-2.5">
      <TraineeAvatar name={attentionItem.userName} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-extrabold">{attentionItem.userName}</p>
        <p className={`truncate text-[13px] font-semibold ${isInactive ? 'text-skip' : 'text-muted'}`}>
          {attentionItem.description}
        </p>
      </div>
      <Link
        href={isInactive ? `${profileHref}&aba=notes` : profileHref}
        className="inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-chip px-3.5 text-[13px] font-extrabold text-ink"
      >
        {isInactive ? 'Recado' : 'Ver'}
      </Link>
    </div>
  );
}
