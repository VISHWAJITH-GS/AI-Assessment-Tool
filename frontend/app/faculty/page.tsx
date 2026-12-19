'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardFooter } from '@/components/ui/Card';
import { DeadlineChip } from '@/components/ui/DeadlineChip';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatMarks, humanizeAssignmentType } from '@/format';
import { useFacultyAssignments } from '@/lib/queries/faculty';

const FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'DRAFT', label: 'Draft' },
  { id: 'SAVED', label: 'Saved' },
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'EVALUATING', label: 'Evaluating' },
  { id: 'MARKS_RELEASED', label: 'Marks released' },
] as const;

export default function FacultyDashboardPage() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('ALL');
  const [search, setSearch] = useState('');
  const { data, isLoading, isError, error, refetch } = useFacultyAssignments();

  if (isLoading) return <CardSkeletonList count={4} />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load assignments.'}
        onRetry={() => refetch()}
      />
    );
  }

  const all = data?.items ?? [];
  const items = all.filter((a) => {
    const matchesStatus = filter === 'ALL' || a.status === filter;
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || a.title.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments"
        description="Manage rubrics, monitor evaluation progress, and release marks."
        actions={
          <Link href="/faculty/assignments/new">
            <Button>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create assignment
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                filter === f.id
                  ? 'border-primary bg-primary text-primary-fg'
                  : 'border-border bg-surface text-muted-fg hover:text-fg'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search assignments"
          aria-label="Search assignments"
          className="w-full sm:w-56"
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No assignments match this filter"
          description="Try selecting another status filter or create a new assignment."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((asg) => (
            <Link key={asg.id} href={`/faculty/assignments/${asg.id}`} className="block h-full">
              <Card className="h-full flex flex-col justify-between transition-colors duration-150 hover:border-primary/50">
                <CardBody className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs text-muted-fg">
                      {humanizeAssignmentType(asg.type)} · Max {formatMarks(asg.max_marks)} marks
                    </span>
                    <StatusBadge status={asg.status} />
                  </div>
                  <h2 className="font-heading text-base font-semibold text-fg">{asg.title}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-fg">
                    {asg.deadline &&
                      asg.status !== 'EVALUATING' &&
                      asg.status !== 'MARKS_RELEASED' && <DeadlineChip iso={asg.deadline} />}
                    <span>{asg.is_group ? 'Group' : 'Individual'}</span>
                  </div>
                </CardBody>
                <CardFooter className="text-xs">
                  <span className="text-muted-fg">
                    {asg.status === 'MARKS_RELEASED' ? 'Results released' : 'Open workspace'}
                  </span>
                  <span className="font-medium text-primary">Open</span>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
