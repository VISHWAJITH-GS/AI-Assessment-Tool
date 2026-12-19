'use client';

import { useParams } from 'next/navigation';
import { ApiError } from '@/api';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { NotReleased } from '@/components/student/NotReleased';
import { ResultTable } from '@/components/student/ResultTable';
import { PageHeader } from '@/components/ui/PageHeader';
import { useMySubjects, useStudentAssignmentView, useStudentResult } from '@/lib/queries/student';

export default function StudentResultPage() {
  const params = useParams<{ id: string }>();
  const assignmentId = params?.id ?? '';

  const { data: subjects = [] } = useMySubjects();
  const { data: viewData } = useStudentAssignmentView(assignmentId);
  const { data: result, isLoading, isError, error, refetch } = useStudentResult(assignmentId);

  const subject = viewData
    ? subjects.find((s) => s.id === viewData.assignment.subject_id)
    : undefined;

  const isNotReleased =
    isError && error instanceof ApiError && error.status === 403 && error.code === 'MARKS_NOT_RELEASED';

  const breadcrumb = [
    { label: 'Dashboard', href: '/student' },
    ...(viewData
      ? [{ label: subject ? subject.code : 'Subject', href: `/student/subjects/${viewData.assignment.subject_id}` }]
      : []),
    {
      label: viewData ? viewData.assignment.title : 'Assignment',
      href: `/student/assignments/${assignmentId}`,
    },
    { label: 'Result' },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={viewData ? `${viewData.assignment.title} — Result` : 'Assignment result'}
        description="Criterion-wise marks, late penalty details, and faculty feedback."
        breadcrumb={breadcrumb}
      />

      {isLoading ? (
        <CardSkeletonList count={3} />
      ) : isNotReleased ? (
        <NotReleased assignmentId={assignmentId} />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load assignment result.'}
          onRetry={() => refetch()}
        />
      ) : result ? (
        <ResultTable result={result} />
      ) : null}
    </div>
  );
}
