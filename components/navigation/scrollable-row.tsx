'use client';

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { NavIcon } from '@/components/ui/nav-icons';

const EDGE_TOLERANCE_IN_PIXELS = 4;

const TONE_CLASS_NAMES = {
  inverse: { fade: 'from-inverse via-inverse/90', button: 'bg-white/15 text-on-inverse' },
  card: { fade: 'from-card via-card/90', button: 'bg-chip text-ink' },
} as const;

/**
 * Fila de abas que rola na horizontal: a aba atual (`data-active`) fica sempre
 * visível, e uma seta avisa quando há mais abas fora da tela.
 */
export function ScrollableRow({
  activeKey,
  tone,
  className = '',
  children,
}: {
  /** Muda junto com a aba atual, para trazê-la de volta à vista. */
  activeKey: string;
  tone: keyof typeof TONE_CLASS_NAMES;
  className?: string;
  children: ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateHints = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const hiddenOnRight = row.scrollWidth - row.clientWidth - row.scrollLeft;
    setCanScrollLeft(row.scrollLeft > EDGE_TOLERANCE_IN_PIXELS);
    setCanScrollRight(hiddenOnRight > EDGE_TOLERANCE_IN_PIXELS);
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const resizeObserver = new ResizeObserver(updateHints);
    resizeObserver.observe(row);
    row.addEventListener('scroll', updateHints, { passive: true });
    return () => {
      resizeObserver.disconnect();
      row.removeEventListener('scroll', updateHints);
    };
  }, [updateHints]);

  useEffect(() => {
    const row = rowRef.current;
    const activeItem = row?.querySelector<HTMLElement>('[data-active="true"]');
    if (!row || !activeItem) return;
    // rola só a fila; `scrollIntoView` moveria a página junto
    const offsetInRow =
      activeItem.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    row.scrollTo({ left: offsetInRow - (row.clientWidth - activeItem.offsetWidth) / 2 });
    updateHints();
  }, [activeKey, updateHints]);

  function scrollRow(direction: 1 | -1) {
    const row = rowRef.current;
    row?.scrollBy({ left: direction * row.clientWidth * 0.65, behavior: 'smooth' });
  }

  const { fade, button } = TONE_CLASS_NAMES[tone];
  const hintButtonClassName = `pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full transition active:scale-90 ${button}`;

  return (
    <div className="relative min-w-0">
      <div ref={rowRef} className={`no-scrollbar flex overflow-x-auto ${className}`}>
        {children}
      </div>
      {canScrollLeft && (
        <div className={`pointer-events-none absolute inset-y-0 left-0 flex items-center bg-gradient-to-r to-transparent pr-5 ${fade}`}>
          <button
            type="button"
            onClick={() => scrollRow(-1)}
            aria-label="Ver opções anteriores"
            className={hintButtonClassName}
          >
            <NavIcon name="chevron-left" />
          </button>
        </div>
      )}
      {canScrollRight && (
        <div className={`pointer-events-none absolute inset-y-0 right-0 flex items-center bg-gradient-to-l to-transparent pl-5 ${fade}`}>
          <button
            type="button"
            onClick={() => scrollRow(1)}
            aria-label="Ver mais opções"
            className={hintButtonClassName}
          >
            <NavIcon name="chevron-right" />
          </button>
        </div>
      )}
    </div>
  );
}
