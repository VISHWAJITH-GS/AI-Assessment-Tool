'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, API_BASE } from '@/api';
import type { RequiredFileSlot, SubjectOut, SubmissionFileOut } from '@/lib/types';
import type { AssignmentStatus } from '@/status';

export interface FacultyAssignmentOut {
  id: string;
  subject_id: string;
  created_by: string;
  type: 'WRITTEN' | 'REPORT' | 'GFORM' | 'CODING';
  title: string;
  instructions: string | null;
  core_idea: string | null;
  max_marks: string;
  deadline: string | null;
  status: AssignmentStatus;
  is_group: boolean;
  max_group_size: number | null;
  late_penalty_per_day: string;
  late_penalty_cap: string;
  hard_cutoff_days: number | null;
  show_ai_label: boolean;
  rubric_version: number;
  required_files?: RequiredFileSlot[];
  created_at: string;
  updated_at: string;
}

export interface RubricCriterionOut {
  id: string;
  position: number;
  name: string;
  description: string | null;
  max_marks: string;
  levels_json: unknown[];
}

export interface FacultyAssignmentDetailOut extends FacultyAssignmentOut {
  criteria: RubricCriterionOut[];
}

export interface FacultySubmissionListItem {
  id: string;
  student_id: string | null;
  group_id?: string | null;
  student_name?: string | null;
  register_no?: string | null;
  attempt_no: number;
  status: string;
  submitted_at: string;
  is_late: boolean;
  hours_late: string;
  ai_total?: string | null;
  final_total?: string | null;
  flagged_count?: number;
}

export interface CriterionScoreOut {
  id: string;
  criterion_id: string;
  criterion_name: string;
  max_marks: string;
  ai_marks: string;
  final_marks: string;
  reason: string;
  evidence: string | null;
  confidence: string;
  flagged: boolean;
  flag_reason?: string | null;
}

export interface FacultySubmissionDetailOut {
  id: string;
  assignment_id: string;
  student_id: string | null;
  group_id?: string | null;
  attempt_no: number;
  status: string;
  submitted_at: string;
  is_late: boolean;
  hours_late: string;
  file_path: string | null;
  extracted_text: string | null;
  extraction_quality: string | null;
  evaluation: {
    id: string;
    status: string;
    provider: string;
    model: string;
    total_ai_marks: string | null;
    overall_confidence: string | null;
    error: string | null;
    injection_warning?: string | null;
    notes?: string | null;
    scores: CriterionScoreOut[];
  } | null;
  files?: SubmissionFileOut[];
  marks: {
    id: string;
    raw_total: string;
    penalty_percent: string;
    final_total: string;
    released_at: string | null;
  }[];
}

export interface FacultyCourseOut {
  id: string;
  code: string;
  name: string;
  department: string | null;
  student_count: number;
  assignment_count: number;
  created_at: string;
}

export interface EnrolledStudentOut {
  id: string;
  name: string;
  email: string;
  register_no: string | null;
  roll_no: string | null;
  department: string | null;
  section: string | null;
}

export interface FacultyCourseDetailOut extends FacultyCourseOut {
  students: EnrolledStudentOut[];
}

export interface RosterImportRowError {
  row: number;
  email: string | null;
  reason: string;
}

export interface RosterImportResultOut {
  imported: number;
  already_enrolled: number;
  skipped: number;
  errors: RosterImportRowError[];
}

export interface CourseStudentSearchOut extends EnrolledStudentOut {
  already_enrolled: boolean;
}

export interface CourseStudentAddOut {
  student: EnrolledStudentOut;
  already_enrolled: boolean;
}

export function useSearchCourseStudents(courseId: string, query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['faculty', 'courses', courseId, 'student-search', trimmed],
    queryFn: () =>
      api.get<CourseStudentSearchOut[]>(
        `/faculty/courses/${courseId}/students/search?q=${encodeURIComponent(trimmed)}`
      ),
    enabled: Boolean(courseId) && trimmed.length >= 2,
  });
}

export function useAddCourseStudent(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { student_id?: string; register_no?: string }) =>
      api.post<CourseStudentAddOut>(`/faculty/courses/${courseId}/students`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId, 'student-search'] });
    },
  });
}

export function useDeleteFacultyCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (courseId: string) => api.del<void>(`/faculty/courses/${courseId}`),
    onSuccess: (_data, courseId) => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['me', 'subjects'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
      qc.removeQueries({ queryKey: ['faculty', 'courses', courseId] });
    },
  });
}

