'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const FEATURES = [
  {
    icon: FileText,
    title: 'Structured rubric grading',
    description:
      'Faculty define weighted criteria and expected core ideas so every submission is evaluated consistently.',
  },
  {
    icon: ClipboardCheck,
    title: 'Criterion-level evaluation',
    description:
      'Scoring provides per-criterion marks, quoted evidence, and confidence flags for faculty review.',
  },
  {
    icon: ShieldCheck,
    title: 'Controlled mark release',
    description:
      'Students never see marks or feedback until faculty review, approve, and explicitly release results.',
  },
];

const STUDENT_STEPS = [
  { title: 'Sign in with TCE email', desc: 'Access your enrolled subjects and published assignments.' },
  { title: 'Upload your submission', desc: 'Submit PDF or DOCX reports before the deadline.' },
  { title: 'View released feedback', desc: 'Once faculty release marks, view your criterion breakdown and remarks.' },
];

const FACULTY_STEPS = [
  { title: 'Create and publish rubric', desc: 'Set instructions, core ideas, late penalties, and weighted criteria.' },
  { title: 'Run evaluation', desc: 'Evaluate submissions and inspect flagged answers.' },
  { title: 'Approve and release marks', desc: 'Override any criterion score, approve submissions, and release results.' },
];

export default function LandingPage() {
  const [tab, setTab] = useState<'student' | 'faculty'>('student');
  const [menuOpen, setMenuOpen] = useState(false);
  const steps = tab === 'student' ? STUDENT_STEPS : FACULTY_STEPS;

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-fg">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-heading text-sm font-semibold text-fg">TCE Assessment</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm text-muted-fg">
            <a href="#features" className="hover:text-fg transition-colors duration-150">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-fg transition-colors duration-150">
              How it works
            </a>
            <a href="#footer" className="hover:text-fg transition-colors duration-150">
              Support
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className="hidden sm:inline-flex">
              <Button size="sm">Sign in</Button>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-bg text-fg md:hidden"
            >
              {menuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-border bg-surface px-4 py-3 md:hidden space-y-1 text-sm">
            <a href="#features" onClick={() => setMenuOpen(false)} className="block rounded-md px-3 py-2 text-muted-fg hover:bg-bg hover:text-fg">
              Features
            </a>
            <a href="#how-it-works" onClick={() => setMenuOpen(false)} className="block rounded-md px-3 py-2 text-muted-fg hover:bg-bg hover:text-fg">
              How it works
            </a>
            <Link href="/login" className="block rounded-md px-3 py-2 font-medium text-primary hover:bg-bg">
              Sign in
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="space-y-4">
            <h1 className="font-heading text-2xl font-semibold text-fg">
              Assignment evaluation for Thiagarajar College of Engineering
            </h1>
            <p className="text-sm text-muted-fg leading-relaxed max-w-xl">
              Submit coursework, evaluate against faculty rubrics, and review criterion-level
              feedback in one academic workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/login">
                <Button>
                  Sign in
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-primary hover:underline"
              >
                See how it works
              </a>
            </div>
          </div>

          <Card>
            <CardBody className="space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <p className="text-xs text-muted-fg">22CS410 evaluation preview</p>
                  <p className="font-heading text-base font-semibold text-fg">
                    Case study: Sorting algorithms
                  </p>
                </div>
                <span className="rounded-md bg-success text-success-fg px-2 py-0.5 text-xs font-medium tabular-nums">
                  23 / 25 marks
                </span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-md border border-border bg-bg px-3 py-2">
                  <span className="text-fg">Complexity analysis</span>
                  <span className="font-medium text-fg tabular-nums">9 / 10</span>
                </div>
                <div className="flex items-center justify-between rounded-md border border-border bg-bg px-3 py-2">
                  <span className="text-fg">Trade-offs and stability</span>
                  <span className="font-medium text-fg tabular-nums">9 / 10</span>
                </div>
                <div className="flex items-center justify-between rounded-md border border-border bg-bg px-3 py-2">
                  <span className="text-fg">Clarity and structure</span>
                  <span className="font-medium text-fg tabular-nums">5 / 5</span>
                </div>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-fg">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                Reviewed and approved by faculty before release
              </p>
            </CardBody>
          </Card>
        </section>

        <section id="features" className="border-t border-border bg-surface py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
            <h2 className="font-heading text-base font-semibold text-fg">
              Built for academic administration
            </h2>
            <div className="grid gap-4 md:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title} className="bg-bg">
                    <CardBody className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                        <h3 className="font-heading text-sm font-semibold text-fg">{f.title}</h3>
                      </div>
                      <p className="text-sm text-muted-fg leading-relaxed">{f.description}</p>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-heading text-base font-semibold text-fg">How it works</h2>
            <div className="inline-flex rounded-md border border-border bg-surface p-1">
              <button
                type="button"
                onClick={() => setTab('student')}
                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors duration-150 ${
                  tab === 'student' ? 'bg-primary text-primary-fg' : 'text-muted-fg hover:text-fg'
                }`}
              >
                For students
              </button>
              <button
                type="button"
                onClick={() => setTab('faculty')}
                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors duration-150 ${
                  tab === 'faculty' ? 'bg-primary text-primary-fg' : 'text-muted-fg hover:text-fg'
                }`}
              >
                For faculty
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {steps.map((s, idx) => (
              <Card key={s.title}>
                <CardBody className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-fg">
                      {idx + 1}
                    </span>
                    <h3 className="font-heading text-sm font-semibold text-fg">{s.title}</h3>
                  </div>
                  <p className="text-sm text-muted-fg leading-relaxed">{s.desc}</p>
                </CardBody>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer id="footer" className="border-t border-border bg-surface py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-muted-fg">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Thiagarajar College of Engineering assignment platform</span>
          </div>
          <div className="flex flex-wrap gap-6">
            <a href="mailto:admin@tce.edu" className="hover:text-fg">
              Support: admin@tce.edu
            </a>
            <span>@tce.edu accounts only</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
