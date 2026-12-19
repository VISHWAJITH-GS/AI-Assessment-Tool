'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowUpDown } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { AssignmentCard } from '@/components/student/AssignmentCard';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useMySubjects, useSubjectAssignments } from '@/lib/queries/student';
import type { StudentAssignmentOut } from '@/lib/types';

type FilterTab = 'ALL' | 'OPEN' | 'IN_REVIEW' | 'RELEASED';
type SortOrder = 'ASC' | 'DESC';

const TABS: { key: FilterTab; label: string }[] = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'IN_REVIEW', label: 'In review' },
  { key: 'RELEASED', label: 'Released' },
];

function matchesFilter(a: StudentAssignmentOut, tab: FilterTab): boolean {
  if (tab === 'ALL') return true;
  if (tab === 'OPEN') return a.status === 'PUBLISHED';
  if (tab === 'IN_REVIEW') {
    return a.status === 'CLOSED' || a.status === 'EVALUATING' || a.status === 'EVALUATED';
  }
  return a.status === 'MARKS_RELEASED';
}

export default function StudentSubjectPage() {
  const params = useParams<{ id: string }>();
  const subjectId = params?.id ?? '';
  const [tab, setTab] = useState<FilterTab>('ALL');
  const [sortOrder, setSortOrder] = useState<SortOrder>('ASC');

  const { data: subjects = [] } = useMySubjects();
  const subject = subjects.find((s) => s.id === subjectId);

  const {
    data: assignments = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useSubjectAssignments(subjectId);

  const filtered = assignments
    .filter((a) => matchesFilter(a, tab))
    .sort((a, b) => {
      if (!a.deadline && !b.deadline) return 0;
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      const diff = new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      return sortOrder === 'ASC' ? diff : -diff;
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title={subject ? subject.name : 'Subject assignments'}
        description={
          subject
            ? `${subject.code}${subject.department ? ` · ${subject.department}` : ''}`
            : 'Published assignments, deadlines, and released results.'
        }
        breadcrumb={[
          { label: 'Dashboard', href: '/student' },
          { label: subject ? subject.code : 'Subject' },
        ]}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter assignments">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 ${
                tab === t.key
                  ? 'border-primary bg-primary text-primary-fg'
                  : 'border-border bg-surface text-muted-fg hover:text-fg'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setSortOrder((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'))}
        >
          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
          Deadline: {sortOrder === 'ASC' ? 'Earliest first' : 'Latest first'}
        </Button>
      </div>

      {isLoading ? (
        <CardSkeletonList count={3} />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load subject assignments.'}
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description="Try another filter or check back after your faculty publishes new work."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((assignment) => (
            <AssignmentCard key={assignment.id} assignment={assignment} />
          ))}
        </div>
      )}
    </div>
  );
}
