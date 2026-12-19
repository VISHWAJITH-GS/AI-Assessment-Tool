import Link from 'next/link';
import { GraduationCap, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function AccessDeniedPage() {
  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-fg">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-sm font-semibold text-fg">TCE Assessment</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardBody className="space-y-4">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="font-heading text-2xl font-semibold text-fg">Access denied</h1>
              <p className="text-sm text-muted-fg leading-relaxed">
                Your account cannot use this platform. Only @tce.edu accounts added by the
                administrator can sign in.
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
              <Link href="/login">
                <Button className="w-full sm:w-auto">Sign in again</Button>
              </Link>
              <Link href="/">
                <Button variant="outline" className="w-full sm:w-auto">
                  Return home
                </Button>
              </Link>
            </div>
          </CardBody>
        </Card>
      </main>
    </div>
  );
}
