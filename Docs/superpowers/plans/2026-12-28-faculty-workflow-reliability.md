# Faculty Workflow Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add faculty-owned courses with safe Excel roster imports, reduce dashboard/submission API query fan-out, and make evaluation requests reliably asynchronous.

**Architecture:** Reuse `subjects`, `faculty_subjects`, and `enrollments`; document narrowly scoped faculty course endpoints and one dashboard summary endpoint. Batch dashboard/submission queries in SQL and dispatch evaluation work through the existing Celery task with an atomic database claim.

**Tech Stack:** FastAPI, SQLAlchemy, PostgreSQL, Celery/Redis, `openpyxl` (approved), Next.js App Router, TypeScript, TanStack Query.

**Spec:** `Docs/superpowers/specs/2026-12-28-faculty-workflow-reliability-design.md`

## Global Constraints

- "All state changes go through `app/services/state.py`."
- "Every change to marks, status, rubric or users writes an `audit_log` row" in the same transaction.
- "Check the role and the ownership on every endpoint" with role and subject-membership checks.
- "No marks before release." Student endpoints only read released marks.
- "Do not add other frameworks." Keep the configured FastAPI/SQLAlchemy/Celery stack.
- Preserve the existing schema; do not introduce tables, columns, or enums.
- Use the configured upload-size limit, accept `.xlsx` only, and match existing active students by normalized email.
- Roster imports are add-only and report row-level results; never create users or remove enrollments.
- All API changes must be documented before implementation; errors use the project envelope.
- Frontend calls go through `api` and query hooks; use existing design tokens and accessible states.

## Review Focus

- Faculty cannot access another faculty member’s course or import its roster: test a foreign course id returns 403/404 without changes.
- Malformed workbooks, missing `email` header, oversized files, wrong extension, unknown/inactive/non-student email, and duplicate rows return explicit row/file errors without removing enrollments.
- A repeated valid roster upload is idempotent and does not duplicate audit-worthy enrollment changes.
- Dashboard count queries include empty assignments and all intended statuses; a recent-activity limit is deterministic.
- Duplicate/concurrent worker delivery cannot invoke the evaluator twice for one queued evaluation.
- Broker dispatch failure is visible to the caller and leaves evaluation records recoverable by a later start request.
- Existing result-release and student visibility protections remain unchanged.

---

### Task 1: Document the faculty workflow contracts

**Files:**
- Modify: `Docs/05_API_Specification.md`
- Modify: `backend/docs/03_API_Specification.md`
- Modify: `Docs/03_Routes_and_Navigation.md`
- Modify: `Docs/05_Screen_Specifications.md`
- Modify: `Docs/06_State_Data_and_API_Integration.md`
- Test: documentation review against the design spec

**Interfaces:**
- Defines `GET/POST /faculty/courses`, `GET /faculty/courses/{course_id}`, `POST /faculty/courses/{course_id}/students/import`, and `GET /faculty/dashboard`.
- Defines the queued evaluation response and spreadsheet row-result schema used by later tasks.

- [ ] **Step 1: Add endpoint contracts** with role, ownership, response, duplicate-course, upload-validation, partial-row, and dispatch-failure behavior.
- [ ] **Step 2: Add faculty route/page entries** for course list/create and course detail/roster import; preserve existing assignment routes.
- [ ] **Step 3: Update screen and integration maps** for dashboard summaries, course screens, roster errors, and queued evaluation progress.
- [ ] **Step 4: Review docs** against the approved design; verify no database schema changes or undocumented endpoints are implied.

### Task 2: Implement course ownership and add-only Excel enrollment

**Files:**
- Modify: `backend/requirements.txt`
- Modify: `backend/app/main.py`
- Create: `backend/app/api/faculty.py`
- Create: `backend/app/schemas/courses.py`
- Create: `backend/app/services/courses.py`
- Test: `backend/tests/test_faculty_courses.py`

**Interfaces:**
- `GET /faculty/courses` lists only the signed-in faculty member’s mapped subjects.
- `POST /faculty/courses` accepts the existing subject code/name fields and atomically creates the subject, faculty mapping, and audit row.
- `GET /faculty/courses/{course_id}` returns course details and its enrolled students only to assigned faculty.
- `POST /faculty/courses/{course_id}/students/import` accepts an `.xlsx` file with an `email` header and returns imported/already-enrolled/skipped counts plus row errors.

- [ ] **Step 1: Write failing tests** for course creation/mapping, duplicate course code, foreign-course access, valid import, unknown user, inactive/non-student user, malformed workbook, wrong extension/oversize file, duplicate rows, and repeated add-only import.
- [ ] **Step 2: Run** `cd backend; pytest tests/test_faculty_courses.py -q` and confirm the new cases fail for missing behavior.
- [ ] **Step 3: Add `openpyxl`** to the backend requirements and implement bounded `.xlsx` parsing, email matching, add-only enrollment, ownership guards, and audit rows in the course service/router.
- [ ] **Step 4: Run** `cd backend; pytest tests/test_faculty_courses.py -q` and confirm all cases pass.

