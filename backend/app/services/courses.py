import io
import uuid

import openpyxl
from fastapi import HTTPException
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import (
    Assignment,
    Enrollment,
    FacultySubject,
    Subject,
    User,
    UserRole,
)
from app.schemas.courses import (
    CourseStudentAddOut,
    CourseStudentAddRequest,
    CourseStudentSearchOut,
    EnrolledStudentOut,
    FacultyCourseCreate,
    FacultyCourseDetailOut,
    FacultyCourseOut,
    FacultyCourseUpdate,
    RosterImportResultOut,
    RosterImportRowError,
)
from app.security import email_allowed
from app.services.audit import write_audit
from app.services.permissions import teaches_subject


def _get_faculty_course(db: Session, faculty_id: uuid.UUID, course_id: uuid.UUID) -> Subject:
    subject = db.query(Subject).filter(Subject.id == course_id).first()
    if not subject:
        raise HTTPException(
            404,
            detail={"error": {"code": "NOT_FOUND", "message": "Course not found."}},
        )
    if not teaches_subject(db, faculty_id, course_id):
        raise HTTPException(
            403,
            detail={"error": {"code": "FORBIDDEN", "message": "You do not teach this course."}},
        )
    return subject


def list_faculty_courses(db: Session, faculty_id: uuid.UUID) -> list[FacultyCourseOut]:
    subjects = (
        db.query(Subject)
        .join(FacultySubject, FacultySubject.subject_id == Subject.id)
        .filter(FacultySubject.faculty_id == faculty_id)
        .order_by(Subject.code.asc())
        .all()
    )
    if not subjects:
        return []

    subject_ids = [s.id for s in subjects]
    student_rows = (
        db.query(Enrollment.subject_id, func.count(Enrollment.student_id))
        .join(User, User.id == Enrollment.student_id)
        .filter(
            Enrollment.subject_id.in_(subject_ids),
            User.role == UserRole.STUDENT,
            User.is_active.is_(True),
        )
        .group_by(Enrollment.subject_id)
        .all()
    )
    student_counts = {sid: int(cnt) for sid, cnt in student_rows}

    assignment_rows = (
        db.query(Assignment.subject_id, func.count(Assignment.id))
        .filter(Assignment.subject_id.in_(subject_ids))
        .group_by(Assignment.subject_id)
        .all()
    )
    assignment_counts = {sid: int(cnt) for sid, cnt in assignment_rows}

    return [
        FacultyCourseOut(
            id=s.id,
            code=s.code,
            name=s.name,
            department=s.department,
            student_count=student_counts.get(s.id, 0),
            assignment_count=assignment_counts.get(s.id, 0),
            created_at=s.created_at,
        )
        for s in subjects
    ]


def create_faculty_course(
    db: Session, faculty_id: uuid.UUID, body: FacultyCourseCreate
) -> FacultyCourseOut:
    code = body.code.strip()
    name = body.name.strip()
    department = body.department.strip() if body.department else None
    department = department or None

    if not code or not name:
        raise HTTPException(
            400,
            detail={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Course code and course name are required.",
                }
            },
        )

    existing = db.query(Subject).filter(func.lower(Subject.code) == code.lower()).first()
    if existing:
        raise HTTPException(
            409,
            detail={
                "error": {
                    "code": "DUPLICATE_CODE",
                    "message": f"Course code '{code}' already exists.",
                }
            },
        )

    subject = Subject(code=code, name=name, department=department)
    db.add(subject)
    db.flush()

    db.add(FacultySubject(faculty_id=faculty_id, subject_id=subject.id))
    db.flush()

    write_audit(
        db,
        actor_id=faculty_id,
        action="COURSE_CREATE",
        entity="subjects",
        entity_id=subject.id,
        after={
            "code": subject.code,
            "name": subject.name,
            "department": subject.department,
        },
    )

    return FacultyCourseOut(
        id=subject.id,
        code=subject.code,
        name=subject.name,
        department=subject.department,
        student_count=0,
        assignment_count=0,
        created_at=subject.created_at,
    )


