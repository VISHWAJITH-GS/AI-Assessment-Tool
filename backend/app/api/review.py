import io
import logging
import re
import uuid
from pathlib import Path

import openpyxl
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

logger = logging.getLogger("app.api.review")

from app.db.models import (
    Assignment,
    CriterionScore,
    Enrollment,
    EvalStatus,
    Evaluation,
    Group,
    GroupMember,
    Mark,
    RubricCriterion,
    Subject,
    Submission,
    SubmissionFile,
    User,
    UserRole,
)
from app.deps import get_db, get_storage
from app.schemas.review import (
    CriterionScoreOut,
    CriterionScorePatch,
    EvaluationOut,
    MarkOut,
    ReleaseSummaryOut,
    SubmissionDetailOut,
    SubmissionListItem,
    SubmissionMarksPatch,
)
from app.security import current_user, require_role
from app.services import marks as marks_svc
from app.services import scheduler as sched_svc
from app.services.permissions import teaches_subject
from app.storage.base import Storage
from app.workers.tasks import evaluate_submission

router = APIRouter(tags=["review"])


def _check_faculty_assignment(db: Session, assignment_id: uuid.UUID, user: dict) -> Assignment:
    assignment = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "Assignment not found."}})
    if user["role"] == "FACULTY" and not teaches_subject(db, uuid.UUID(user["id"]), assignment.subject_id):
        raise HTTPException(403, detail={"error": {"code": "FORBIDDEN", "message": "You do not teach this subject."}})
    return assignment


@router.get("/assignments/{assignment_id}/submissions", response_model=list[SubmissionListItem])
def list_assignment_submissions(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY", "ADMIN")),
    db: Session = Depends(get_db),
):
    _check_faculty_assignment(db, assignment_id, user)
    subs = (
        db.query(Submission)
        .filter(Submission.assignment_id == assignment_id, Submission.is_latest.is_(True))
        .order_by(Submission.submitted_at.desc(), Submission.id.desc())
        .all()
    )
    if not subs:
        return []

    sub_ids = [s.id for s in subs]
    student_ids = {s.student_id for s in subs if s.student_id is not None}
    group_ids = {s.group_id for s in subs if s.group_id is not None}

    students_by_id = (
        {u.id: u for u in db.query(User).filter(User.id.in_(student_ids)).all()}
        if student_ids
        else {}
    )
    groups_by_id = (
        {g.id: g for g in db.query(Group).filter(Group.id.in_(group_ids)).all()}
        if group_ids
        else {}
    )

    eval_rows = (
        db.query(Evaluation)
        .filter(Evaluation.submission_id.in_(sub_ids))
        .order_by(Evaluation.created_at.desc())
        .all()
    )
    latest_eval_by_sub: dict[uuid.UUID, Evaluation] = {}
    for ev in eval_rows:
        if ev.submission_id not in latest_eval_by_sub:
            latest_eval_by_sub[ev.submission_id] = ev

    latest_eval_ids = [ev.id for ev in latest_eval_by_sub.values()]
    flagged_by_eval: dict[uuid.UUID, int] = {}
    if latest_eval_ids:
        flag_rows = (
            db.query(CriterionScore.evaluation_id, func.count(CriterionScore.id))
            .filter(
                CriterionScore.evaluation_id.in_(latest_eval_ids),
                CriterionScore.flagged.is_(True),
            )
            .group_by(CriterionScore.evaluation_id)
            .all()
        )
        flagged_by_eval = {ev_id: int(cnt) for ev_id, cnt in flag_rows}

    mark_rows = db.query(Mark).filter(Mark.submission_id.in_(sub_ids)).all()
    mark_by_sub: dict[uuid.UUID, Mark] = {}
    for m in mark_rows:
        if m.submission_id not in mark_by_sub:
            mark_by_sub[m.submission_id] = m

    out: list[SubmissionListItem] = []
    for sub in subs:
        ev = latest_eval_by_sub.get(sub.id)
        flagged_count = flagged_by_eval.get(ev.id, 0) if ev else 0
        mark = mark_by_sub.get(sub.id)
        final_total = mark.final_total if mark else None
        ai_total = ev.total_ai_marks if ev else None

        student_name: str | None = None
        register_no: str | None = None
        if sub.student_id is not None and sub.student_id in students_by_id:
            st = students_by_id[sub.student_id]
            student_name = st.name
            register_no = st.register_no
        elif sub.group_id is not None and sub.group_id in groups_by_id:
            student_name = groups_by_id[sub.group_id].name

        out.append(
            SubmissionListItem(
                id=sub.id,
                student_id=sub.student_id,
                group_id=sub.group_id,
                student_name=student_name,
                register_no=register_no,
                attempt_no=sub.attempt_no,
                status=sub.status,
                submitted_at=sub.submitted_at,
                is_late=sub.is_late,
                hours_late=sub.hours_late,
                total_ai_marks=ai_total,
                ai_total=ai_total,
                final_total=final_total,
                has_flags=flagged_count > 0,
                flagged_count=flagged_count,
            )
        )
    return out