export function useRemoveCourseStudent(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (studentId: string) =>
      api.del<void>(`/faculty/courses/${courseId}/students/${studentId}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId, 'student-search'] });
    },
  });
}

export function useFacultyCourses() {
  return useQuery({
    queryKey: ['faculty', 'courses'],
    queryFn: () => api.get<FacultyCourseOut[]>('/faculty/courses'),
  });
}

export function useCreateFacultyCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { code: string; name: string; department?: string | null }) =>
      api.post<FacultyCourseOut>('/faculty/courses', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['me', 'subjects'] });
    },
  });
}

export function useFacultyCourseDetail(courseId: string) {
  return useQuery({
    queryKey: ['faculty', 'courses', courseId],
    queryFn: () => api.get<FacultyCourseDetailOut>(`/faculty/courses/${courseId}`),
    enabled: Boolean(courseId),
  });
}

export function useUpdateFacultyCourse(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { code?: string; name?: string; department?: string | null }) =>
      api.patch<FacultyCourseOut>(`/faculty/courses/${courseId}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId] });
      qc.invalidateQueries({ queryKey: ['me', 'subjects'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export function useImportCourseRoster(courseId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append('file', file);
      return api.upload<RosterImportResultOut>(`/faculty/courses/${courseId}/students/import`, form);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'courses'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'courses', courseId] });
    },
  });
}

export function useFacultySubjects() {
  return useQuery({
    queryKey: ['me', 'subjects'],
    queryFn: () => api.get<SubjectOut[]>('/me/subjects'),
  });
}

export interface FacultyDashboardAssignmentItem extends FacultyAssignmentOut {
  subject_code: string;
  subject_name: string;
  submission_count: number;
  pending_count: number;
  flagged_count: number;
}

export interface FacultyDashboardStats {
  total_assignments: number;
  active_assignments: number;
  ready_to_release: number;
  released_assignments: number;
  total_submissions: number;
  pending_evaluations: number;
  flagged_criteria: number;
  reviewed_submissions: number;
  pending_review_submissions: number;
  attention_submissions: number;
}

export interface FacultyRecentActivityItem {
  submission_id: string;
  assignment_id: string;
  assignment_title: string;
  student_name: string | null;
  register_no: string | null;
  status: string;
  submitted_at: string;
  is_late: boolean;
  flagged_count: number;
}

export interface FacultyDashboardOut {
  subjects: SubjectOut[];
  assignments: FacultyDashboardAssignmentItem[];
  stats: FacultyDashboardStats;
  recent_activity: FacultyRecentActivityItem[];
}

export function useFacultyDashboard() {
  return useQuery({
    queryKey: ['faculty', 'dashboard'],
    queryFn: () => api.get<FacultyDashboardOut>('/faculty/dashboard'),
    refetchInterval: (query) => {
      const assignments = query.state.data?.assignments;
      return assignments?.some((a) => a.status === 'EVALUATING') ? 5000 : false;
    },
  });
}

export function useFacultyAssignments() {
  return useQuery({
    queryKey: ['faculty', 'assignments'],
    queryFn: () => api.get<{ items: FacultyAssignmentOut[]; total: number }>('/assignments'),
  });
}

export function useFacultyAssignment(id: string) {
  return useQuery({
    queryKey: ['faculty', 'assignments', id],
    queryFn: () => api.get<FacultyAssignmentDetailOut>(`/assignments/${id}`),
    enabled: Boolean(id),
  });
}

export function useCreateAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api.post<FacultyAssignmentOut>('/assignments', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export function useUpdateAssignment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (arg: { assignmentId?: string; body: Record<string, unknown> } | Record<string, unknown>) => {
      const hasWrapper =
        typeof arg === 'object' &&
        arg !== null &&
        'body' in arg &&
        typeof (arg as { body?: unknown }).body === 'object';
      const targetId = hasWrapper ? ((arg as { assignmentId?: string }).assignmentId ?? id) : id;
      const payload = hasWrapper ? (arg as { body: Record<string, unknown> }).body : arg;
      return api.put<FacultyAssignmentOut>(`/assignments/${targetId}`, payload);
    },
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', updated.id] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export function useUpdateRubric(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      arg:
        | {
            assignmentId?: string;
            criteria: { name: string; description?: string | null; max_marks: number; levels_json: unknown[] }[];
          }
        | { name: string; description?: string | null; max_marks: number; levels_json: unknown[] }[]
    ) => {
      const isArray = Array.isArray(arg);
      const targetId = isArray ? id : (arg.assignmentId ?? id);
      const criteria = isArray ? arg : arg.criteria;
      return api.put(`/assignments/${targetId}/rubric`, { criteria });
    },
    onSuccess: (_data, arg) => {
      const targetId = Array.isArray(arg) ? id : (arg.assignmentId ?? id);
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', targetId] });
    },
  });
}

