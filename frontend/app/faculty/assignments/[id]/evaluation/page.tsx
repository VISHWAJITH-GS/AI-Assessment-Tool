'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { CheckCheck, Play } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { dataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatMarks } from '@/format';
import {
  useAssignmentSubmissions,
  useBulkApprove,
  useFacultyAssignment,
  useStartEvaluation,
} from '@/lib/queries/faculty';
import type { SubmissionStatus } from '@/status';

export default function EvaluationDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: assignment } = useFacultyAssignment(id);
  const { data: submissions = [], isLoading, isError, error, refetch } = useAssignmentSubmissions(id);
  const startEval = useStartEvaluation(id);
  const bulkApprove = useBulkApprove(id);
  const [banner, setBanner] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={3} />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load submissions.'}
        onRetry={() => refetch()}
      />
    );
  }

  const submittedCount = submissions.length;
  const evaluatedCount = submissions.filter((s) => s.ai_total !== null && s.ai_total !== undefined).length;
  const needsReviewCount = submissions.filter(
    (s) => s.status === 'AI_EVALUATED' || s.status === 'NEEDS_MANUAL'
  ).length;
  const approvedCount = submissions.filter(
    (s) => s.status === 'FACULTY_REVIEWED' || s.status === 'RELEASED'
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation dashboard"
        description={`${submissions.length} submissions`}
        breadcrumb={[
          { label: 'Assignments', href: '/faculty' },
          { label: assignment?.title ?? 'Assignment', href: `/faculty/assignments/${id}` },
          { label: 'Evaluation' },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              disabled={startEval.isPending}
              onClick={() =>
                startEval.mutate(undefined, {
                  onSuccess: (res) => {
                    if (res.queued === 0 && res.marks.length === 0) {
                      setBanner('No submissions to evaluate.');
                    } else if (res.queued === 0) {
                      setBanner(
                        `All submissions are already evaluated (${res.marks.length} mark record(s)).`
                      );
                    } else {
                      const failNote = res.failed > 0 ? `, ${res.failed} failed` : '';
                      setBanner(
                        `Evaluation complete: ${res.completed} evaluated${failNote}. ${res.marks.length} mark record(s) ready.`
                      );
                    }
                  },
                  onError: (e) => setBanner(e instanceof Error ? e.message : 'Failed to start.'),
                })
              }
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {startEval.isPending ? 'Evaluating...' : 'Run evaluation'}
            </Button>
            <Button
              disabled={bulkApprove.isPending}
              onClick={() =>
                bulkApprove.mutate(undefined, {
                  onSuccess: () => setBanner('Approved unflagged submissions.'),
                  onError: (e) => setBanner(e instanceof Error ? e.message : 'Failed to approve.'),
                })
              }
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              Approve unflagged
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Submitted" value={submittedCount} />
        <StatTile label="Evaluated" value={evaluatedCount} />
        <StatTile label="Needs review" value={needsReviewCount} tone={needsReviewCount > 0 ? 'warning' : 'default'} />
        <StatTile label="Approved" value={approvedCount} tone={approvedCount > 0 ? 'success' : 'default'} />
      </div>

      {banner && (
        <div role="status" className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-fg">
          {banner}
        </div>
      )}

      {submissions.length === 0 ? (
        <EmptyState
          title="No submissions yet"
          description="Students have not submitted work for this assignment yet."
        />
      ) : (
        <div className={dataTable.wrapper}>
          <table className={dataTable.table}>
            <thead className={dataTable.thead}>
              <tr>
                <th scope="col" className={dataTable.th}>Student</th>
                <th scope="col" className={dataTable.th}>Status</th>
                <th scope="col" className={dataTable.thNum}>AI total</th>
                <th scope="col" className={dataTable.thNum}>Final total</th>
                <th scope="col" className={dataTable.thNum}>Action</th>
              </tr>
            </thead>
            <tbody className={dataTable.tbody}>
              {submissions.map((sub) => (
                <tr key={sub.id} className={dataTable.tr}>
                  <td className={dataTable.td}>
                    <div className="font-medium text-fg">
                      {sub.student_name ?? (sub.student_id ? sub.student_id.slice(0, 8) : 'Group submission')}
                    </div>
                    {sub.register_no && (
                      <span className="text-xs text-muted-fg">{sub.register_no}</span>
                    )}
                  </td>
                  <td className={dataTable.td}>
                    <StatusBadge kind="submission" status={sub.status as SubmissionStatus} />
                  </td>
                  <td className={dataTable.tdNum}>{formatMarks(sub.ai_total)}</td>
                  <td className={`${dataTable.tdNum} font-medium`}>{formatMarks(sub.final_total)}</td>
                  <td className={dataTable.tdNum}>
                    <Link
                      href={`/faculty/assignments/${id}/submissions/${sub.id}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      Review
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