def get_faculty_course_detail(
    db: Session, faculty_id: uuid.UUID, course_id: uuid.UUID
) -> FacultyCourseDetailOut:
    subject = _get_faculty_course(db, faculty_id, course_id)

    students = (
        db.query(User)
        .join(Enrollment, Enrollment.student_id == User.id)
        .filter(
            Enrollment.subject_id == course_id,
            User.role == UserRole.STUDENT,
            User.is_active.is_(True),
        )
        .order_by(User.register_no.asc().nullslast(), User.name.asc())
        .all()
    )
    assignment_count = (
        db.query(func.count(Assignment.id))
        .filter(Assignment.subject_id == course_id)
        .scalar()
        or 0
    )

    return FacultyCourseDetailOut(
        id=subject.id,
        code=subject.code,
        name=subject.name,
        department=subject.department,
        student_count=len(students),
        assignment_count=int(assignment_count),
        created_at=subject.created_at,
        students=[EnrolledStudentOut.model_validate(st) for st in students],
    )


def import_course_roster_xlsx(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
    filename: str,
    raw_bytes: bytes,
) -> RosterImportResultOut:
    _get_faculty_course(db, faculty_id, course_id)

    if not filename.lower().endswith(".xlsx"):
        raise HTTPException(
            400,
            detail={
                "error": {
                    "code": "INVALID_FILE_TYPE",
                    "message": "Only .xlsx Excel workbooks are accepted.",
                }
            },
        )

    max_bytes = get_settings().max_upload_mb * 1024 * 1024
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            413,
            detail={
                "error": {
                    "code": "FILE_TOO_LARGE",
                    "message": f"File exceeds the {get_settings().max_upload_mb} MB limit.",
                }
            },
        )
    if not raw_bytes:
        raise HTTPException(
            422,
            detail={
                "error": {
                    "code": "INVALID_WORKBOOK",
                    "message": "Uploaded Excel file is empty.",
                }
            },
        )

    wb = None
    try:
        wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
        ws = wb.active
        if ws is None:
            raise ValueError("Workbook has no active sheet.")
        rows_iter = ws.iter_rows(values_only=True)
        header_row = next(rows_iter, None)
        if not header_row:
            raise ValueError("Workbook has no header row.")

        header_map = {
            str(cell).strip().lower(): idx
            for idx, cell in enumerate(header_row)
            if cell is not None and str(cell).strip()
        }
        if "email" not in header_map:
            raise HTTPException(
                400,
                detail={
                    "error": {
                        "code": "MISSING_EMAIL_COLUMN",
                        "message": "The first worksheet must contain an 'email' column header.",
                    }
                },
            )
        email_idx = header_map["email"]

        parsed_rows: list[tuple[int, str]] = []
        for row_num, row in enumerate(rows_iter, start=2):
            if row is None or all(
                cell is None or (isinstance(cell, str) and not cell.strip())
                for cell in row
            ):
                continue
            raw_val = row[email_idx] if email_idx < len(row) else None
            email_val = str(raw_val).strip().lower() if raw_val is not None else ""
            parsed_rows.append((row_num, email_val))
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            422,
            detail={
                "error": {
                    "code": "INVALID_WORKBOOK",
                    "message": "Could not read Excel (.xlsx) workbook.",
                }
            },
        ) from exc
    finally:
        if wb is not None:
            wb.close()

    candidate_emails = sorted(
        {
            email
            for _, email in parsed_rows
            if email and email_allowed(email, UserRole.STUDENT)
        }
    )

    users_by_email: dict[str, User] = {}
    if candidate_emails:
        matched_users = (
            db.query(User)
            .filter(func.lower(User.email).in_(candidate_emails))
            .all()
        )
        users_by_email = {u.email.strip().lower(): u for u in matched_users}

    existing_enrolled_ids = {
        row[0]
        for row in db.query(Enrollment.student_id)
        .filter(Enrollment.subject_id == course_id)
        .all()
    }

    imported = 0
    already_enrolled = 0
    skipped = 0
    errors: list[RosterImportRowError] = []
    seen_in_file: set[str] = set()
    newly_enrolled_ids: list[str] = []

    for row_num, email in parsed_rows:
        if not email or not email_allowed(email, UserRole.STUDENT):
            skipped += 1
            errors.append(
                RosterImportRowError(
                    row=row_num,
                    email=email or None,
                    reason="Invalid student email (must end with @student.tce.edu).",
                )
            )
            continue

        if email in seen_in_file:
            skipped += 1
            errors.append(
                RosterImportRowError(
                    row=row_num,
                    email=email,
                    reason="Duplicate email in workbook.",
                )
            )
            continue
        seen_in_file.add(email)

        user = users_by_email.get(email)
        if not user:
            skipped += 1
            errors.append(
                RosterImportRowError(
                    row=row_num,
                    email=email,
                    reason="No active student account found for this email.",
                )
            )
            continue

        if user.role != UserRole.STUDENT:
            skipped += 1
            errors.append(
                RosterImportRowError(
                    row=row_num,
                    email=email,
                    reason="Account is not a student user.",
                )
            )
            continue

        if not user.is_active:
            skipped += 1
            errors.append(
                RosterImportRowError(
                    row=row_num,
                    email=email,
                    reason="Student account is inactive.",
                )
            )
            continue

        if user.id in existing_enrolled_ids:
            already_enrolled += 1
            continue

        db.add(Enrollment(student_id=user.id, subject_id=course_id))
        existing_enrolled_ids.add(user.id)
        newly_enrolled_ids.append(str(user.id))
        imported += 1

    if imported > 0:
        db.flush()
        write_audit(
            db,
            actor_id=faculty_id,
            action="COURSE_ROSTER_IMPORT",
            entity="subjects",
            entity_id=course_id,
            after={
                "imported": imported,
                "already_enrolled": already_enrolled,
                "skipped": skipped,
                "student_ids": newly_enrolled_ids,
            },
        )

    return RosterImportResultOut(
        imported=imported,
        already_enrolled=already_enrolled,
        skipped=skipped,
        errors=errors,
    )


