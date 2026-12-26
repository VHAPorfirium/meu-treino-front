'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import type { Role } from '../types';
import { useAuth } from './auth-context';
import { roleHome } from './storage';
import { AppLoading } from '@/components/layout/app-loading';

// Guard client-side: garante que o usuário tem o papel esperado.
// A autorização real é enforçada pelo backend; aqui é só UX de navegação.
export function RequireRole({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/login');
    else if (user.mustChangePassword) router.replace('/trocar-senha');
    else if (user.role !== role) router.replace(roleHome(user.role));
  }, [user, loading, role, router]);

  if (loading || !user || user.mustChangePassword || user.role !== role) {
    return <AppLoading />;
  }
  return <>{children}</>;
}
