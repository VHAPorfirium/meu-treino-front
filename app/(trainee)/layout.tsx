'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { RequireRole } from '@/lib/auth/require-role';
import { BottomNav } from '@/components/layout/bottom-nav';
import type { NavIconName } from '@/components/ui/nav-icons';
import { CurrentTrainerProvider } from '@/lib/trainee/current-trainer';

const TRAINEE_NAVIGATION_ITEMS: {
  href: string;
  label: string;
  icon: NavIconName;
  alsoActiveFor?: string[];
}[] = [
  { href: '/treino', label: 'Hoje', icon: 'today' },
  { href: '/treino/meus', label: 'Treinos', icon: 'workouts', alsoActiveFor: ['/treino/historico'] },
  { href: '/treino/evolucao', label: 'Evolução', icon: 'evolution' },
  { href: '/treino/conquistas', label: 'Conquistas', icon: 'achievements' },
  { href: '/treino/recados', label: 'Recados', icon: 'notes' },
];

export default function TraineeLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // durante a execução do treino o menu some (modo foco)
  const isInWorkoutSession = pathname.startsWith('/treino/sessao/');

  return (
    <RequireRole role="TRAINEE">
      <div className="app-shell">
        <main className="min-w-0 flex-1">
          <CurrentTrainerProvider>{children}</CurrentTrainerProvider>
        </main>
        {!isInWorkoutSession && <BottomNav items={TRAINEE_NAVIGATION_ITEMS} />}
      </div>
    </RequireRole>
  );
}
