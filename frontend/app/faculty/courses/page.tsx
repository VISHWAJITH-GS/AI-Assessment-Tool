'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, FileText, Plus, Trash2, Users } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  useCreateFacultyCourse,
  useDeleteFacultyCourse,
  useFacultyCourses,
  type FacultyCourseOut,
} from '@/lib/queries/faculty';

export default function FacultyCoursesPage() {
  const { data: courses = [], isLoading, isError, error, refetch } = useFacultyCourses();
  const createCourse = useCreateFacultyCourse();
  const deleteCourse = useDeleteFacultyCourse();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [createdBanner, setCreatedBanner] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FacultyCourseOut | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setCreatedBanner(null);

    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    if (!trimmedCode || !trimmedName) {
      setFormError('Enter both course code and course name.');
      return;
    }

    try {
      const created = await createCourse.mutateAsync({
        code: trimmedCode,
        name: trimmedName,
        department: department.trim() || null,
      });
      setCode('');
      setName('');
      setDepartment('');
      setCreatedBanner(`Course ${created.code} (${created.name}) created.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create course.');
    }
  }

  return (
    <div className="space-y-6">
      <header className="rounded-xl border border-border bg-surface px-6 py-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl font-semibold text-secondary sm:text-[28px]">
              Courses
            </h1>
            <p className="text-sm text-muted-fg">
              Create courses you handle and assign enrolled students from an Excel workbook.
            </p>
          </div>
          <Link href="/faculty/assignments/new">
            <Button variant="outline">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create assignment
            </Button>
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="courses-list-heading" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="courses-list-heading"
              className="font-heading text-lg font-semibold text-secondary"
            >
              Your handling courses
            </h2>
            <span className="text-xs text-muted-fg tabular-nums">
              {courses.length} {courses.length === 1 ? 'course' : 'courses'}
            </span>
          </div>

          {isLoading ? (
            <CardSkeletonList count={3} />
          ) : isError ? (
            <ErrorState
              message={error instanceof Error ? error.message : 'Unable to load courses.'}
              onRetry={() => refetch()}
            />
          ) : courses.length === 0 ? (
            <EmptyState
              title="No courses yet"
              description="Create your first course on the right to start enrolling students and creating assignments."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {courses.map((course) => (
                <article
                  key={course.id}
                  className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-sm transition-colors hover:border-primary/50"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.code}
                      </span>
                      <div className="flex items-center gap-2">
                        {course.department && (
                          <span className="text-xs text-muted-fg">{course.department}</span>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete course ${course.code}`}
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(course);
                          }}
                          className="rounded-md p-1 text-muted-fg transition-colors hover:bg-danger/10 hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <Link href={`/faculty/courses/${course.id}`} className="block">
                      <h3 className="font-heading text-base font-semibold text-fg group-hover:text-primary transition-colors">
                        {course.name}
                      </h3>
                    </Link>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-fg">
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.student_count} {course.student_count === 1 ? 'student' : 'students'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        {course.assignment_count}{' '}
                        {course.assignment_count === 1 ? 'assignment' : 'assignments'}
                      </span>
                    </div>
                    <Link
                      href={`/faculty/courses/${course.id}`}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      Manage
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          aria-labelledby="create-course-heading"
          className="rounded-xl border border-border bg-surface p-5 shadow-sm"
        >
          <h2
            id="create-course-heading"
            className="font-heading text-base font-semibold text-secondary"
          >
            Create a new course
          </h2>
          <p className="mt-1 text-xs text-muted-fg">
            The course will be mapped to your faculty account automatically.
          </p>

          <form onSubmit={handleCreate} className="mt-4 space-y-4">
            <div>
              <label htmlFor="course-code" className="block text-sm font-medium text-fg">
                Course code
              </label>
              <input
                id="course-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 22CS510"
                className="mt-1.5 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor="course-name" className="block text-sm font-medium text-fg">
                Course name
              </label>
              <input
                id="course-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Computer Networks"
                className="mt-1.5 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
              />
            </div>

            <div>
              <label htmlFor="course-dept" className="block text-sm font-medium text-fg">
                Department (optional)
              </label>
              <input
                id="course-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. CSE"
                className="mt-1.5 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-fg"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
              >
                {formError}
              </div>
            )}

            {createdBanner && (
              <div
                role="status"
                className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-xs text-success"
              >
                {createdBanner}
              </div>
            )}

            <Button type="submit" disabled={createCourse.isPending} className="w-full">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {createCourse.isPending ? 'Creating course...' : 'Create course'}
            </Button>
          </form>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.code ?? ''} ${deleteTarget?.name ?? 'course'}"?`}
        description="This removes the course and its student enrollments. Courses with existing assignments cannot be deleted until those assignments are removed."
        confirmLabel="Delete course"
        pending={deleteCourse.isPending}
        error={deleteError}
        onCancel={() => {
          if (!deleteCourse.isPending) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleteError(null);
          try {
            await deleteCourse.mutateAsync(deleteTarget.id);
            setDeleteTarget(null);
          } catch (err) {
            setDeleteError(
              err instanceof Error ? err.message : 'Unable to delete course.'
            );
          }
        }}
      />
    </div>
  );
}

