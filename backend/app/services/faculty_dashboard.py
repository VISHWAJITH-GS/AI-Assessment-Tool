import uuid

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.models import (
    Assignment,
    AssignmentStatus,
    CriterionScore,
    Evaluation,
    FacultySubject,
    Group,
    Subject,
    Submission,
    SubmissionStatus,
    User,
)
from app.schemas.admin import SubjectOut
from app.schemas.faculty import (
    FacultyDashboardAssignmentItem,
    FacultyDashboardOut,
    FacultyDashboardStats,
    FacultyRecentActivityItem,
)

PENDING_SUBMISSION_STATUSES = {
    SubmissionStatus.SUBMITTED,
    SubmissionStatus.EVALUATING,
    SubmissionStatus.AI_EVALUATED,
    SubmissionStatus.NEEDS_MANUAL,
    SubmissionStatus.EVAL_FAILED,
}

REVIEWED_SUBMISSION_STATUSES = {
    SubmissionStatus.FACULTY_REVIEWED,
    SubmissionStatus.RELEASED,
}

PENDING_REVIEW_STATUSES = {
    SubmissionStatus.SUBMITTED,
    SubmissionStatus.EVALUATING,
    SubmissionStatus.AI_EVALUATED,
}

ATTENTION_SUBMISSION_STATUSES = {
    SubmissionStatus.NEEDS_MANUAL,
    SubmissionStatus.EVAL_FAILED,
}

RECENT_ACTIVITY_LIMIT = 6


