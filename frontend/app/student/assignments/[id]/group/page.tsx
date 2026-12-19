'use client';

import { useParams } from 'next/navigation';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { GroupManager } from '@/components/student/GroupManager';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { useMySubjects, useStudentAssignmentView } from '@/lib/queries/student';

export default function StudentGroupPage() {
  const params = useParams<{ id: string }>();
  const assignmentId = params?.id ?? '';
  const { data: subjects = [] } = useMySubjects();
  const { data, isLoading, isError, error, refetch } = useStudentAssignmentView(assignmentId);

  if (isLoading) return <CardSkeletonList count={2} />;
  if (isError) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load group details.'}
        onRetry={() => refetch()}
      />
    );
  }
  if (!data) return null;

  const { assignment, attempts, penalty_preview } = data;
  const subject = subjects.find((s) => s.id === assignment.subject_id);
  const knownGroupId = attempts.find((a) => a.group_id)?.group_id ?? null;
  const locked = penalty_preview.is_late || !penalty_preview.accepts_submission;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title="Group workspace"
        description={`Manage your team for ${assignment.title}.`}
        breadcrumb={[
          { label: 'Dashboard', href: '/student' },
          { label: subject ? subject.code : 'Subject', href: `/student/subjects/${assignment.subject_id}` },
          { label: assignment.title, href: `/student/assignments/${assignment.id}` },
          { label: 'Group' },
        ]}
      />

      {!assignment.is_group ? (
        <EmptyState
          title="Individual assignment"
          description="Groups are not enabled for this assignment."
        />
      ) : (
        <GroupManager
          assignmentId={assignment.id}
          maxGroupSize={assignment.max_group_size}
          locked={locked}
          knownGroupId={knownGroupId}
          attemptsCount={attempts.length}
        />
      )}
    </div>
  );
}