def search_students_for_course(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
    query: str,
) -> list[CourseStudentSearchOut]:
    _get_faculty_course(db, faculty_id, course_id)

    cleaned = query.strip()
    if not cleaned:
        return []

    pattern = f"%{cleaned}%"
    students = (
        db.query(User)
        .filter(
            User.role == UserRole.STUDENT,
            User.is_active.is_(True),
            or_(
                User.register_no.ilike(pattern),
                User.roll_no.ilike(pattern),
            ),
        )
        .order_by(User.register_no.asc().nullslast(), User.name.asc())
        .limit(20)
        .all()
    )
    if not students:
        return []

    student_ids = [s.id for s in students]
    enrolled_ids = {
        row[0]
        for row in db.query(Enrollment.student_id)
        .filter(
            Enrollment.subject_id == course_id,
            Enrollment.student_id.in_(student_ids),
        )
        .all()
    }

    return [
        CourseStudentSearchOut(
            id=st.id,
            name=st.name,
            email=st.email,
            register_no=st.register_no,
            roll_no=st.roll_no,
            department=st.department,
            section=st.section,
            already_enrolled=st.id in enrolled_ids,
        )
        for st in students
    ]


def add_student_to_course(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
    body: CourseStudentAddRequest,
) -> CourseStudentAddOut:
    _get_faculty_course(db, faculty_id, course_id)

    reg = (body.register_no or "").strip()
    if body.student_id is None and not reg:
        raise HTTPException(
            400,
            detail={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Provide a register number or student ID.",
                }
            },
        )

    q = db.query(User).filter(User.role == UserRole.STUDENT, User.is_active.is_(True))
    if body.student_id is not None:
        student = q.filter(User.id == body.student_id).first()
    else:
        student = q.filter(
            or_(
                func.lower(User.register_no) == reg.lower(),
                func.lower(User.roll_no) == reg.lower(),
            )
        ).first()

    if not student:
        raise HTTPException(
            404,
            detail={
                "error": {
                    "code": "STUDENT_NOT_FOUND",
                    "message": "No active student account found for that register number.",
                }
            },
        )

    existing = (
        db.query(Enrollment)
        .filter(
            Enrollment.subject_id == course_id,
            Enrollment.student_id == student.id,
        )
        .first()
    )
    if existing:
        return CourseStudentAddOut(
            student=EnrolledStudentOut.model_validate(student),
            already_enrolled=True,
        )

    db.add(Enrollment(student_id=student.id, subject_id=course_id))
    db.flush()
    write_audit(
        db,
        actor_id=faculty_id,
        action="COURSE_STUDENT_ADD",
        entity="subjects",
        entity_id=course_id,
        after={
            "student_id": str(student.id),
            "register_no": student.register_no,
            "email": student.email,
        },
    )

    return CourseStudentAddOut(
        student=EnrolledStudentOut.model_validate(student),
        already_enrolled=False,
    )