### Task 3: Build faculty course pages

**Files:**
- Modify: `frontend/components/layout/sidebarNav.ts`
- Modify: `frontend/lib/queries/faculty.ts`
- Create: `frontend/app/faculty/courses/page.tsx`
- Create: `frontend/app/faculty/courses/[id]/page.tsx`
- Test: frontend lint and type checking

**Interfaces:**
- Query hooks consume the course and import response schemas from Task 2.
- Course list page supports create and navigation; course detail page displays enrolled students and imports `.xlsx`.

- [ ] **Step 1: Add typed query/mutation hooks** for course list, create, detail, and roster import with targeted invalidation.
- [ ] **Step 2: Add faculty navigation** to Courses.
- [ ] **Step 3: Build list/create and detail/import screens** with loading, empty, error, success, and row-error states; validate `.xlsx` client-side while relying on the API as authority.
- [ ] **Step 4: Run** `cd frontend; npm run lint` and `cd frontend; npx tsc --noEmit`; fix any introduced failures.

### Task 4: Replace dashboard request fan-out and batch submission reads

**Files:**
- Modify: `backend/app/api/faculty.py`
- Modify: `backend/app/api/review.py`
- Create: `backend/app/schemas/faculty.py`
- Modify: `frontend/lib/queries/faculty.ts`
- Modify: `frontend/app/faculty/page.tsx`
- Test: `backend/tests/test_faculty_dashboard.py`
- Test: `backend/tests/test_evaluation_trigger.py`

**Interfaces:**
- `GET /faculty/dashboard` returns assignment summaries, counts, and a bounded recent-activity list for the current faculty member.
- Existing `GET /assignments/{assignment_id}/submissions` retains its response shape and ownership rules while loading related data in batches.

- [ ] **Step 1: Write failing tests** for dashboard ownership, summary counts across statuses, deterministic recent activity, and submission-list field parity.
- [ ] **Step 2: Run** `cd backend; pytest tests/test_faculty_dashboard.py tests/test_evaluation_trigger.py -q` and confirm failures.
- [ ] **Step 3: Implement grouped dashboard queries and batched submission related-data queries**; avoid per-assignment or per-submission query loops.
- [ ] **Step 4: Replace the dashboard `useQueries` fan-out** with the single dashboard query while preserving assignment filters, counts, and recent activity.
- [ ] **Step 5: Run** targeted backend tests, `cd frontend; npm run lint`, and `cd frontend; npx tsc --noEmit`.

### Task 5: Queue evaluations and claim jobs atomically

**Files:**
- Modify: `backend/app/api/review.py`
- Modify: `backend/app/workers/tasks.py`
- Modify: `backend/app/services/scheduler.py`
- Modify: `frontend/lib/queries/faculty.ts`
- Modify: `frontend/app/faculty/assignments/[id]/evaluation/page.tsx`
- Test: `backend/tests/test_evaluation_trigger.py`
- Test: `backend/tests/test_reliability.py`

**Interfaces:**
- Start-evaluation keeps its existing path and returns promptly with queued/skipped counts; it no longer returns completed marks from inline execution.
- Re-evaluation enqueues the same Celery task and returns a queued result.
- `run_evaluation` claims one queued evaluation atomically before provider work; a duplicate delivery returns `SKIPPED`.

- [ ] **Step 1: Replace synchronous API tests** with tests asserting commit-before-dispatch, immediate queued response, safe repeated start, and explicit broker failure.
- [ ] **Step 2: Add a concurrency/claim test** proving a duplicate delivery cannot claim a RUNNING evaluation.
- [ ] **Step 3: Run** `cd backend; pytest tests/test_evaluation_trigger.py tests/test_reliability.py tests/test_eval_reliability.py -q` and verify the new tests fail.
- [ ] **Step 4: Dispatch Celery tasks after committing queued rows**, preserve recoverable QUEUED evaluations on dispatch errors, and use an atomic row-locked claim in the worker.
- [ ] **Step 5: Queue single-submission re-evaluations** through the same task and ensure state transitions/audit behavior still pass through existing services.
- [ ] **Step 6: Update the evaluation page** to report queued work and rely on submission polling for progress rather than waiting for completed marks.
- [ ] **Step 7: Run** `cd backend; pytest tests/test_evaluation_trigger.py tests/test_reliability.py tests/test_eval_reliability.py -q`, then the full backend test suite, frontend lint, type check, and production build.

## Execution order

Run Tasks 1–3 as the course vertical slice, then Task 4, then Task 5. The dashboard and worker changes both depend on their documented contracts; the worker slice is last because it changes visible evaluation timing and its frontend interaction.