export function useSaveAssignment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId?: string) =>
      api.post<FacultyAssignmentOut>(`/assignments/${assignmentId ?? id}/save`),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', saved.id] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export function usePublishAssignment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId?: string) =>
      api.post<FacultyAssignmentOut>(`/assignments/${assignmentId ?? id}/publish`),
    onSuccess: (published) => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', published.id] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export function useDeleteAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (assignmentId: string) => api.del<void>(`/assignments/${assignmentId}`),
    onSuccess: (_data, assignmentId) => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
      qc.removeQueries({ queryKey: ['faculty', 'assignments', assignmentId] });
    },
  });
}

export function useAssignmentSubmissions(id: string) {
  return useQuery({
    queryKey: ['faculty', 'assignments', id, 'submissions'],
    queryFn: () => api.get<FacultySubmissionListItem[]>(`/assignments/${id}/submissions`),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const list = query.state.data;
      return list?.some((s) => s.status === 'EVALUATING') ? 3000 : false;
    },
  });
}

export function submissionFileUrl(sid: string, fileId?: string): string {
  return fileId
    ? `${API_BASE}/submissions/${sid}/files/${fileId}`
    : `${API_BASE}/submissions/${sid}/file`;
}

export function assignmentExcelExportUrl(assignmentId: string): string {
  return `${API_BASE}/assignments/${assignmentId}/export`;
}

export function useSubmissionDetail(sid: string) {
  return useQuery({
    queryKey: ['faculty', 'submissions', sid],
    queryFn: () => api.get<FacultySubmissionDetailOut>(`/submissions/${sid}`),
    enabled: Boolean(sid),
    refetchInterval: (query) => {
      const sub = query.state.data;
      if (!sub) return false;
      const evStatus = sub.evaluation?.status;
      return sub.status === 'EVALUATING' || evStatus === 'QUEUED' || evStatus === 'RUNNING'
        ? 3000
        : false;
    },
  });
}

export function usePatchCriterionScore(sid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ scoreId, final_marks }: { scoreId: string; final_marks: number }) =>
      api.patch(`/criterion-scores/${scoreId}`, { final_marks }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty', 'submissions', sid] }),
  });
}

export function useApproveSubmission(assignmentId: string, sid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`/submissions/${sid}/approve`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'submissions', sid] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'submissions'] });
    },
  });
}

export function useBulkApprove(assignmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`/assignments/${assignmentId}/approve-unflagged`),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'submissions'] }),
  });
}

export function useReEvaluateSubmission(assignmentId: string, sid: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<{ queued: boolean; evaluation_id: string | null; status: string; error?: string | null }>(
        `/submissions/${sid}/re-evaluate`
      ),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'submissions', sid] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'submissions'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export interface StartEvaluationResult {
  queued: number;
  evaluation_ids: string[];
  status: string;
}

export function useStartEvaluation(assignmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api.post<StartEvaluationResult>(`/internal/assignments/${assignmentId}/start-evaluation`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'submissions'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}

export interface ReleaseSummaryOut {
  total: number;
  reviewed: number;
  unreviewed: number;
  flagged: number;
}

export function useReleaseSummary(assignmentId: string) {
  return useQuery({
    queryKey: ['faculty', 'assignments', assignmentId, 'release-summary'],
    queryFn: () =>
      api.get<ReleaseSummaryOut>(`/assignments/${assignmentId}/release-summary`),
    enabled: Boolean(assignmentId),
  });
}

export function useReleaseMarks(assignmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`/assignments/${assignmentId}/release`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'release-summary'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'assignments', assignmentId, 'submissions'] });
      qc.invalidateQueries({ queryKey: ['faculty', 'dashboard'] });
    },
  });
}
