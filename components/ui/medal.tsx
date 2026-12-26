/** Medalha das conquistas, desenhada no lugar do emoji (que muda em cada aparelho). */
export function Medal({ size = 48, isLocked = false }: { size?: number; isLocked?: boolean }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      aria-hidden
      className={isLocked ? 'text-muted2' : 'text-gold'}
    >
      <path d="M14 3h8l5 14-7 4zM34 3h-8l-5 14 7 4z" fill="currentColor" opacity={0.45} />
      <circle cx="24" cy="31" r="14" fill="currentColor" />
      <circle cx="24" cy="31" r="10.5" fill="none" stroke="rgb(var(--color-card))" strokeWidth={1.5} />
      <path
        d="m24 24 2.2 4.4 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7z"
        fill="rgb(var(--color-card))"
      />
    </svg>
  );
}
