import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.db.models import SubmissionStatus, User, UserRole
from app.deps import get_db
from app.main import app
from app.security import current_user, verify_password
from app.seed import _get_or_create_user


def test_seed_user_sets_password_hash():
    db = MagicMock()
    db.query.return_value.filter.return_value.first.return_value = None

    user = _get_or_create_user(
        db,
        email="admin@tce.edu",
        name="TCE Admin",
        role=UserRole.ADMIN,
    )
    assert user.password_hash is not None
    assert verify_password("testuser", user.password_hash) is True


def test_seed_existing_user_missing_password_gets_hash():
    existing = User(
        id=uuid.uuid4(),
        email="admin@tce.edu",
        name="TCE Admin",
        role=UserRole.ADMIN,
        password_hash=None,
    )
    db = MagicMock()
    db.query.return_value.filter.return_value.first.return_value = existing

    user = _get_or_create_user(
        db,
        email="admin@tce.edu",
        name="TCE Admin",
        role=UserRole.ADMIN,
    )
    assert user.password_hash is not None
    assert verify_password("testuser", user.password_hash) is True


def test_create_user_with_password_can_login_and_omits_password_in_audit():
    stored_users: list[User] = []
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        def filter_fn(*args, **kwargs):
            fq = MagicMock()
            fq.first.return_value = stored_users[0] if stored_users else None
            return fq
        q.filter.side_effect = filter_fn
        return q

    db.query.side_effect = query_side_effect

    def add_fn(obj):
        if isinstance(obj, User):
            obj.id = uuid.uuid4()
            obj.is_active = True
            stored_users.append(obj)

    db.add.side_effect = add_fn

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(uuid.uuid4()), "role": "ADMIN"}
    try:
        client = TestClient(app)
        with patch("app.api.admin.write_audit") as mock_audit:
            res = client.post(
                "/api/v1/admin/users",
                json={
                    "email": "newfac@tce.edu",
                    "name": "New Faculty",
                    "role": "FACULTY",
                    "password": "secret-pass",
                },
            )
            assert res.status_code == 201
            assert len(stored_users) == 1
            assert stored_users[0].password_hash is not None
            assert verify_password("secret-pass", stored_users[0].password_hash) is True
            audit_kwargs = mock_audit.call_args.kwargs
            assert "password" not in str(audit_kwargs.get("after", {}))
            assert "password_hash" not in str(audit_kwargs.get("after", {}))

        login_res = client.post(
            "/api/v1/auth/login",
            json={"email": "newfac@tce.edu", "password": "secret-pass"},
        )
        assert login_res.status_code == 200
        assert login_res.json()["email"] == "newfac@tce.edu"
    finally:
        app.dependency_overrides.clear()


def test_release_summary_shape():
    aid = uuid.uuid4()
    sid = uuid.uuid4()
    assignment = SimpleNamespace(id=aid, subject_id=uuid.uuid4())
    subs = [
        SimpleNamespace(id=uuid.uuid4(), status=SubmissionStatus.FACULTY_REVIEWED),
        SimpleNamespace(id=uuid.uuid4(), status=SubmissionStatus.AI_EVALUATED),
    ]
    db = MagicMock()

    def query_side_effect(model, *extra):
        q = MagicMock()
        q.filter.return_value = q
        q.order_by.return_value = q
        name = getattr(model, "__name__", str(model))
        if name == "Assignment":
            q.first.return_value = assignment
        elif name == "FacultySubject":
            q.first.return_value = SimpleNamespace()
        elif name == "Submission":
            q.all.return_value = subs
        elif name == "Evaluation":
            q.first.return_value = None
        else:
            q.first.return_value = None
        return q

    db.query.side_effect = query_side_effect
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(sid), "role": "FACULTY"}
    try:
        client = TestClient(app)
        res = client.get(f"/api/v1/assignments/{aid}/release-summary")
        assert res.status_code == 200
        data = res.json()
        assert set(data.keys()) == {"total", "reviewed", "unreviewed", "flagged"}
        assert data == {"total": 2, "reviewed": 1, "unreviewed": 1, "flagged": 0}
    finally:
        app.dependency_overrides.clear()


def test_audit_log_shape():
    now = datetime.now(timezone.utc)
    row = SimpleNamespace(
        id=1,
        actor_id=uuid.uuid4(),
        action="USER_CREATE",
        entity="users",
        entity_id=uuid.uuid4(),
        before_json=None,
        after_json={"email": "admin@tce.edu"},
        at=now,
    )
    db = MagicMock()
    q = MagicMock()
    q.filter.return_value = q
    q.order_by.return_value = q
    q.count.return_value = 1
    q.offset.return_value = q
    q.limit.return_value = q
    q.all.return_value = [row]
    db.query.return_value = q

    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[current_user] = lambda: {"id": str(uuid.uuid4()), "role": "ADMIN"}
    try:
        client = TestClient(app)
        res = client.get("/api/v1/admin/audit-log")
        assert res.status_code == 200
        item = res.json()["items"][0]
        assert "entity" in item
        assert "at" in item
        assert "entity_type" not in item
        assert "created_at" not in item
    finally:
        app.dependency_overrides.clear()
