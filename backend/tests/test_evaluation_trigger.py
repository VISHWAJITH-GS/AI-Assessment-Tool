import uuid
from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.db.models import AssignmentStatus, EvalStatus, SubmissionStatus
from app.deps import get_db
from app.main import app
from app.security import current_user


def test_start_evaluation_forbidden_for_other_faculty():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    assignment = SimpleNamespace(
        id=aid,
        subject_id=uuid.uuid4(),
        status=AssignmentStatus.PUBLISHED,
        rubric_version=1,
    )
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        else:
            q.first.return_value = None
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.post(f"/api/v1/internal/assignments/{aid}/start-evaluation")
        assert res.status_code == 403
    finally:
        app.dependency_overrides.clear()


def test_start_evaluation_commits_before_dispatch_and_returns_queued():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    sid = uuid.uuid4()
    sub_id = uuid.uuid4()
    ev_id = uuid.uuid4()
    subj_id = uuid.uuid4()

    assignment = SimpleNamespace(
        id=aid,
        subject_id=subj_id,
        status=AssignmentStatus.PUBLISHED,
        rubric_version=1,
    )
    submission = SimpleNamespace(
        id=sub_id,
        assignment_id=aid,
        student_id=sid,
        group_id=None,
        attempt_no=1,
        is_latest=True,
        status=SubmissionStatus.SUBMITTED,
        submitted_at=datetime.now(timezone.utc),
        is_late=False,
        hours_late=Decimal("0"),
    )

    events: list[str] = []
    db = MagicMock()
    db.commit.side_effect = lambda: events.append("commit")

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        q.order_by.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        elif name == "Submission":
            q.all.return_value = [submission]
        elif name == "Evaluation":
            q.first.return_value = None
        else:
            q.first.return_value = None
            q.all.return_value = []
        return q

    db.query.side_effect = query_side_effect

    def fake_add(obj):
        if getattr(obj, "submission_id", None) == sub_id and getattr(obj, "id", None) is None:
            obj.id = ev_id

    db.add.side_effect = fake_add

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        with patch(
            "app.api.review.evaluate_submission.delay",
            side_effect=lambda eid: events.append(f"delay:{eid}"),
        ) as mock_delay:
            client = TestClient(app)
            res = client.post(f"/api/v1/internal/assignments/{aid}/start-evaluation")
        assert res.status_code == 200
        body = res.json()
        assert body["queued"] == 1
        assert body["status"] == "QUEUED"
        assert body["evaluation_ids"] == [str(ev_id)]
        assert events == ["commit", f"delay:{ev_id}"]
        mock_delay.assert_called_once_with(str(ev_id))
    finally:
        app.dependency_overrides.clear()


def test_start_evaluation_broker_failure_returns_503_after_commit():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    ev_id = uuid.uuid4()
    subj_id = uuid.uuid4()

    assignment = SimpleNamespace(
        id=aid,
        subject_id=subj_id,
        status=AssignmentStatus.EVALUATING,
        rubric_version=1,
    )
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        else:
            q.first.return_value = None
            q.all.return_value = []
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        with (
            patch("app.api.review.sched_svc.start_assignment_evaluation", return_value=[ev_id]),
            patch("app.api.review.evaluate_submission.delay", side_effect=RuntimeError("Redis down")),
        ):
            client = TestClient(app)
            res = client.post(f"/api/v1/internal/assignments/{aid}/start-evaluation")
        assert res.status_code == 503
        assert res.json()["error"]["code"] == "EVALUATION_DISPATCH_FAILED"
        db.commit.assert_called_once()
    finally:
        app.dependency_overrides.clear()


def test_re_evaluate_submission_queues_and_dispatches_after_commit():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    sub_id = uuid.uuid4()
    ev_id = uuid.uuid4()
    subj_id = uuid.uuid4()

    assignment = SimpleNamespace(id=aid, subject_id=subj_id, rubric_version=1)
    submission = SimpleNamespace(
        id=sub_id,
        assignment_id=aid,
        status=SubmissionStatus.SUBMITTED,
    )
    events: list[str] = []
    db = MagicMock()
    db.commit.side_effect = lambda: events.append("commit")

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Submission":
            q.first.return_value = submission
        elif name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        else:
            q.first.return_value = None
        return q

    def fake_add(obj):
        if getattr(obj, "submission_id", None) == sub_id and getattr(obj, "id", None) is None:
            obj.id = ev_id

    db.query.side_effect = query_side_effect
    db.add.side_effect = fake_add

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        with patch(
            "app.api.review.evaluate_submission.delay",
            side_effect=lambda eid: events.append(f"delay:{eid}"),
        ):
            client = TestClient(app)
            res = client.post(f"/api/v1/submissions/{sub_id}/re-evaluate")
        assert res.status_code == 200
        assert res.json() == {"queued": True, "evaluation_id": str(ev_id), "status": "QUEUED"}
        assert events == ["commit", f"delay:{ev_id}"]
    finally:
        app.dependency_overrides.clear()


def test_list_submissions_includes_student_info_and_totals():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    sid = uuid.uuid4()
    sub_id = uuid.uuid4()
    ev_id = uuid.uuid4()
    subj_id = uuid.uuid4()

    assignment = SimpleNamespace(id=aid, subject_id=subj_id)
    submission = SimpleNamespace(
        id=sub_id,
        assignment_id=aid,
        student_id=sid,
        group_id=None,
        attempt_no=1,
        status=SubmissionStatus.AI_EVALUATED,
        submitted_at=datetime.now(timezone.utc),
        is_late=False,
        hours_late=Decimal("0"),
    )
    ev = SimpleNamespace(id=ev_id, submission_id=sub_id, total_ai_marks=Decimal("18.50"))
    mark = SimpleNamespace(submission_id=sub_id, final_total=Decimal("18.50"))
    student = SimpleNamespace(id=sid, name="Student Test", register_no="22CS010")

    db = MagicMock()

    def query_side_effect(*models):
        q = MagicMock()
        q.filter.return_value = q
        q.order_by.return_value = q
        q.group_by.return_value = q
        first_model = models[0]
        name = getattr(first_model, "__name__", str(first_model))
        cls_name = getattr(getattr(first_model, "class_", None), "__name__", "")
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        elif name == "Submission":
            q.all.return_value = [submission]
        elif name == "Evaluation":
            q.all.return_value = [ev]
        elif len(models) == 2 and cls_name == "CriterionScore":
            q.all.return_value = [(ev_id, 1)]
        elif name == "Mark":
            q.all.return_value = [mark]
        elif name == "User":
            q.all.return_value = [student]
        else:
            q.first.return_value = None
            q.all.return_value = []
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.get(f"/api/v1/assignments/{aid}/submissions")
        assert res.status_code == 200
        items = res.json()
        assert len(items) == 1
        assert items[0]["student_name"] == "Student Test"
        assert items[0]["register_no"] == "22CS010"
        assert items[0]["ai_total"] == "18.50"
        assert items[0]["final_total"] == "18.50"
        assert items[0]["flagged_count"] == 1
    finally:
        app.dependency_overrides.clear()