def remove_student_from_course(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
    student_id: uuid.UUID,
) -> None:
    _get_faculty_course(db, faculty_id, course_id)

    enrollment = (
        db.query(Enrollment)
        .filter(
            Enrollment.subject_id == course_id,
            Enrollment.student_id == student_id,
        )
        .first()
    )
    if not enrollment:
        raise HTTPException(
            404,
            detail={
                "error": {
                    "code": "ENROLLMENT_NOT_FOUND",
                    "message": "Student is not enrolled in this course.",
                }
            },
        )

    db.delete(enrollment)
    db.flush()
    write_audit(
        db,
        actor_id=faculty_id,
        action="COURSE_STUDENT_REMOVE",
        entity="subjects",
        entity_id=course_id,
        before={"student_id": str(student_id)},
    )


def delete_faculty_course(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
) -> None:
    subject = _get_faculty_course(db, faculty_id, course_id)

    has_assignment = (
        db.query(Assignment.id)
        .filter(Assignment.subject_id == course_id)
        .first()
        is not None
    )
    if has_assignment:
        raise HTTPException(
            409,
            detail={
                "error": {
                    "code": "COURSE_HAS_ASSIGNMENTS",
                    "message": "Cannot delete a course that has assignments. Delete its assignments first.",
                }
            },
        )

    before = {
        "code": subject.code,
        "name": subject.name,
        "department": subject.department,
    }
    db.query(Enrollment).filter(Enrollment.subject_id == course_id).delete(
        synchronize_session=False
    )
    db.query(FacultySubject).filter(FacultySubject.subject_id == course_id).delete(
        synchronize_session=False
    )
    write_audit(
        db,
        actor_id=faculty_id,
        action="COURSE_DELETE",
        entity="subjects",
        entity_id=course_id,
        before=before,
    )
    db.delete(subject)
    db.flush()


def update_faculty_course(
    db: Session,
    faculty_id: uuid.UUID,
    course_id: uuid.UUID,
    body: FacultyCourseUpdate,
) -> FacultyCourseOut:
    subject = _get_faculty_course(db, faculty_id, course_id)
    updates = body.model_dump(exclude_unset=True)
    before = {
        "code": subject.code,
        "name": subject.name,
        "department": subject.department,
    }

    if "code" in updates:
        new_code = (updates["code"] or "").strip()
        if not new_code:
            raise HTTPException(
                400,
                detail={"error": {"code": "VALIDATION_ERROR", "message": "Course code cannot be empty."}},
            )
        dup = (
            db.query(Subject)
            .filter(func.lower(Subject.code) == new_code.lower(), Subject.id != course_id)
            .first()
        )
        if dup:
            raise HTTPException(
                409,
                detail={"error": {"code": "DUPLICATE_CODE", "message": f"Course code '{new_code}' already exists."}},
            )
        subject.code = new_code

    if "name" in updates:
        new_name = (updates["name"] or "").strip()
        if not new_name:
            raise HTTPException(
                400,
                detail={"error": {"code": "VALIDATION_ERROR", "message": "Course name cannot be empty."}},
            )
        subject.name = new_name

    if "department" in updates:
        dept = updates["department"].strip() if updates["department"] else None
        subject.department = dept or None

    db.flush()
    write_audit(
        db,
        actor_id=faculty_id,
        action="COURSE_UPDATE",
        entity="subjects",
        entity_id=subject.id,
        before=before,
        after={
            "code": subject.code,
            "name": subject.name,
            "department": subject.department,
        },
    )

    student_count = (
        db.query(func.count(Enrollment.student_id))
        .join(User, User.id == Enrollment.student_id)
        .filter(
            Enrollment.subject_id == course_id,
            User.role == UserRole.STUDENT,
            User.is_active.is_(True),
        )
        .scalar()
        or 0
    )
    assignment_count = (
        db.query(func.count(Assignment.id))
        .filter(Assignment.subject_id == course_id)
        .scalar()
        or 0
    )

    return FacultyCourseOut(
        id=subject.id,
        code=subject.code,
        name=subject.name,
        department=subject.department,
        student_count=int(student_count),
        assignment_count=int(assignment_count),
        created_at=subject.created_at,
    )



