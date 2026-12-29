'use client';

import { use, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Edit,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { FileDropzone } from '@/components/common/FileDropzone';
import { CardSkeletonList } from '@/components/common/LoadingSkeleton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  useAddCourseStudent,
  useDeleteFacultyCourse,
  useFacultyCourseDetail,
  useImportCourseRoster,
  useRemoveCourseStudent,
  useSearchCourseStudents,
  useUpdateFacultyCourse,
  type EnrolledStudentOut,
  type RosterImportResultOut,
} from '@/lib/queries/faculty';

export default function FacultyCourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: course, isLoading, isError, error, refetch } = useFacultyCourseDetail(id);
  const importRoster = useImportCourseRoster(id);
  const addStudent = useAddCourseStudent(id);
  const removeStudent = useRemoveCourseStudent(id);
  const deleteCourse = useDeleteFacultyCourse();
  const updateCourse = useUpdateFacultyCourse(id);

  const [editingCourse, setEditingCourse] = useState(false);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editCourseError, setEditCourseError] = useState<string | null>(null);

  const [regQuery, setRegQuery] = useState('');
  const [addFeedback, setAddFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const { data: matchedStudents = [], isFetching: searchingStudents } = useSearchCourseStudents(
    id,
    regQuery
  );

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<RosterImportResultOut | null>(null);
  const [search, setSearch] = useState('');
  const [removeTarget, setRemoveTarget] = useState<EnrolledStudentOut | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false);
  const [deleteCourseError, setDeleteCourseError] = useState<string | null>(null);

  if (isLoading) return <CardSkeletonList count={3} />;
  if (isError || !course) {
    async function handleSaveCourseEdit(e: FormEvent) {
    e.preventDefault();
    setEditCourseError(null);
    if (!editCode.trim() || !editName.trim()) {
      setEditCourseError('Course code and course name are required.');
      return;
    }
    try {
      await updateCourse.mutateAsync({
        code: editCode.trim(),
        name: editName.trim(),
        department: editDept.trim() || null,
      });
      setEditingCourse(false);
    } catch (err) {
      setEditCourseError(err instanceof Error ? err.message : 'Unable to update course.');
    }
  }

  return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load course.'}
        onRetry={() => refetch()}
      />
    );
  }

  const query = search.trim().toLowerCase();
  const filteredStudents = course.students.filter((st) => {
    if (!query) return true;
    async function handleSaveCourseEdit(e: FormEvent) {
    e.preventDefault();
    setEditCourseError(null);
    if (!editCode.trim() || !editName.trim()) {
      setEditCourseError('Course code and course name are required.');
      return;
    }
    try {
      await updateCourse.mutateAsync({
        code: editCode.trim(),
        name: editName.trim(),
        department: editDept.trim() || null,
      });
      setEditingCourse(false);
    } catch (err) {
      setEditCourseError(err instanceof Error ? err.message : 'Unable to update course.');
    }
  }

  return (
      st.name.toLowerCase().includes(query) ||
      st.email.toLowerCase().includes(query) ||
      (st.register_no?.toLowerCase().includes(query) ?? false) ||
      (st.roll_no?.toLowerCase().includes(query) ?? false)
    );
  });

  async function handleUpload() {
    if (!selectedFile) return;
    setUploadError(null);
    setImportResult(null);
    try {
      const result = await importRoster.mutateAsync(selectedFile);
      setImportResult(result);
      setSelectedFile(null);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to import Excel roster.');
    }
  }

  async function handleAddStudent(payload: { student_id?: string; register_no?: string }) {
    setAddFeedback(null);
    try {
      const res = await addStudent.mutateAsync(payload);
      const label = res.student.register_no
        ? `${res.student.name} (${res.student.register_no})`
        : res.student.name;
      setAddFeedback({
        kind: 'ok',
        text: res.already_enrolled
          ? `${label} is already enrolled in this course.`
          : `Added ${label} to ${course?.code ?? 'course'}.`,
      });
      if (!res.already_enrolled && payload.register_no) {
        setRegQuery('');
      }
    } catch (err) {
      setAddFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to add student.',
      });
    }
  }

  function handleAddByRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = regQuery.trim();
    if (!trimmed) return;
    void handleAddStudent({ register_no: trimmed });
  }

  async function handleSaveCourseEdit(e: FormEvent) {
    e.preventDefault();
    setEditCourseError(null);
    if (!editCode.trim() || !editName.trim()) {
      setEditCourseError('Course code and course name are required.');
      return;
    }
    try {
      await updateCourse.mutateAsync({
        code: editCode.trim(),
        name: editName.trim(),
        department: editDept.trim() || null,
      });
      setEditingCourse(false);
    } catch (err) {
      setEditCourseError(err instanceof Error ? err.message : 'Unable to update course.');
    }
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-xs text-muted-fg">
        <Link href="/faculty/courses" className="hover:text-fg">
          Courses
        </Link>
        <span className="mx-2">/</span>
        <span className="text-fg">{course.code}</span>
      </nav>

      <header className="rounded-xl border border-border bg-surface px-6 py-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                {course.code}
              </span>
              {course.department && (
                <span className="text-xs text-muted-fg">{course.department}</span>
              )}
            </div>
            <h1 className="font-heading text-2xl font-semibold text-secondary">
              {course.name}
            </h1>
            <p className="text-sm text-muted-fg tabular-nums">
              {course.student_count} enrolled {course.student_count === 1 ? 'student' : 'students'} ·{' '}
              {course.assignment_count}{' '}
              {course.assignment_count === 1 ? 'assignment' : 'assignments'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/faculty/assignments/new">
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create assignment
              </Button>
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditCode(course.code);
                setEditName(course.name);
                setEditDept(course.department ?? '');
                setEditCourseError(null);
                setEditingCourse((v) => !v);
              }}
            >
              <Edit className="h-4 w-4" aria-hidden="true" />
              Edit course
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDeleteCourseError(null);
                setConfirmDeleteCourse(true);
              }}
              className="border-danger/30 text-danger hover:bg-danger/10"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete course
            </Button>
          </div>
        </div>

        {editingCourse && (
          <form
            onSubmit={handleSaveCourseEdit}
            className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-3"
          >
            <div>
              <label htmlFor="edit-course-code" className="block text-xs font-medium text-fg">
                Course code
              </label>
              <input
                id="edit-course-code"
                type="text"
                required
                value={editCode}
                onChange={(e) => setEditCode(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-1.5 text-sm text-fg"
              />
            </div>
            <div>
              <label htmlFor="edit-course-name" className="block text-xs font-medium text-fg">
                Course name
              </label>
              <input
                id="edit-course-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-1.5 text-sm text-fg"
              />
            </div>
            <div>
              <label htmlFor="edit-course-dept" className="block text-xs font-medium text-fg">
                Department
              </label>
              <input
                id="edit-course-dept"
                type="text"
                value={editDept}
                onChange={(e) => setEditDept(e.target.value)}
                className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-1.5 text-sm text-fg"
              />
            </div>
            {editCourseError && (
              <p role="alert" className="sm:col-span-3 text-xs text-danger">
                {editCourseError}
              </p>
            )}
            <div className="sm:col-span-3 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingCourse(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={updateCourse.isPending}>
                {updateCourse.isPending ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start">
        <div className="space-y-6">
          <section
            aria-labelledby="add-student-reg-heading"
            className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2
                id="add-student-reg-heading"
                className="font-heading text-base font-semibold text-secondary"
              >
                Add student by register number
              </h2>
            </div>

            <p className="text-xs text-muted-fg leading-relaxed">
              Search an existing active student by register number and add them to this course.
            </p>

            <form onSubmit={handleAddByRegisterSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-fg"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={regQuery}
                  onChange={(e) => {
                    setRegQuery(e.target.value);
                    setAddFeedback(null);
                  }}
                  placeholder="e.g. 22CS001"
                  aria-label="Search student register number"
                  className="h-9 w-full rounded-md border border-border bg-bg pl-9 pr-3 text-sm text-fg placeholder:text-muted-fg"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={!regQuery.trim() || addStudent.isPending}
              >
                Add
              </Button>
            </form>

            {addFeedback && (
              <div
                role={addFeedback.kind === 'err' ? 'alert' : 'status'}
                className={`rounded-md border px-3 py-2 text-xs ${
                  addFeedback.kind === 'err'
                    ? 'border-danger/40 bg-danger/10 text-danger'
                    : 'border-success/40 bg-success/10 text-success'
                }`}
              >
                {addFeedback.text}
              </div>
            )}

            {regQuery.trim().length >= 2 && (
              <div className="rounded-lg border border-border bg-bg">
                {searchingStudents ? (
                  <p className="px-3 py-2.5 text-xs text-muted-fg">Searching students...</p>
                ) : matchedStudents.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-muted-fg">
                    No active student found matching &ldquo;{regQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  <ul className="max-h-56 divide-y divide-border overflow-y-auto">
                    {matchedStudents.map((st) => (
                      <li
                        key={st.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-fg">
                            {st.name}{' '}
                            {st.register_no ? (
                              <span className="font-normal tabular-nums text-muted-fg">
                                · {st.register_no}
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-muted-fg">{st.email}</p>
                        </div>
                        {st.already_enrolled ? (
                          <span className="shrink-0 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-fg">
                            Enrolled
                          </span>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={addStudent.isPending}
                            onClick={() => void handleAddStudent({ student_id: st.id })}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Add
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section
            aria-labelledby="import-roster-heading"
            className="rounded-xl border border-border bg-surface p-5 shadow-sm space-y-4"
          >
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2
              id="import-roster-heading"
              className="font-heading text-base font-semibold text-secondary"
            >
              Import student roster (.xlsx)
            </h2>
          </div>

          <p className="text-xs text-muted-fg leading-relaxed">
            Upload an Excel workbook whose first worksheet has an{' '}
            <code className="rounded bg-bg px-1 py-0.5 font-mono text-fg">email</code> column with
            active <code className="rounded bg-bg px-1 py-0.5 font-mono text-fg">@student.tce.edu</code>{' '}
            accounts. Existing enrollments are preserved.
          </p>

          <FileDropzone
            accept={['.xlsx']}
            selectedFile={selectedFile}
            onFileSelect={(file) => {
              setUploadError(null);
              setSelectedFile(file);
            }}
            disabled={importRoster.isPending}
            externalError={uploadError ?? undefined}
          />

          <Button
            type="button"
            disabled={!selectedFile || importRoster.isPending}
            onClick={handleUpload}
            className="w-full"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {importRoster.isPending ? 'Importing students...' : 'Upload & enroll students'}
          </Button>

          {importResult && (
            <div className="space-y-3 rounded-lg border border-border bg-bg p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-fg">
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
                Roster import summary
              </div>
              <dl className="grid grid-cols-3 gap-2 tabular-nums">
                <div className="rounded-md border border-border bg-surface p-2 text-center">
                  <dt className="text-muted-fg">Imported</dt>
                  <dd className="mt-0.5 text-base font-semibold text-success">
                    {importResult.imported}
                  </dd>
                </div>
                <div className="rounded-md border border-border bg-surface p-2 text-center">
                  <dt className="text-muted-fg">Existing</dt>
                  <dd className="mt-0.5 text-base font-semibold text-fg">
                    {importResult.already_enrolled}
                  </dd>
                </div>
                <div className="rounded-md border border-border bg-surface p-2 text-center">
                  <dt className="text-muted-fg">Skipped</dt>
                  <dd className="mt-0.5 text-base font-semibold text-warning">
                    {importResult.skipped}
                  </dd>
                </div>
              </dl>

              {importResult.errors.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center gap-1.5 font-medium text-warning">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Skipped rows ({importResult.errors.length})
                  </div>
                  <div className="max-h-48 overflow-y-auto rounded-md border border-border bg-surface">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border bg-bg text-muted-fg">
                        <tr>
                          <th className="px-2.5 py-1.5 font-medium">Row</th>
                          <th className="px-2.5 py-1.5 font-medium">Email</th>
                          <th className="px-2.5 py-1.5 font-medium">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {importResult.errors.map((err, idx) => (
                          <tr key={`${err.row}-${idx}`}>
                            <td className="px-2.5 py-1.5 tabular-nums text-muted-fg">
                              {err.row}
                            </td>
                            <td className="px-2.5 py-1.5 text-fg">{err.email || '—'}</td>
                            <td className="px-2.5 py-1.5 text-muted-fg">{err.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
        </div>

        <section aria-labelledby="enrolled-students-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-secondary" aria-hidden="true" />
              <h2
                id="enrolled-students-heading"
                className="font-heading text-lg font-semibold text-secondary"
              >
                Enrolled students
              </h2>
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-fg"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, register no"
                aria-label="Search enrolled students"
                className="h-9 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-sm text-fg placeholder:text-muted-fg"
              />
            </div>
          </div>

          {course.students.length === 0 ? (
            <EmptyState
              title="No students enrolled yet"
              description="Upload an Excel (.xlsx) sheet on the left to enroll students into this course."
            />
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              title="No matching students"
              description="Try another name, email, or register number."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
              <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-bg/70 text-xs font-medium text-muted-fg">
                    <th scope="col" className="px-4 py-3">Student</th>
                    <th scope="col" className="px-4 py-3">Email</th>
                    <th scope="col" className="px-4 py-3">Register No</th>
                    <th scope="col" className="px-4 py-3">Section</th>
                    <th scope="col" className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStudents.map((st) => (
                    <tr key={st.id} className="hover:bg-bg/50">
                      <td className="px-4 py-3 font-medium text-fg">{st.name}</td>
                      <td className="px-4 py-3 text-muted-fg">{st.email}</td>
                      <td className="px-4 py-3 tabular-nums text-fg">
                        {st.register_no || st.roll_no || '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-fg">{st.section || '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          aria-label={`Remove ${st.name}`}
                          onClick={() => {
                            setRemoveError(null);
                            setRemoveTarget(st);
                          }}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger/10"
                        >
                          <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget?.name ?? 'student'}?`}
        description="This removes the student from this course's roster. Their user account is not deleted."
        confirmLabel="Remove student"
        pending={removeStudent.isPending}
        error={removeError}
        onCancel={() => {
          if (!removeStudent.isPending) {
            setRemoveTarget(null);
            setRemoveError(null);
          }
        }}
        onConfirm={async () => {
          if (!removeTarget) return;
          setRemoveError(null);
          try {
            await removeStudent.mutateAsync(removeTarget.id);
            setRemoveTarget(null);
          } catch (err) {
            setRemoveError(
              err instanceof Error ? err.message : 'Unable to remove student.'
            );
          }
        }}
      />

      <ConfirmDialog
        open={confirmDeleteCourse}
        title={`Delete "${course.code} ${course.name}"?`}
        description="This removes the course and its student enrollments. Courses with existing assignments cannot be deleted until those assignments are removed."
        confirmLabel="Delete course"
        pending={deleteCourse.isPending}
        error={deleteCourseError}
        onCancel={() => {
          if (!deleteCourse.isPending) {
            setConfirmDeleteCourse(false);
            setDeleteCourseError(null);
          }
        }}
        onConfirm={async () => {
          setDeleteCourseError(null);
          try {
            await deleteCourse.mutateAsync(course.id);
            setConfirmDeleteCourse(false);
            router.replace('/faculty/courses');
          } catch (err) {
            setDeleteCourseError(
              err instanceof Error ? err.message : 'Unable to delete course.'
            );
          }
        }}
      />
    </div>
  );
}

