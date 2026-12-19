'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { Edit, Play, Send, UploadCloud } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DeadlineChip } from '@/components/ui/DeadlineChip';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatMarks, humanizeAssignmentType } from '@/format';
import { useFacultyAssignment, usePublishAssignment } from '@/lib/queries/faculty';

export default function AssignmentOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: assignment, isLoading, isError, error, refetch } = useFacultyAssignment(id);
  const publishMutation = usePublishAssignment(id);
  const [publishError, setPublishError] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={2} />;
  if (isError || !assignment) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load assignment.'}
        onRetry={() => refetch()}
      />
    );
  }

  async function handlePublish() {
    setPublishError(null);
    try {
      await publishMutation.mutateAsync(undefined);
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Unable to publish assignment.');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={assignment.title}
        breadcrumb={[
          { label: 'Assignments', href: '/faculty' },
          { label: assignment.title },
        ]}
        actions={
          <>
            {assignment.status === 'SAVED' && (
              <Button type="button" disabled={publishMutation.isPending} onClick={handlePublish}>
                <UploadCloud className="h-4 w-4" aria-hidden="true" />
                {publishMutation.isPending ? 'Publishing...' : 'Publish'}
              </Button>
            )}
            <Link href={`/faculty/assignments/${assignment.id}/edit`}>
              <Button variant="outline">
                <Edit className="h-4 w-4" aria-hidden="true" />
                Edit
              </Button>
            </Link>
            <Link href={`/faculty/assignments/${assignment.id}/evaluation`}>
              <Button variant={assignment.status === 'SAVED' ? 'outline' : 'primary'}>
                <Play className="h-4 w-4" aria-hidden="true" />
                Evaluate
              </Button>
            </Link>
            <Link href={`/faculty/assignments/${assignment.id}/release`}>
              <Button variant="outline">
                <Send className="h-4 w-4" aria-hidden="true" />
                Release marks
              </Button>
            </Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-fg">
        <StatusBadge status={assignment.status} />
        {assignment.deadline &&
          assignment.status !== 'EVALUATING' &&
          assignment.status !== 'MARKS_RELEASED' && <DeadlineChip iso={assignment.deadline} />}
        <span className="tabular-nums">Max {formatMarks(assignment.max_marks)} marks</span>
      </div>

      {publishError && (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {publishError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-heading text-base font-semibold text-fg">Details</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <p className="text-sm text-muted-fg leading-relaxed">
              {assignment.core_idea || assignment.instructions || 'No description provided.'}
            </p>
            <dl className="grid grid-cols-2 gap-4 pt-2 text-sm border-t border-border">
              <div>
                <dt className="text-xs text-muted-fg">Type</dt>
                <dd className="mt-0.5 font-medium text-fg">
                  {humanizeAssignmentType(assignment.type)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-fg">Deadline</dt>
                <dd className="mt-0.5 font-medium text-fg tabular-nums">
                  {formatDateTime(assignment.deadline)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-fg">Late penalty</dt>
                <dd className="mt-0.5 font-medium text-fg tabular-nums">
                  {Number(assignment.late_penalty_per_day) === 0
                    ? 'No late penalty'
                    : `${formatMarks(assignment.late_penalty_per_day)}% per day (cap ${formatMarks(assignment.late_penalty_cap)}%)`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-fg">Mode</dt>
                <dd className="mt-0.5 font-medium text-fg">
                  {assignment.is_group ? `Group (max ${assignment.max_group_size})` : 'Individual'}
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-heading text-base font-semibold text-fg">Rubric</h2>
          </CardHeader>
          <CardBody>
            {assignment.criteria.length === 0 ? (
              <p className="text-sm text-muted-fg">No rubric criteria configured yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {assignment.criteria.map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2.5">
                    <span className="text-fg">{c.name}</span>
                    <span className="font-medium text-muted-fg tabular-nums">
                      {formatMarks(c.max_marks)} marks
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
