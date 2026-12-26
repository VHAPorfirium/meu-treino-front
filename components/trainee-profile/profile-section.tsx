import type { ReactNode } from 'react';

/** Parte da ficha: mesmo card, mesmo título e uma ação opcional à direita. */
export function ProfileSection({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="min-w-0 scroll-mt-28 rounded-2xl border border-line bg-card p-4 sm:p-5 md:scroll-mt-6"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-ink">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
