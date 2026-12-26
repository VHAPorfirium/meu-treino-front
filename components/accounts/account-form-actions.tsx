/** Cancelar e confirmar dos formulários abertos dentro de uma conta. */
export function AccountFormActions({
  submitLabel,
  isSaving,
  onCancel,
}: {
  submitLabel: string;
  isSaving: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className="min-h-[44px] rounded-xl bg-chip px-4 text-sm font-extrabold text-ink"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="min-h-[44px] rounded-xl bg-brand px-5 text-sm font-extrabold text-white disabled:opacity-60"
      >
        {isSaving ? 'Salvando…' : submitLabel}
      </button>
    </div>
  );
}
