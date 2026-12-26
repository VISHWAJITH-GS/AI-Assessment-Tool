'use client';

import { Suspense, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLogin, useMe } from '@/lib/queries/auth';
import type { UserRole } from '@/lib/types';
import { cn } from '@/lib/utils';
import styles from './login.module.css';

function roleHome(role: UserRole): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'FACULTY') return '/faculty';
  return '/student';
}

function getSafeRedirectTarget(role: UserRole, nextParam: string | null): string {
  const home = roleHome(role);
  if (!nextParam || !nextParam.startsWith('/') || nextParam.startsWith('//')) {
    return home;
  }
  if (nextParam === '/login' || nextParam.startsWith('/login?')) {
    return home;
  }
  if (nextParam === home || nextParam.startsWith(`${home}/`) || nextParam.startsWith(`${home}?`)) {
    return nextParam;
  }
  return home;
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const { data: currentUser, isLoading: meLoading, isError: meError } = useMe();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (meLoading || meError || !currentUser) return;
    router.replace(getSafeRedirectTarget(currentUser.role, nextParam));
  }, [meLoading, meError, currentUser, nextParam, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail.endsWith('@tce.edu') && !normalizedEmail.endsWith('@student.tce.edu')) {
      setError('Use your @tce.edu (faculty) or @student.tce.edu (student) email.');
      return;
    }

    try {
      const user = await login.mutateAsync({ email: normalizedEmail, password });
      router.replace(getSafeRedirectTarget(user.role, nextParam));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    }
  };

  return (
    <main className="grid min-h-screen grid-cols-1 overflow-x-hidden bg-bg text-fg md:grid-cols-[3fr_2fr]">
      {/* Right artwork panel (stacks on top on mobile) */}
      <section
        className={cn(
          styles.panelEnter,
          'order-1 relative flex min-h-64 flex-col items-start justify-start overflow-hidden bg-primary px-8 pt-12 sm:px-12 md:order-2 md:min-h-screen md:pt-20'
        )}
      >
        <Image
          src="/images/tce-banner.png"
          alt=""
          fill
          priority
          sizes="(max-width: 768px) 100vw, 40vw"
          className="object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-primary/10" />
        <h1 className={cn(styles.panelTitleEnter, 'relative z-10 mb-4 max-w-xl text-left text-primary-fg')}>
          <span className="block text-lg font-medium text-primary-fg/80 md:text-xl">
            Welcome to
          </span>
          <span className="mt-1 block text-3xl font-bold leading-tight md:text-4xl">
            Thiagarajar College of Engineering
          </span>
        </h1>
      </section>

      {/* Left form panel */}
      <section className="order-2 flex items-center justify-center bg-bg px-6 py-12 md:order-1 md:px-10 md:py-8">
        <div className={cn(styles.containerEnter, 'w-full max-w-lg space-y-8')}>
          {/* TCE Accreditation Banner */}
          <div className={cn(styles.itemEnter, styles.delay1, 'flex justify-center')}>
            <Image
              src="/images/tce-logo1.png"
              alt="Thiagarajar College of Engineering accreditation banner"
              width={1876}
              height={241}
              priority
              className="h-auto w-full max-w-lg object-contain"
            />
          </div>

          {/* Login Card */}
          <div
            className={cn(
              styles.cardShadow,
              'rounded-2xl border border-primary/15 bg-surface p-6 sm:p-8'
            )}
          >
            <header className="space-y-4">
              <div className={cn(styles.itemEnter, styles.delay2, 'flex justify-center')}>
                <div className="h-20 w-20 overflow-hidden rounded-full">
                  <Image
                    src="/images/tce-logo.png"
                    alt="Thiagarajar College of Engineering emblem"
                    width={938}
                    height={241}
                    priority
                    className="h-full w-full object-cover object-left"
                  />
                </div>
              </div>
              <div className={cn(styles.itemEnter, styles.delay3, 'space-y-1')}>
                <h2 className="text-center font-heading text-3xl font-semibold text-primary">
                  Welcome to TCE
                </h2>
                <p className="text-center text-sm text-primary/80">Sign in to continue</p>
              </div>
            </header>

            <form onSubmit={handleSubmit} className="mt-8 space-y-6">
              <div className={cn(styles.itemEnter, styles.delay4, 'space-y-2')}>
                <label htmlFor="email" className="block text-lg font-medium text-primary">
                  Email
                </label>
                <div
                  className={cn(
                    styles.inputMotion,
                    'flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2'
                  )}
                >
                  <Mail className="h-5 w-5 shrink-0 text-muted-fg" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-md border-0 bg-transparent px-0 py-1.5 text-lg text-fg placeholder:text-muted-fg focus:outline-none focus-visible:ring-0"
                  />
                </div>
              </div>

              <div className={cn(styles.itemEnter, styles.delay5, 'space-y-2')}>
                <label htmlFor="password" className="block text-lg font-medium text-primary">
                  Password
                </label>
                <div
                  className={cn(
                    styles.inputMotion,
                    'flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-2'
                  )}
                >
                  <Lock className="h-5 w-5 shrink-0 text-muted-fg" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyUp={(e) => setCapsLock(e.getModifierState('CapsLock'))}
                    className="w-full rounded-md border-0 bg-transparent px-0 py-1.5 text-lg text-fg placeholder:text-muted-fg focus:outline-none focus-visible:ring-0"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="shrink-0 rounded-md p-1 text-muted-fg transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-5 w-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {capsLock && <p className="text-xs text-warning">Caps Lock is on.</p>}
              </div>

              <div aria-live="polite" aria-atomic="true">
                {error && (
                  <p role="alert" className="text-center text-sm text-danger">
                    {error}
                  </p>
                )}
              </div>

              <div
                className={cn(
                  styles.itemEnter,
                  styles.delay6,
                  'rounded-lg border border-border bg-bg p-3 text-xs leading-snug text-muted-fg'
                )}
              >
                <p className="font-semibold text-fg">Account access</p>
                <p>Only active TCE accounts added by an administrator can sign in.</p>
              </div>

              <div className={cn(styles.itemEnter, styles.delay7)}>
                <Button
                  type="submit"
                  disabled={login.isPending}
                  size="lg"
                  className={cn(styles.buttonMotion, 'h-12 w-full text-lg shadow-md')}
                >
                  {login.isPending ? 'Signing in...' : 'Sign in'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-bg" />}>
      <LoginContent />
    </Suspense>
  );
}
