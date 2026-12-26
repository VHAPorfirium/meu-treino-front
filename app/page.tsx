'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { userHome } from '@/lib/auth/storage';
import { AppLoading } from '@/components/layout/app-loading';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    router.replace(user ? userHome(user) : '/login');
  }, [user, loading, router]);

  return <AppLoading />;
}