def get_faculty_dashboard(db: Session, faculty_id: uuid.UUID) -> FacultyDashboardOut:
    subjects = (
        db.query(Subject)
        .join(FacultySubject, FacultySubject.subject_id == Subject.id)
        .filter(FacultySubject.faculty_id == faculty_id)
        .order_by(Subject.code.asc())
        .all()
    )
    if not subjects:
        return FacultyDashboardOut(
            subjects=[],
            assignments=[],
            stats=FacultyDashboardStats(),
            recent_activity=[],
        )

    subject_by_id = {s.id: s for s in subjects}
    subject_ids = list(subject_by_id.keys())

    assignments = (
        db.query(Assignment)
        .filter(Assignment.subject_id.in_(subject_ids))
        .order_by(Assignment.created_at.desc(), Assignment.id.desc())
        .all()
    )
    if not assignments:
        return FacultyDashboardOut(
            subjects=[SubjectOut.model_validate(s) for s in subjects],
            assignments=[],
            stats=FacultyDashboardStats(),
            recent_activity=[],
        )

    assignment_by_id = {a.id: a for a in assignments}
    assignment_ids = list(assignment_by_id.keys())

    # Batch-fetch latest submission status rows across all taught assignments.
    sub_count_rows = (
        db.query(Submission.assignment_id, Submission.status, func.count(Submission.id))
        .filter(
            Submission.assignment_id.in_(assignment_ids),
            Submission.is_latest.is_(True),
        )
        .group_by(Submission.assignment_id, Submission.status)
        .all()
    )

    sub_count_by_asg: dict[uuid.UUID, int] = {}
    pending_count_by_asg: dict[uuid.UUID, int] = {}
    total_submissions = 0
    pending_evaluations = 0
    reviewed_submissions = 0
    pending_review_submissions = 0
    attention_submissions = 0

    for asg_id, status, cnt in sub_count_rows:
        count = int(cnt)
        total_submissions += count
        sub_count_by_asg[asg_id] = sub_count_by_asg.get(asg_id, 0) + count
        if status in PENDING_SUBMISSION_STATUSES:
            pending_evaluations += count
            pending_count_by_asg[asg_id] = pending_count_by_asg.get(asg_id, 0) + count
        if status in REVIEWED_SUBMISSION_STATUSES:
            reviewed_submissions += count
        if status in PENDING_REVIEW_STATUSES:
            pending_review_submissions += count
        if status in ATTENTION_SUBMISSION_STATUSES:
            attention_submissions += count

    # Batch-fetch latest submissions + latest evaluations to compute flagged criterion counts.
    latest_subs = (
        db.query(Submission)
        .filter(
            Submission.assignment_id.in_(assignment_ids),
            Submission.is_latest.is_(True),
        )
        .order_by(Submission.submitted_at.desc(), Submission.id.desc())
        .all()
    )
    sub_to_asg = {s.id: s.assignment_id for s in latest_subs}
    sub_ids = list(sub_to_asg.keys())

    flagged_by_sub: dict[uuid.UUID, int] = {}
    flagged_by_asg: dict[uuid.UUID, int] = {}
    flagged_criteria = 0

    if sub_ids:
        eval_rows = (
            db.query(Evaluation.id, Evaluation.submission_id)
            .filter(Evaluation.submission_id.in_(sub_ids))
            .order_by(Evaluation.created_at.desc())
            .all()
        )
        latest_eval_by_sub: dict[uuid.UUID, uuid.UUID] = {}
        for ev_id, s_id in eval_rows:
            if s_id not in latest_eval_by_sub:
                latest_eval_by_sub[s_id] = ev_id

        latest_eval_ids = list(latest_eval_by_sub.values())
        if latest_eval_ids:
            eval_to_sub = {ev_id: s_id for s_id, ev_id in latest_eval_by_sub.items()}
            flag_rows = (
                db.query(CriterionScore.evaluation_id, func.count(CriterionScore.id))
                .filter(
                    CriterionScore.evaluation_id.in_(latest_eval_ids),
                    CriterionScore.flagged.is_(True),
                )
                .group_by(CriterionScore.evaluation_id)
                .all()
            )
            for ev_id, cnt in flag_rows:
                count = int(cnt)
                s_id = eval_to_sub.get(ev_id)
                if s_id is None:
                    continue
                flagged_by_sub[s_id] = count
                asg_id = sub_to_asg[s_id]
                flagged_by_asg[asg_id] = flagged_by_asg.get(asg_id, 0) + count
                flagged_criteria += count

    recent_subs = latest_subs[:RECENT_ACTIVITY_LIMIT]
    student_ids = {s.student_id for s in recent_subs if s.student_id is not None}
    group_ids = {s.group_id for s in recent_subs if s.group_id is not None}

    students_by_id = (
        {
            u.id: u
            for u in db.query(User).filter(User.id.in_(student_ids)).all()
        }
        if student_ids
        else {}
    )
    groups_by_id = (
        {
            g.id: g
            for g in db.query(Group).filter(Group.id.in_(group_ids)).all()
        }
        if group_ids
        else {}
    )

    recent_activity: list[FacultyRecentActivityItem] = []
    for sub in recent_subs:
        asg = assignment_by_id[sub.assignment_id]
        student_name: str | None = None
        register_no: str | None = None
        if sub.student_id is not None and sub.student_id in students_by_id:
            st = students_by_id[sub.student_id]
            student_name = st.name
            register_no = st.register_no
        elif sub.group_id is not None and sub.group_id in groups_by_id:
            student_name = groups_by_id[sub.group_id].name

        recent_activity.append(
            FacultyRecentActivityItem(
                submission_id=sub.id,
                assignment_id=asg.id,
                assignment_title=asg.title,
                student_name=student_name,
                register_no=register_no,
                status=sub.status,
                submitted_at=sub.submitted_at,
                is_late=sub.is_late,
                flagged_count=flagged_by_sub.get(sub.id, 0),
            )
        )

    assignment_items: list[FacultyDashboardAssignmentItem] = []
    active_assignments = 0
    ready_to_release = 0
    released_assignments = 0

    for a in assignments:
        if a.status in {
            AssignmentStatus.PUBLISHED,
            AssignmentStatus.CLOSED,
            AssignmentStatus.EVALUATING,
        }:
            active_assignments += 1
        elif a.status == AssignmentStatus.EVALUATED:
            ready_to_release += 1
        elif a.status == AssignmentStatus.MARKS_RELEASED:
            released_assignments += 1

        subj = subject_by_id.get(a.subject_id)
        assignment_items.append(
            FacultyDashboardAssignmentItem(
                id=a.id,
                subject_id=a.subject_id,
                created_by=a.created_by,
                type=a.type,
                title=a.title,
                instructions=a.instructions,
                core_idea=a.core_idea,
                max_marks=a.max_marks,
                deadline=a.deadline,
                status=a.status,
                is_group=a.is_group,
                max_group_size=a.max_group_size,
                late_penalty_per_day=a.late_penalty_per_day,
                late_penalty_cap=a.late_penalty_cap,
                hard_cutoff_days=a.hard_cutoff_days,
                show_ai_label=a.show_ai_label,
                rubric_version=a.rubric_version,
                config_json=a.config_json,
                created_at=a.created_at,
                updated_at=a.updated_at,
                subject_code=subj.code if subj else "",
                subject_name=subj.name if subj else "",
                submission_count=sub_count_by_asg.get(a.id, 0),
                pending_count=pending_count_by_asg.get(a.id, 0),
                flagged_count=flagged_by_asg.get(a.id, 0),
            )
        )

    return FacultyDashboardOut(
        subjects=[SubjectOut.model_validate(s) for s in subjects],
        assignments=assignment_items,
        stats=FacultyDashboardStats(
            total_assignments=len(assignments),
            active_assignments=active_assignments,
            ready_to_release=ready_to_release,
            released_assignments=released_assignments,
            total_submissions=total_submissions,
            pending_evaluations=pending_evaluations,
            flagged_criteria=flagged_criteria,
            reviewed_submissions=reviewed_submissions,
            pending_review_submissions=pending_review_submissions,
            attention_submissions=attention_submissions,
        ),
        recent_activity=recent_activity,
    )