@router.get("/submissions/{submission_id}", response_model=SubmissionDetailOut)
def get_submission_detail(
    submission_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY", "ADMIN")),
    db: Session = Depends(get_db),
):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "Submission not found."}})
    _check_faculty_assignment(db, sub.assignment_id, user)

    ev = (
        db.query(Evaluation)
        .filter(Evaluation.submission_id == sub.id)
        .order_by(Evaluation.created_at.desc())
        .first()
    )
    eval_out: EvaluationOut | None = None
    if ev:
        meta = ev.raw_output_json.get("_meta", {}) if isinstance(ev.raw_output_json, dict) else {}
        flag_reasons_map = meta.get("flag_reasons", {}) if isinstance(meta, dict) else {}
        rows = (
            db.query(CriterionScore, RubricCriterion)
            .join(RubricCriterion, RubricCriterion.id == CriterionScore.criterion_id)
            .filter(CriterionScore.evaluation_id == ev.id)
            .order_by(RubricCriterion.position.asc())
            .all()
        )
        eval_out = EvaluationOut(
            id=ev.id,
            rubric_version=ev.rubric_version,
            provider=ev.provider,
            model=ev.model,
            status=ev.status,
            total_ai_marks=ev.total_ai_marks,
            overall_confidence=ev.overall_confidence,
            error=ev.error,
            injection_warning=meta.get("injection_warning") if isinstance(meta, dict) else None,
            notes=meta.get("notes") if isinstance(meta, dict) else None,
            scores=[
                CriterionScoreOut(
                    id=cs.id,
                    criterion_id=cs.criterion_id,
                    criterion_name=rc.name,
                    max_marks=rc.max_marks,
                    ai_marks=cs.ai_marks,
                    final_marks=cs.final_marks,
                    reason=cs.reason,
                    evidence=cs.evidence,
                    confidence=cs.confidence,
                    flagged=cs.flagged,
                    flag_reason=(
                        "; ".join(flag_reasons_map[rc.name])
                        if rc.name in flag_reasons_map and flag_reasons_map[rc.name]
                        else ("Flagged for manual review (check confidence or evidence)" if cs.flagged else None)
                    ),
                    edited_by=cs.edited_by,
                )
                for cs, rc in rows
            ],
        )

    marks = db.query(Mark).filter(Mark.submission_id == sub.id).all()
    sub_files = (
        db.query(SubmissionFile)
        .filter(SubmissionFile.submission_id == sub.id)
        .order_by(SubmissionFile.created_at.asc())
        .all()
    )
    return SubmissionDetailOut(
        id=sub.id,
        assignment_id=sub.assignment_id,
        student_id=sub.student_id,
        group_id=sub.group_id,
        attempt_no=sub.attempt_no,
        status=sub.status,
        submitted_at=sub.submitted_at,
        is_late=sub.is_late,
        hours_late=sub.hours_late,
        file_path=sub.file_path,
        extracted_text=sub.extracted_text,
        extraction_quality=sub.extraction_quality,
        evaluation=eval_out,
        marks=marks,
        files=sub_files,
    )


