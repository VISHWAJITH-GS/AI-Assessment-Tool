'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { api } from '@/api';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { SubjectOut, UserOut, UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';

interface NavLink {
  label: string;
  href: string;
  exact?: boolean;
  title?: string;
}

function getNavLinks(role: UserRole, subjects: SubjectOut[] = []): NavLink[] {
  if (role === 'ADMIN') {
    return [
      { label: 'Users', href: '/admin', exact: true },
      { label: 'Subjects', href: '/admin/subjects' },
      { label: 'Audit log', href: '/admin/audit-log' },
    ];
  }
  if (role === 'FACULTY') {
    return [
      { label: 'Assignments', href: '/faculty', exact: true },
      { label: 'New assignment', href: '/faculty/assignments/new' },
    ];
  }
  return [
    { label: 'Dashboard', href: '/student', exact: true },
    ...subjects.map((s) => ({
      label: s.code,
      href: `/student/subjects/${s.id}`,
      title: s.name,
    })),
  ];
}

function homeForRole(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'FACULTY') return '/faculty';
  return '/student';
}

interface AppShellProps {
  role: UserRole;
  user: UserOut;
  subjects?: SubjectOut[];
  onSignOut?: () => Promise<unknown> | void;
  children: React.ReactNode;
}

export function AppShell({ role, user, subjects = [], onSignOut, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 4);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const links = getNavLinks(role, subjects);
  const isActive = (link: NavLink) =>
    link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);

  async function handleSignOut() {
    if (onSignOut) {
      await onSignOut();
    } else {
      await api.post('/auth/logout').catch(() => {});
    }
    router.replace('/login');
  }

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-fg"
      >
        Skip to main content
      </a>

      <header
        className={cn(
          'sticky top-0 z-30 border-b border-border bg-surface transition-shadow duration-150',
          scrolled && 'shadow-sm'
        )}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={drawerOpen}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-bg text-fg md:hidden"
              >
                {drawerOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
              </button>
              <Link href={homeForRole(role)} className="flex items-center gap-2.5 shrink-0">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-fg">
                  <GraduationCap className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-heading text-sm font-semibold text-fg whitespace-nowrap">
                  TCE Assessment
                </span>
              </Link>
            </div>

            <nav aria-label={`${role.toLowerCase()} navigation`} className="hidden md:flex items-center gap-1 overflow-x-auto">
              {links.map((link) => {
                const active = isActive(link);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    title={link.title}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150',
                      active
                        ? 'bg-primary/10 text-primary'
                        : 'text-muted-fg hover:bg-bg hover:text-fg'
                    )}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            <div className="hidden lg:block text-right leading-tight px-2">
              <span className="block text-sm font-medium text-fg">{user.name}</span>
              <span className="block text-xs text-muted-fg">{user.email}</span>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-bg px-3 text-sm font-medium text-fg transition-colors duration-150 hover:bg-surface"
            >
              <LogOut className="h-4 w-4 text-muted-fg" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {drawerOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-border bg-surface px-4 py-3 md:hidden space-y-1"
          >
            <div className="mb-2 border-b border-border pb-2 leading-tight">
              <p className="text-sm font-medium text-fg">{user.name}</p>
              <p className="text-xs text-muted-fg">{user.email}</p>
            </div>
            {links.map((link) => {
              const active = isActive(link);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    'block rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150',
                    active ? 'bg-primary/10 text-primary' : 'text-muted-fg hover:bg-bg hover:text-fg'
                  )}
                >
                  {link.title ? `${link.label} — ${link.title}` : link.label}
                </Link>
              );
            })}
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
