'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  ExternalLink,
  FileText,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ApiError } from '@/api';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { AttemptHistory } from '@/components/student/AttemptHistory';
import { SubmitPanel } from '@/components/student/SubmitPanel';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { DeadlineChip } from '@/components/ui/DeadlineChip';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatMarks } from '@/format';
import { useMySubjects, useStudentAssignmentView } from '@/lib/queries/student';
import type { AssignmentType } from '@/lib/types';

const TYPE_LABEL: Record<AssignmentType, string> = {
  WRITTEN: 'Written assignment',
  REPORT: 'Report',
  GFORM: 'Google Form',
};

export default function StudentAssignmentDetailPage() {
  const params = useParams<{ id: string }>();
  const assignmentId = params?.id ?? '';
  const { data: subjects = [] } = useMySubjects();
  const { data, isLoading, isError, error, refetch } = useStudentAssignmentView(assignmentId);

  if (isLoading) return <CardSkeletonList count={3} />;

  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <EmptyState
          title="Assignment not found"
          description="This assignment is not available or has not been published yet."
          action={
            <Link href="/student">
              <Button>Return to dashboard</Button>
            </Link>
          }
        />
      );
    }
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load assignment details.'}
        onRetry={() => refetch()}
      />
    );
  }

  if (!data) return null;

  const { assignment, attempts, penalty_preview } = data;
  const subject = subjects.find((s) => s.id === assignment.subject_id);
  const maxMarks = formatMarks(Number(assignment.max_marks));
  const penaltyPerDay = formatMarks(Number(assignment.late_penalty_per_day));
  const penaltyCap = formatMarks(Number(assignment.late_penalty_cap));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={assignment.title}
        breadcrumb={[
          { label: 'Dashboard', href: '/student' },
          { label: subject ? subject.code : 'Subject', href: `/student/subjects/${assignment.subject_id}` },
          { label: assignment.title },
        ]}
        actions={
          assignment.status === 'MARKS_RELEASED' ? (
            <Link href={`/student/assignments/${assignment.id}/result`}>
              <Button variant="secondary">View result</Button>
            </Link>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-fg">
        <StatusBadge kind="assignment" status={assignment.status} />
        <DeadlineChip iso={assignment.deadline} />
        <span className="tabular-nums">Max {maxMarks} marks</span>
      </div>

      {assignment.instructions && (
        <Card>
          <CardHeader>
            <h2 className="font-heading text-base font-semibold text-fg">Instructions</h2>
          </CardHeader>
          <CardBody className="p-5">
            <p className="whitespace-pre-line text-sm leading-relaxed text-fg max-w-prose">
              {assignment.instructions}
            </p>
          </CardBody>
        </Card>
      )}

      {penalty_preview.is_late && penalty_preview.accepts_submission && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm text-fg"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-medium">This submission will be marked late.</p>
            <p className="text-xs text-muted-fg mt-0.5">
              A late penalty of {penaltyPerDay}% per day applies, up to {penaltyCap}%.
            </p>
          </div>
        </div>
      )}

      {assignment.is_group && (
        <Card>
          <CardBody className="p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Users className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-heading text-sm font-semibold text-fg">Group assignment</h2>
                <p className="text-xs text-muted-fg mt-0.5">
                  Belong to a group before submitting.
                  {assignment.max_group_size ? ` Maximum ${assignment.max_group_size} members.` : ''}
                </p>
              </div>
            </div>
            <Link href={`/student/assignments/${assignment.id}/group`}>
              <Button variant="outline" size="sm">
                Manage group
              </Button>
            </Link>
          </CardBody>
        </Card>
      )}

      {assignment.type === 'GFORM' ? (
        <Card>
          <CardBody className="p-5 space-y-2">
            <h2 className="font-heading text-base font-semibold text-fg flex items-center gap-2">
              <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
              Google Form assessment
            </h2>
            <p className="text-sm text-muted-fg">
              Complete this assessment in Google Forms using your @tce.edu account. File upload is
              not required here.
            </p>
          </CardBody>
        </Card>
      ) : (
        <SubmitPanel
          assignmentId={assignment.id}
          acceptsSubmission={penalty_preview.accepts_submission}
        />
      )}

      <AttemptHistory attempts={attempts} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="font-heading text-sm font-semibold text-fg">Assignment details</h2>
          </CardHeader>
          <CardBody className="p-5">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-muted-fg">
                  <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  Deadline
                </dt>
                <dd className="font-medium text-fg tabular-nums">
                  {assignment.deadline ? formatDateTime(assignment.deadline) : 'No deadline'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-muted-fg">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Maximum marks
                </dt>
                <dd className="font-medium text-fg tabular-nums">{maxMarks}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-muted-fg">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  Type
                </dt>
                <dd className="font-medium text-fg">{TYPE_LABEL[assignment.type]}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-fg">Attempts</dt>
                <dd className="font-medium text-fg tabular-nums">{attempts.length}</dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-heading text-sm font-semibold text-fg flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />
              Late penalty policy
            </h2>
          </CardHeader>
          <CardBody className="p-5">
            <p className="text-sm text-muted-fg leading-relaxed">
              {penaltyPerDay}% per day late, capped at {penaltyCap}%.
              {assignment.hard_cutoff_days !== null
                ? ` Submissions close ${assignment.hard_cutoff_days} days after the deadline.`
                : ''}
            </p>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
