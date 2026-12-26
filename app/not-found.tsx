import { EmptyState } from '@/components/ui/screen-states';

/** Endereço que não existe. */
export default function NotFound() {
  return (
    <main className="app-shell safe-top safe-bottom justify-center px-5">
      <EmptyState
        icon="search"
        title="Esta página não existe"
        action={{ label: 'Voltar ao início', href: '/' }}
      >
        O endereço pode ter mudado ou estar incompleto.
      </EmptyState>
    </main>
  );
}
