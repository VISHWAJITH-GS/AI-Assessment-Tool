# Faculty Workflow Reliability Design

## Intent

Make the faculty assignment workflow more reliable and reduce unnecessary API/database work. Add faculty-managed courses (using the existing subject model) and safe, add-only `.xlsx` enrollment of existing students.

## Goals

- Faculty can create and view courses they teach, with course code and name.
- Faculty can import an Excel roster by registered student email without creating accounts or removing existing enrollments.
- The faculty dashboard loads its assignment summaries and recent activity in one request.
- Submission-list reads avoid per-submission database queries.
- Evaluation requests enqueue Celery jobs and return without waiting for AI/provider work.
- Ownership checks, audit logging, error handling, and assignment/submission state transitions remain server-enforced.

## Non-goals

- New database tables or columns; `subjects`, `faculty_subjects`, and `enrollments` already model these concepts.
- Student account creation, roster replacement, coding evaluations, or new student-visible evaluation data.
- Replacing the existing Celery/Redis stack.

## Constraints and decisions

- `Subject` is the project’s course concept. Course codes remain globally unique.
- A newly created course is assigned to its creating faculty member through `faculty_subjects`.
- Roster rows match active `STUDENT` users by normalized email. Existing enrollments are preserved; duplicate enrollments are reported as already enrolled. Valid rows may be enrolled even when other rows are invalid, and the response reports row-level outcomes.
- The user approved adding `openpyxl` for `.xlsx` parsing. Upload size uses the existing configured limit.
- Course creation, enrollment changes, and evaluation-related state changes are audited in their database transactions.
- Endpoint and screen documentation is updated before implementation. New API routes are documented rather than added implicitly.
- All evaluation state changes continue through `services/state.py`; workers own execution and retries.

## Approaches

1. **Keep the dashboard fan-out and only tune retries.** Smallest diff, but preserves one submissions request per assignment and the database N+1 query.
2. **Replace existing subject/course tables or introduce a new job subsystem.** Adds schema and operational complexity despite existing subject mappings and Celery workers.
3. **Recommended: preserve the schema, add a faculty dashboard aggregate endpoint, batch submission-list queries, and dispatch evaluations through existing Celery tasks.** Add a focused faculty course API and pages using the existing mapping tables. This removes the measured fan-out without changing the domain model or worker stack.

## Design

### Courses and roster import

- Add documented faculty course list/create/detail and roster-import routes.
- Scope every course read/write to a `faculty_subjects` mapping for the signed-in faculty member.
- Create a subject and its faculty mapping in one transaction; reject duplicate course codes.
- Parse the first worksheet of `.xlsx` files with a required `email` header. Normalize addresses, accept only active student accounts with the student email domain, and return imported/already-enrolled/skipped counts plus row-specific errors.
- Keep valid row enrollments and their audit records in the same request transaction. Never delete existing enrollments.
- Add faculty course list and course detail/roster pages, reachable from faculty navigation.

### Dashboard and submission query efficiency

- Add documented `GET /faculty/dashboard`, returning the faculty’s assignments with aggregate submission/pending/flagged counts and a bounded recent-activity list.
- Build aggregates in grouped SQL queries instead of per-assignment frontend requests.
- Refactor `GET /assignments/{id}/submissions` to batch-load owners, latest evaluations, flagged-score counts, and marks rather than querying those entities once per submission.
- Keep assignment/submission detail APIs and their permission behavior unchanged.

### Evaluation reliability

- Keep the existing start-evaluation route, but commit queued evaluation rows and dispatch `evaluate_submission` Celery tasks instead of running evaluation inline.
- Return the queued count promptly. The faculty UI reports that work is queued and relies on existing submission polling for progress.
- Make evaluation claiming atomic so concurrent/retried Celery deliveries cannot run the same queued evaluation twice.
- Queue single-submission re-evaluations through the same worker task.
- If dispatch fails, preserve queued records for retry, return an explicit service error, and make repeated start requests safe and idempotent.

## Documentation and verification

Update the API specification, route map, screen specification, and frontend API integration map. Add focused tests for course ownership, add-only/idempotent roster import and invalid rows, batched dashboard/submission results, atomic task claiming, and queued API behavior. Run targeted backend tests and frontend lint/type/build checks.
