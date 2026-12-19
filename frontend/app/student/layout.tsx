'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { AppShell } from '@/components/layout/AppShell';
import { useLogout, useMe } from '@/lib/queries/auth';
import { useMySubjects } from '@/lib/queries/student';
import type { UserRole } from '@/lib/types';

function roleHome(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'FACULTY') return '/faculty';
  return '/student';
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isLoading, isError } = useMe();
  const logout = useLogout();
  const isStudent = user?.role === 'STUDENT';
  const { data: subjects = [] } = useMySubjects(isStudent);

  useEffect(() => {
    if (isLoading) return;
    if (isError || !user) {
      const next = pathname ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
      return;
    }
    if (user.role !== 'STUDENT') {
      router.replace(roleHome(user.role));
    }
  }, [isLoading, isError, user, pathname, router]);

  if (isLoading || !user || user.role !== 'STUDENT') {
    return (
      <div className="min-h-screen bg-bg text-fg">
        <div className="h-14 border-b border-border bg-surface" />
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <CardSkeletonList count={3} />
        </div>
      </div>
    );
  }

  return (
    <AppShell
      role="STUDENT"
      user={user}
      subjects={subjects}
      onSignOut={() => logout.mutateAsync()}
    >
      {children}
    </AppShell>
  );
}
