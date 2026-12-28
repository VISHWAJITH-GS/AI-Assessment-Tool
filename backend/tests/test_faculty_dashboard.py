import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.db.models import (
    Assignment,
    AssignmentStatus,
    AssignmentType,
    CriterionScore,
    Evaluation,
    Mark,
    Submission,
    SubmissionStatus,
    User,
)
from app.deps import get_db
from app.main import app
from app.security import current_user


def test_faculty_dashboard_rejects_non_faculty():
    app.dependency_overrides[current_user] = lambda: {"id": str(uuid.uuid4()), "role": "STUDENT"}
    try:
        client = TestClient(app)
        res = client.get("/api/v1/faculty/dashboard")
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_faculty_dashboard_aggregates_counts_and_recent_activity():
    fid = uuid.uuid4()
    subj_id = uuid.uuid4()
    a1_id = uuid.uuid4()
    a2_id = uuid.uuid4()
    st1_id = uuid.uuid4()
    st2_id = uuid.uuid4()
    sub1_id = uuid.uuid4()
    sub2_id = uuid.uuid4()
    ev1_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    subj = SimpleNamespace(id=subj_id, code="22CS410", name="Algorithms", department="CSE")
    a1 = SimpleNamespace(
        id=a1_id,
        subject_id=subj_id,
        created_by=fid,
        type=AssignmentType.WRITTEN,
        title="Sorting Case Study",
        instructions=None,
        core_idea="Compare merge and quick sort.",
        max_marks=Decimal("40.00"),
        deadline=now + timedelta(days=5),
        status=AssignmentStatus.EVALUATING,
        is_group=False,
        max_group_size=None,
        late_penalty_per_day=Decimal("2.00"),
        late_penalty_cap=Decimal("100.00"),
        hard_cutoff_days=3,
        show_ai_label=False,
        rubric_version=1,
        config_json={},
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(days=1),
    )
    a2 = SimpleNamespace(
        id=a2_id,
        subject_id=subj_id,
        created_by=fid,
        type=AssignmentType.REPORT,
        title="Draft Empty Assignment",
        instructions=None,
        core_idea=None,
        max_marks=Decimal("40.00"),
        deadline=None,
        status=AssignmentStatus.DRAFT,
        is_group=False,
        max_group_size=None,
        late_penalty_per_day=Decimal("0.00"),
        late_penalty_cap=Decimal("100.00"),
        hard_cutoff_days=None,
        show_ai_label=False,
        rubric_version=1,
        config_json={},
        created_at=now - timedelta(days=3),
        updated_at=now - timedelta(days=3),
    )
    sub1 = SimpleNamespace(
        id=sub1_id,
        assignment_id=a1_id,
        student_id=st1_id,
        group_id=None,
        status=SubmissionStatus.NEEDS_MANUAL,
        submitted_at=now - timedelta(minutes=10),
        is_late=True,
    )
    sub2 = SimpleNamespace(
        id=sub2_id,
        assignment_id=a1_id,
        student_id=st2_id,
        group_id=None,
        status=SubmissionStatus.FACULTY_REVIEWED,
        submitted_at=now - timedelta(minutes=30),
        is_late=False,
    )
    st1 = SimpleNamespace(id=st1_id, name="Alice", register_no="22CS001")
    st2 = SimpleNamespace(id=st2_id, name="Bob", register_no="22CS002")

    db = MagicMock()

    def query_side_effect(*models):
        q = MagicMock()
        q.join.return_value = q
        q.filter.return_value = q
        q.order_by.return_value = q
        q.group_by.return_value = q

        first_model = models[0]
        name = getattr(first_model, "__name__", str(first_model))
        cls_name = getattr(getattr(first_model, "class_", None), "__name__", "")

        if name == "Subject":
            q.all.return_value = [subj]
        elif name == "Assignment":
            q.all.return_value = [a1, a2]
        elif len(models) == 3 and cls_name == "Submission":
            q.all.return_value = [
                (a1_id, SubmissionStatus.NEEDS_MANUAL, 1),
                (a1_id, SubmissionStatus.FACULTY_REVIEWED, 1),
            ]
        elif name == "Submission":
            q.all.return_value = [sub1, sub2]
        elif len(models) == 2 and cls_name == "Evaluation":
            q.all.return_value = [(ev1_id, sub1_id)]
        elif len(models) == 2 and cls_name == "CriterionScore":
            q.all.return_value = [(ev1_id, 2)]
        elif name == "User":
            q.all.return_value = [st1, st2]
        else:
            q.all.return_value = []
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.get("/api/v1/faculty/dashboard")
        assert res.status_code == 200
        body = res.json()

        assert len(body["subjects"]) == 1
        assert len(body["assignments"]) == 2
        assert body["assignments"][0]["submission_count"] == 2
        assert body["assignments"][0]["pending_count"] == 1
        assert body["assignments"][0]["flagged_count"] == 2
        assert body["assignments"][1]["submission_count"] == 0

        stats = body["stats"]
        assert stats["total_assignments"] == 2
        assert stats["active_assignments"] == 1
        assert stats["total_submissions"] == 2
        assert stats["pending_evaluations"] == 1
        assert stats["flagged_criteria"] == 2
        assert stats["reviewed_submissions"] == 1
        assert stats["attention_submissions"] == 1

        activity = body["recent_activity"]
        assert len(activity) == 2
        assert activity[0]["submission_id"] == str(sub1_id)
        assert activity[0]["student_name"] == "Alice"
        assert activity[0]["flagged_count"] == 2
        assert activity[1]["submission_id"] == str(sub2_id)
        assert activity[1]["student_name"] == "Bob"
    finally:
        app.dependency_overrides.clear()

