import io
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import openpyxl
from fastapi.testclient import TestClient

from app.db.models import (
    Assignment,
    AssignmentStatus,
    AssignmentType,
    Submission,
    SubmissionFile,
    SubmissionStatus,
)
from app.deps import get_db, get_storage
from app.main import app
from app.security import current_user


def test_create_assignment_stores_required_files_and_rejects_duplicates():
    fid = uuid.uuid4()
    subj_id = uuid.uuid4()
    added: list[object] = []

    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        return q

    def fake_add(obj):
        if isinstance(obj, Assignment):
            obj.id = uuid.uuid4()
            obj.status = AssignmentStatus.DRAFT
            obj.rubric_version = 1
            obj.created_at = datetime.now(timezone.utc)
            obj.updated_at = datetime.now(timezone.utc)
        added.append(obj)

    db.query.side_effect = query_side_effect
    db.add.side_effect = fake_add

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/assignments",
            json={
                "subject_id": str(subj_id),
                "type": "REPORT",
                "title": "Project Milestone",
                "max_marks": 40,
                "required_files": [
                    {"label": "Presentation File", "required": True},
                    {"label": "Report File", "required": True},
                ],
            },
        )
        assert res.status_code == 201
        body = res.json()
        assert body["required_files"] == [
            {"label": "Presentation File", "required": True},
            {"label": "Report File", "required": True},
        ]

        res_dup = client.post(
            "/api/v1/assignments",
            json={
                "subject_id": str(subj_id),
                "type": "REPORT",
                "title": "Duplicate Slots",
                "max_marks": 40,
                "required_files": [
                    {"label": "Report File", "required": True},
                    {"label": "report file", "required": False},
                ],
            },
        )
        assert res_dup.status_code == 400
        assert res_dup.json()["error"]["code"] == "INVALID_FILE_SLOTS"
    finally:
        app.dependency_overrides.clear()


def test_student_multifile_upload_enforces_required_labels():
    aid = uuid.uuid4()
    sid = uuid.uuid4()
    subj_id = uuid.uuid4()

    assignment = SimpleNamespace(
        id=aid,
        subject_id=subj_id,
        status=AssignmentStatus.PUBLISHED,
        deadline=datetime.now(timezone.utc) + timedelta(days=2),
        is_group=False,
        hard_cutoff_days=3,
        late_penalty_per_day=Decimal("5"),
        late_penalty_cap=Decimal("30"),
        required_files=[
            {"label": "Presentation File", "required": True},
            {"label": "Report File", "required": True},
        ],
    )
    added: list[object] = []
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        q.with_for_update.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "Enrollment":
            q.first.return_value = SimpleNamespace(student_id=sid, subject_id=subj_id)
        elif name == "Submission":
            q.first.return_value = None
        return q

    def fake_add(obj):
        if isinstance(obj, SubmissionFile) and getattr(obj, "id", None) is None:
            obj.id = uuid.uuid4()
        added.append(obj)

    storage = MagicMock()
    db.query.side_effect = query_side_effect
    db.add.side_effect = fake_add

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_storage] = lambda: storage
    app.dependency_overrides[current_user] = lambda: {"id": str(sid), "role": "STUDENT"}
    try:
        client = TestClient(app)

        # Missing Report File -> 400
        res_missing = client.post(
            f"/api/v1/assignments/{aid}/submissions",
            files=[("files", ("slides.pdf", b"%PDF-1.4 mock", "application/pdf"))],
            data={"labels": ["Presentation File"]},
        )
        assert res_missing.status_code == 400
        assert res_missing.json()["error"]["code"] == "MISSING_REQUIRED_FILES"

        # Both labeled files -> 201
        res_ok = client.post(
            f"/api/v1/assignments/{aid}/submissions",
            files=[
                ("files", ("slides.pdf", b"%PDF-1.4 slides", "application/pdf")),
                ("files", ("report.pdf", b"%PDF-1.4 report", "application/pdf")),
            ],
            data={"labels": ["Presentation File", "Report File"]},
        )
        assert res_ok.status_code == 201
        body = res_ok.json()
        assert body["attempt_no"] == 1
        assert body["is_latest"] is True
        assert len(body["files"]) == 2
        assert [f["label"] for f in body["files"]] == ["Presentation File", "Report File"]
        assert storage.save.call_count == 2
    finally:
        app.dependency_overrides.clear()


def test_export_assignment_marks_xlsx_contains_course_and_student_metadata():
    aid = uuid.uuid4()
    fid = uuid.uuid4()
    subj_id = uuid.uuid4()
    s1_id = uuid.uuid4()
    s2_id = uuid.uuid4()
    sub1_id = uuid.uuid4()
    ev1_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    assignment = SimpleNamespace(
        id=aid,
        subject_id=subj_id,
        title="Midterm Report",
        max_marks=Decimal("40.00"),
    )
    subject = SimpleNamespace(
        id=subj_id,
        code="22CS410",
        name="Design and Analysis of Algorithms",
        department="CSE",
    )
    st1 = SimpleNamespace(
        id=s1_id,
        name="Alice",
        register_no="22CS001",
        roll_no=None,
        department="CSE",
    )
    st2 = SimpleNamespace(
        id=s2_id,
        name="Bob",
        register_no="22CS002",
        roll_no=None,
        department="IT",
    )
    sub1 = SimpleNamespace(
        id=sub1_id,
        assignment_id=aid,
        student_id=s1_id,
        group_id=None,
        status=SubmissionStatus.FACULTY_REVIEWED,
        submitted_at=now,
        is_late=False,
    )
    ev1 = SimpleNamespace(id=ev1_id, submission_id=sub1_id, total_ai_marks=Decimal("35.00"))
    mark1 = SimpleNamespace(submission_id=sub1_id, student_id=s1_id, final_total=Decimal("36.50"))

    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.join.return_value = q
        q.filter.return_value = q
        q.order_by.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=subj_id)
        elif name == "Subject":
            q.first.return_value = subject
        elif name == "User":
            q.all.return_value = [st1, st2]
        elif name == "Submission":
            q.all.return_value = [sub1]
        elif name == "Evaluation":
            q.all.return_value = [ev1]
        elif name == "Mark":
            q.all.return_value = [mark1]
        else:
            q.all.return_value = []
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.get(f"/api/v1/assignments/{aid}/export")
        assert res.status_code == 200
        assert (
            res.headers["content-type"]
            == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

        wb = openpyxl.load_workbook(io.BytesIO(res.content), data_only=True)
        ws = wb.active
        rows = list(ws.iter_rows(values_only=True))
        assert rows[0][:2] == ("Course Code", "22CS410")
        assert rows[1][:2] == ("Course Name", "Design and Analysis of Algorithms")
        assert rows[2][:2] == ("Assignment", "Midterm Report")
        assert rows[3][:2] == ("Maximum Marks", 40)
        assert rows[4][:2] == ("Total Students", 2)
        assert rows[6] == (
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
        )
        assert rows[7][0:4] == (1, "Alice", "22CS001", "CSE")
        assert rows[7][7:10] == (35, 36.5, 40)
        assert rows[8][0:5] == (2, "Bob", "22CS002", "IT", "NOT_SUBMITTED")
    finally:
        app.dependency_overrides.clear()