@router.patch("/criterion-scores/{score_id}")
def patch_criterion_score(
    score_id: uuid.UUID,
    body: CriterionScorePatch,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    score = marks_svc.edit_criterion_score(
        db, score_id, uuid.UUID(user["id"]), body.final_marks, body.reason
    )
    return {"id": str(score.id), "final_marks": str(score.final_marks), "reason": score.reason}


@router.patch("/submissions/{submission_id}/marks", response_model=list[MarkOut])
def patch_submission_marks(
    submission_id: uuid.UUID,
    body: SubmissionMarksPatch,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    overrides = [ov.model_dump() for ov in body.overrides] if body.overrides else None
    return marks_svc.update_submission_marks(
        db, submission_id, uuid.UUID(user["id"]), body.remarks, overrides
    )


@router.post("/submissions/{submission_id}/approve")
def approve_submission(
    submission_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    sub = marks_svc.approve_submission(db, submission_id, uuid.UUID(user["id"]))
    return {"id": str(sub.id), "status": sub.status.value}


@router.post("/submissions/{submission_id}/re-evaluate")
def re_evaluate_submission(
    submission_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "Submission not found."}})
    assignment = _check_faculty_assignment(db, sub.assignment_id, user)
    ev = sched_svc.queue_submission_evaluation(db, sub, assignment)
    if ev is None:
        existing = (
            db.query(Evaluation)
            .filter(
                Evaluation.submission_id == sub.id,
                Evaluation.rubric_version == assignment.rubric_version,
                Evaluation.status.in_([EvalStatus.QUEUED, EvalStatus.RUNNING]),
            )
            .order_by(Evaluation.created_at.desc())
            .first()
        )
        if not existing:
            return {"queued": False, "evaluation_id": None, "status": "SKIPPED"}
        if existing.status == EvalStatus.RUNNING:
            return {"queued": False, "evaluation_id": str(existing.id), "status": "RUNNING"}
        ev_id = existing.id
    else:
        ev_id = ev.id

    db.commit()
    try:
        evaluate_submission.delay(str(ev_id))
    except Exception as exc:
        logger.exception("Failed to dispatch evaluation task eval=%s sub=%s", ev_id, submission_id)
        raise HTTPException(
            503,
            detail={
                "error": {
                    "code": "EVALUATION_DISPATCH_FAILED",
                    "message": "Evaluation was queued, but the background worker broker could not be reached. Please retry.",
                }
            },
        ) from exc
    return {"queued": True, "evaluation_id": str(ev_id), "status": "QUEUED"}


@router.post("/assignments/{assignment_id}/approve-unflagged")
def approve_unflagged(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    count = marks_svc.approve_unflagged(db, assignment_id, uuid.UUID(user["id"]))
    return {"approved_count": count}


@router.get("/assignments/{assignment_id}/release-summary", response_model=ReleaseSummaryOut)
def release_summary(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return marks_svc.get_release_summary(db, assignment_id, uuid.UUID(user["id"]))


@router.post("/assignments/{assignment_id}/release")
def release_marks(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return marks_svc.release_marks(db, assignment_id, uuid.UUID(user["id"]))


@router.post("/internal/assignments/{assignment_id}/start-evaluation")
def start_evaluation(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY", "ADMIN")),
    db: Session = Depends(get_db),
):
    _check_faculty_assignment(db, assignment_id, user)
    eval_ids = sched_svc.start_assignment_evaluation(db, assignment_id)
    db.commit()

    try:
        for eid in eval_ids:
            evaluate_submission.delay(str(eid))
    except Exception as exc:
        logger.exception("Failed to dispatch assignment evaluation assignment=%s", assignment_id)
        raise HTTPException(
            503,
            detail={
                "error": {
                    "code": "EVALUATION_DISPATCH_FAILED",
                    "message": "Evaluations were queued, but the background worker broker could not be reached. Please retry.",
                }
            },
        ) from exc

    return {
        "queued": len(eval_ids),
        "evaluation_ids": [str(eid) for eid in eval_ids],
        "status": "QUEUED" if eval_ids else "IDLE",
    }


def _assert_can_read_submission_file(
    db: Session, sub: Submission, user: dict
) -> None:
    uid = uuid.UUID(user["id"])
    role = user["role"]
    if role == "STUDENT":
        owns = sub.student_id == uid
        if not owns and sub.group_id is not None:
            owns = (
                db.query(GroupMember)
                .filter(GroupMember.group_id == sub.group_id, GroupMember.student_id == uid)
                .first()
                is not None
            )
        if not owns:
            raise HTTPException(403, detail={"error": {"code": "FORBIDDEN", "message": "Access denied."}})
    elif role == "FACULTY":
        _check_faculty_assignment(db, sub.assignment_id, user)


@router.get("/assignments/{assignment_id}/export")
def export_assignment_marks_xlsx(
    assignment_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY", "ADMIN")),
    db: Session = Depends(get_db),
):
    assignment = _check_faculty_assignment(db, assignment_id, user)
    subject = db.query(Subject).filter(Subject.id == assignment.subject_id).first()
    course_code = subject.code if subject else ""
    course_name = subject.name if subject else ""

    enrolled_students = (
        db.query(User)
        .join(Enrollment, Enrollment.student_id == User.id)
        .filter(
            Enrollment.subject_id == assignment.subject_id,
            User.role == UserRole.STUDENT,
            User.is_active.is_(True),
        )
        .order_by(User.register_no.asc().nullslast(), User.name.asc())
        .all()
    )

    subs = (
        db.query(Submission)
        .filter(Submission.assignment_id == assignment_id, Submission.is_latest.is_(True))
        .all()
    )
    sub_ids = [s.id for s in subs]

    eval_by_sub: dict[uuid.UUID, Evaluation] = {}
    mark_by_student: dict[uuid.UUID, Mark] = {}
    sub_by_student: dict[uuid.UUID, Submission] = {}

    if sub_ids:
        for ev in (
            db.query(Evaluation)
            .filter(Evaluation.submission_id.in_(sub_ids))
            .order_by(Evaluation.created_at.desc())
            .all()
        ):
            if ev.submission_id not in eval_by_sub:
                eval_by_sub[ev.submission_id] = ev

        for m in db.query(Mark).filter(Mark.submission_id.in_(sub_ids)).all():
            if m.student_id not in mark_by_student:
                mark_by_student[m.student_id] = m

        for s in subs:
            if s.student_id is not None:
                sub_by_student[s.student_id] = s

        group_ids = [s.group_id for s in subs if s.group_id is not None]
        if group_ids:
            group_sub_map = {s.group_id: s for s in subs if s.group_id is not None}
            for gm in db.query(GroupMember).filter(GroupMember.group_id.in_(group_ids)).all():
                if gm.student_id not in sub_by_student and gm.group_id in group_sub_map:
                    sub_by_student[gm.student_id] = group_sub_map[gm.group_id]

    enrolled_ids = {st.id for st in enrolled_students}
    extra_student_ids = [sid for sid in sub_by_student if sid not in enrolled_ids]
    if extra_student_ids:
        extras = (
            db.query(User)
            .filter(User.id.in_(extra_student_ids))
            .order_by(User.register_no.asc().nullslast(), User.name.asc())
            .all()
        )
        all_students = list(enrolled_students) + list(extras)
    else:
        all_students = list(enrolled_students)

    total_students = len(all_students)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Marks"

    ws.append(["Course Code", course_code])
    ws.append(["Course Name", course_name])
    ws.append(["Assignment", assignment.title])
    ws.append(["Maximum Marks", float(assignment.max_marks)])
    ws.append(["Total Students", total_students])
    ws.append([])
    ws.append(
        [
            "S.No",
            "Name",
            "Register Number",
            "Department",
            "Status",
            "Submitted At (UTC)",
            "Late",
            "AI Marks",
            "Final Marks",
            "Max Marks",
        ]
    )

    for idx, st in enumerate(all_students, start=1):
        sub = sub_by_student.get(st.id)
        mark = mark_by_student.get(st.id)
        if not mark and sub is not None:
            # Fallback if mark was keyed to submission
            mark = next((m for m in mark_by_student.values() if m.submission_id == sub.id), None)
        ev = eval_by_sub.get(sub.id) if sub else None

        dept = st.department or (subject.department if subject else None) or "-"
        status_label = sub.status.value if sub else "NOT_SUBMITTED"
        submitted_at = sub.submitted_at.strftime("%Y-%m-%d %H:%M") if sub else "-"
        late_label = "Yes" if (sub and sub.is_late) else ("No" if sub else "-")
        ai_marks = float(ev.total_ai_marks) if (ev and ev.total_ai_marks is not None) else ""
        final_marks = float(mark.final_total) if mark else ""

        ws.append(
            [
                idx,
                st.name,
                st.register_no or st.roll_no or "-",
                dept,
                status_label,
                submitted_at,
                late_label,
                ai_marks,
                final_marks,
                float(assignment.max_marks),
            ]
        )

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    wb.close()

    slug = re.sub(r"[^a-z0-9]+", "-", (assignment.title or "assignment").lower()).strip("-") or "assignment"
    filename = f"{slug}-marks.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/submissions/{submission_id}/file")
def download_submission_file(
    submission_id: uuid.UUID,
    user: dict = Depends(current_user),
    db: Session = Depends(get_db),
    storage: Storage = Depends(get_storage),
):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub or not sub.file_path:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "File not found."}})

    _assert_can_read_submission_file(db, sub, user)

    file_path = storage.open_path(sub.file_path)
    if not Path(file_path).is_file():
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "File not found on disk."}})
    return FileResponse(path=file_path)


@router.get("/submissions/{submission_id}/files/{file_id}")
def download_submission_file_by_id(
    submission_id: uuid.UUID,
    file_id: uuid.UUID,
    user: dict = Depends(current_user),
    db: Session = Depends(get_db),
    storage: Storage = Depends(get_storage),
):
    sub = db.query(Submission).filter(Submission.id == submission_id).first()
    if not sub:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "Submission not found."}})

    _assert_can_read_submission_file(db, sub, user)

    sf = (
        db.query(SubmissionFile)
        .filter(SubmissionFile.id == file_id, SubmissionFile.submission_id == submission_id)
        .first()
    )
    if not sf:
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "File not found."}})

    file_path = storage.open_path(sf.file_path)
    if not Path(file_path).is_file():
        raise HTTPException(404, detail={"error": {"code": "NOT_FOUND", "message": "File not found on disk."}})
    return FileResponse(path=file_path, filename=sf.original_filename)
