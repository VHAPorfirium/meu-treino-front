'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { triggerHaptic } from '@/lib/haptics';
import { NavIcon, type NavIconName } from '@/components/ui/nav-icons';

export function BottomNav({
  items,
}: {
  /** `alsoActiveFor`: outras rotas que acendem este item (ex.: histórico → Treinos). */
  items: { href: string; label: string; icon: NavIconName; alsoActiveFor?: string[] }[];
}) {
  const pathname = usePathname();

  // ativo = item cujo href (ou rota extra) é o prefixo MAIS LONGO da rota atual
  const matchesRoute = (route: string) => pathname === route || pathname.startsWith(route + '/');
  const activeHref = items
    .map((it) => ({
      href: it.href,
      matchedLength: Math.max(
        ...[it.href, ...(it.alsoActiveFor ?? [])].map((route) => (matchesRoute(route) ? route.length : -1)),
      ),
    }))
    .filter((candidate) => candidate.matchedLength >= 0)
    .sort((a, b) => b.matchedLength - a.matchedLength)[0]?.href;

  return (
    <nav
      aria-label="Navegação principal"
      className="safe-bottom sticky bottom-0 z-20 border-t border-line bg-paper/95 backdrop-blur transition-colors"
    >
      <div className="flex">
        {items.map((it) => {
          const active = it.href === activeHref;
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? 'page' : undefined}
              onClick={() => triggerHaptic('light')}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] tracking-tight font-extrabold transition active:scale-95 ${
                active ? 'text-brand-ink' : 'text-muted2 hover:text-ink'
              }`}
            >
              <NavIcon
                name={it.icon}
                className={`h-5 w-5 transition-transform ${active ? 'scale-110' : ''}`}
              />
              <span className="max-w-full truncate">{it.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
