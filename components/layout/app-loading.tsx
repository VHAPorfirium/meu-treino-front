/** Tela inteira enquanto o app confere o acesso ou abre uma área. */
export function AppLoading({ label = 'Carregando' }: { label?: string }) {
  return (
    <div role="status" className="app-shell safe-top safe-bottom items-center justify-center px-5 text-center">
      <p className="font-display text-[32px] font-extrabold uppercase tracking-[0.22em] text-brand motion-safe:animate-pulse">
        Ritmo
      </p>
      <p className="mt-3 text-sm font-semibold text-muted">{label}</p>
    </div>
  );
}
