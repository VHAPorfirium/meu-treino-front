/**
 * Botão do cabeçalho que abre um cadastro. Com o formulário aberto ele fica discreto:
 * a ação principal passa a ser o botão de salvar.
 */
export function FormToggleButton({
  label,
  isOpen,
  onToggle,
}: {
  label: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className={`min-h-[44px] rounded-xl px-4 text-sm font-extrabold transition active:scale-95 ${
        isOpen ? 'bg-chip text-ink' : 'bg-brand text-white shadow-brand'
      }`}
    >
      {isOpen ? 'Fechar' : label}
    </button>
  );
}
