import io
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import openpyxl
from fastapi.testclient import TestClient

from app.db.models import AuditLog, Enrollment, FacultySubject, Subject, UserRole
from app.deps import get_db
from app.main import app
from app.security import current_user


def _make_xlsx(rows: list[list[object]]) -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_create_course_creates_subject_mapping_and_audit():
    fid = uuid.uuid4()
    added: list[object] = []

    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        q.first.return_value = None
        return q

    def fake_add(obj):
        if isinstance(obj, Subject):
            obj.id = uuid.uuid4()
            obj.created_at = datetime.now(timezone.utc)
        added.append(obj)

    db.query.side_effect = query_side_effect
    db.add.side_effect = fake_add

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/faculty/courses",
            json={"code": " 22CS501 ", "name": " Compiler Design ", "department": "CSE"},
        )
        assert res.status_code == 201
        body = res.json()
        assert body["code"] == "22CS501"
        assert body["name"] == "Compiler Design"
        assert body["department"] == "CSE"
        assert body["student_count"] == 0
        assert body["assignment_count"] == 0

        assert any(isinstance(x, Subject) for x in added)
        assert any(isinstance(x, FacultySubject) and x.faculty_id == fid for x in added)
        assert any(isinstance(x, AuditLog) and x.action == "COURSE_CREATE" for x in added)
    finally:
        app.dependency_overrides.clear()


def test_create_course_rejects_duplicate_code():
    fid = uuid.uuid4()
    existing_subj = SimpleNamespace(id=uuid.uuid4(), code="22CS501", name="Existing")
    db = MagicMock()
    q = MagicMock()
    q.filter.return_value = q
    q.first.return_value = existing_subj
    db.query.return_value = q

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.post(
            "/api/v1/faculty/courses",
            json={"code": "22CS501", "name": "Duplicate Course"},
        )
        assert res.status_code == 409
        assert res.json()["error"]["code"] == "DUPLICATE_CODE"
    finally:
        app.dependency_overrides.clear()


def test_foreign_faculty_cannot_view_or_import_course():
    fid = uuid.uuid4()
    cid = uuid.uuid4()
    subject = SimpleNamespace(
        id=cid,
        code="22CS410",
        name="DAA",
        department="CSE",
        created_at=datetime.now(timezone.utc),
    )
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Subject":
            q.first.return_value = subject
        else:
            q.first.return_value = None
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res_get = client.get(f"/api/v1/faculty/courses/{cid}")
        assert res_get.status_code == 403

        xlsx = _make_xlsx([["email"], ["s1@student.tce.edu"]])
        res_imp = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={
                "file": (
                    "roster.xlsx",
                    xlsx,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
        assert res_imp.status_code == 403
        db.add.assert_not_called()
    finally:
        app.dependency_overrides.clear()


def test_import_roster_valid_invalid_and_idempotent():
    fid = uuid.uuid4()
    cid = uuid.uuid4()
    s1_id = uuid.uuid4()
    s2_id = uuid.uuid4()
    inactive_id = uuid.uuid4()
    fac_user_id = uuid.uuid4()

    subject = SimpleNamespace(id=cid, code="22CS410", name="DAA", department="CSE")
    s1 = SimpleNamespace(id=s1_id, email="s1@student.tce.edu", role=UserRole.STUDENT, is_active=True)
    s2 = SimpleNamespace(id=s2_id, email="s2@student.tce.edu", role=UserRole.STUDENT, is_active=True)
    s_inactive = SimpleNamespace(id=inactive_id, email="old@student.tce.edu", role=UserRole.STUDENT, is_active=False)
    fac_as_student = SimpleNamespace(id=fac_user_id, email="prof@student.tce.edu", role=UserRole.FACULTY, is_active=True)

    enrolled_ids = {s1_id}
    audit_calls = []

    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        key = getattr(model, "key", None)
        if name == "Subject":
            q.first.return_value = subject
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=cid)
        elif name == "User":
            q.all.return_value = [s1, s2, s_inactive, fac_as_student]
        elif key == "student_id":
            q.all.return_value = [(uid,) for uid in enrolled_ids]
        return q

    def fake_add(obj):
        if isinstance(obj, Enrollment):
            enrolled_ids.add(obj.student_id)
        elif isinstance(obj, AuditLog):
            audit_calls.append(obj)

    db.query.side_effect = query_side_effect
    db.add.side_effect = fake_add

    xlsx = _make_xlsx(
        [
            ["Name", "Email"],
            ["Student One", "  S1@student.tce.edu "],  # already enrolled
            ["Student Two", "s2@student.tce.edu"],      # newly imported
            ["Duplicate", "s2@student.tce.edu"],        # duplicate in sheet
            ["Unknown", "missing@student.tce.edu"],     # not provisioned
            ["Inactive", "old@student.tce.edu"],        # inactive
            ["Wrong Role", "prof@student.tce.edu"],     # non-student role
            ["Bad Domain", "someone@gmail.com"],        # invalid domain
        ]
    )

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={
                "file": (
                    "roster.xlsx",
                    xlsx,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["imported"] == 1
        assert body["already_enrolled"] == 1
        assert body["skipped"] == 5
        assert len(body["errors"]) == 5
        assert len(audit_calls) == 1

        # Re-uploading only valid enrolled students is idempotent & does not duplicate audit log
        xlsx_repeat = _make_xlsx([["email"], ["s1@student.tce.edu"], ["s2@student.tce.edu"]])
        res2 = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={
                "file": (
                    "roster.xlsx",
                    xlsx_repeat,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                )
            },
        )
        assert res2.status_code == 200
        body2 = res2.json()
        assert body2["imported"] == 0
        assert body2["already_enrolled"] == 2
        assert body2["skipped"] == 0
        assert len(audit_calls) == 1
    finally:
        app.dependency_overrides.clear()


def test_import_roster_validation_errors():
    fid = uuid.uuid4()
    cid = uuid.uuid4()
    subject = SimpleNamespace(id=cid, code="22CS410", name="DAA", department="CSE")
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Subject":
            q.first.return_value = subject
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace(faculty_id=fid, subject_id=cid)
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(fid), "role": "FACULTY"}
    try:
        client = TestClient(app)

        # Wrong extension
        res_ext = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={"file": ("roster.csv", b"email\ns@student.tce.edu\n", "text/csv")},
        )
        assert res_ext.status_code == 400
        assert res_ext.json()["error"]["code"] == "INVALID_FILE_TYPE"

        # Corrupt workbook
        res_bad = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={"file": ("roster.xlsx", b"not-an-xlsx-file", "application/octet-stream")},
        )
        assert res_bad.status_code == 422
        assert res_bad.json()["error"]["code"] == "INVALID_WORKBOOK"

        # Missing email header
        no_email = _make_xlsx([["name", "reg_no"], ["Alice", "22CS001"]])
        res_hdr = client.post(
            f"/api/v1/faculty/courses/{cid}/students/import",
            files={"file": ("roster.xlsx", no_email, "application/octet-stream")},
        )
        assert res_hdr.status_code == 400
        assert res_hdr.json()["error"]["code"] == "MISSING_EMAIL_COLUMN"
    finally:
        app.dependency_overrides.clear()

