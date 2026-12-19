'use client';

import Link from 'next/link';
import { useQueries } from '@tanstack/react-query';
import { BookOpen, CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react';
import { api } from '@/api';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { AssignmentCard } from '@/components/student/AssignmentCard';
import { Card, CardBody, CardFooter } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatTile } from '@/components/ui/StatTile';
import { useMe } from '@/lib/queries/auth';
import { useMySubjects } from '@/lib/queries/student';
import type { StudentAssignmentOut, SubjectOut } from '@/lib/types';

interface TaggedAssignment {
  assignment: StudentAssignmentOut;
  subject: SubjectOut;
}

export default function StudentDashboardPage() {
  const { data: me } = useMe();

  const {
    data: subjects = [],
    isLoading: subjectsLoading,
    isError: subjectsError,
    error: subjectsErrObj,
    refetch: refetchSubjects,
  } = useMySubjects();

  const assignmentQueries = useQueries({
    queries: subjects.map((subject) => ({
      queryKey: ['assignments', subject.id],
      queryFn: () => api.get<StudentAssignmentOut[]>(`/subjects/${subject.id}/assignments`),
      enabled: Boolean(subject.id),
    })),
  });

  const isLoading = subjectsLoading || assignmentQueries.some((q) => q.isLoading);
  const failedQuery = assignmentQueries.find((q) => q.isError);

  if (subjectsError) {
    return (
      <ErrorState
        message={subjectsErrObj instanceof Error ? subjectsErrObj.message : 'Unable to load subjects.'}
        onRetry={() => refetchSubjects()}
      />
    );
  }

  if (failedQuery) {
    return (
      <ErrorState
        message={failedQuery.error instanceof Error ? failedQuery.error.message : 'Unable to load assignments.'}
        onRetry={() => assignmentQueries.forEach((q) => q.refetch())}
      />
    );
  }

  const allItems: TaggedAssignment[] = subjects.flatMap((subject, idx) => {
    const list = assignmentQueries[idx]?.data ?? [];
    return list.map((assignment) => ({ assignment, subject }));
  });

  const nowMs = Date.now();
  const sevenDaysMs = 7 * 24 * 3_600_000;

  const dueSoon = allItems
    .filter(({ assignment }) => {
      if (assignment.status !== 'PUBLISHED' || !assignment.deadline) return false;
      const diff = new Date(assignment.deadline).getTime() - nowMs;
      return diff >= -24 * 3_600_000 && diff <= sevenDaysMs;
    })
    .sort(
      (a, b) =>
        new Date(a.assignment.deadline ?? 0).getTime() -
        new Date(b.assignment.deadline ?? 0).getTime()
    );

  const activeAssignments = allItems
    .filter(({ assignment }) => assignment.status !== 'MARKS_RELEASED')
    .sort((a, b) => {
      if (!a.assignment.deadline && !b.assignment.deadline) return 0;
      if (!a.assignment.deadline) return 1;
      if (!b.assignment.deadline) return -1;
      return new Date(a.assignment.deadline).getTime() - new Date(b.assignment.deadline).getTime();
    });

  const released = allItems.filter(({ assignment }) => assignment.status === 'MARKS_RELEASED');

  return (
    <div className="space-y-8">
      <PageHeader
        title={me?.name ?? 'Dashboard'}
        description="Upcoming deadlines, active coursework, enrolled subjects, and released marks."
      />

      {isLoading ? (
        <CardSkeletonList count={4} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile label="Subjects" value={subjects.length} />
            <StatTile label="Due in 7 days" value={dueSoon.length} tone={dueSoon.length > 0 ? 'warning' : 'default'} />
            <StatTile label="Active assignments" value={activeAssignments.length} />
            <StatTile label="Released marks" value={released.length} tone={released.length > 0 ? 'success' : 'default'} />
          </div>

          <section aria-labelledby="due-soon-heading" className="space-y-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 id="due-soon-heading" className="font-heading text-base font-semibold text-fg">
                Upcoming deadlines
              </h2>
            </div>

            {dueSoon.length === 0 ? (
              <EmptyState
                title="No upcoming deadlines"
                description="Assignments due within the next 7 days will appear here."
              />
            ) : (
              <div className="space-y-3">
                {dueSoon.map(({ assignment, subject }) => (
                  <AssignmentCard
                    key={assignment.id}
                    assignment={assignment}
                    subjectLabel={`${subject.code} · ${subject.name}`}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="active-assignments-heading" className="space-y-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 id="active-assignments-heading" className="font-heading text-base font-semibold text-fg">
                Active assignments
              </h2>
            </div>

            {activeAssignments.length === 0 ? (
              <EmptyState
                title="No active assignments"
                description="Published assignments across your enrolled courses will appear here."
              />
            ) : (
              <div className="space-y-3">
                {activeAssignments.map(({ assignment, subject }) => (
                  <AssignmentCard
                    key={assignment.id}
                    assignment={assignment}
                    subjectLabel={`${subject.code} · ${subject.name}`}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="subjects-heading" className="space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 id="subjects-heading" className="font-heading text-base font-semibold text-fg">
                My subjects
              </h2>
            </div>

            {subjects.length === 0 ? (
              <EmptyState
                title="No subjects enrolled"
                description="Contact the administrator if your subject enrollments are missing."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((subject, idx) => {
                  const list = assignmentQueries[idx]?.data ?? [];
                  const openCount = list.filter((a) => a.status === 'PUBLISHED').length;
                  const totalCount = list.length;

                  return (
                    <Link key={subject.id} href={`/student/subjects/${subject.id}`} className="block h-full">
                      <Card className="h-full flex flex-col justify-between transition-colors duration-150 hover:border-primary/50">
                        <CardBody className="p-5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              {subject.code}
                            </span>
                            {subject.department && (
                              <span className="text-xs text-muted-fg">{subject.department}</span>
                            )}
                          </div>
                          <h3 className="font-heading text-base font-semibold text-fg break-words">
                            {subject.name}
                          </h3>
                          <p className="text-xs text-muted-fg tabular-nums">
                            {openCount} open · {totalCount} total{' '}
                            {totalCount === 1 ? 'assignment' : 'assignments'}
                          </p>
                        </CardBody>
                        <CardFooter className="py-3 text-xs">
                          <span className="text-muted-fg">Course page</span>
                          <span className="font-medium text-primary">Open</span>
                        </CardFooter>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-labelledby="released-heading" className="space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              <h2 id="released-heading" className="font-heading text-base font-semibold text-fg">
                Released marks
              </h2>
            </div>

            {released.length === 0 ? (
              <EmptyState
                title="No released marks yet"
                description="Officially released assignment marks and faculty feedback will appear here."
              />
            ) : (
              <div className="space-y-3">
                {released.map(({ assignment, subject }) => (
                  <AssignmentCard
                    key={assignment.id}
                    assignment={assignment}
                    subjectLabel={`${subject.code} · ${subject.name}`}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
