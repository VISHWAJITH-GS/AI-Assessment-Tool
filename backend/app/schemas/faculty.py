import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.db.models import SubmissionStatus
from app.schemas.admin import SubjectOut
from app.schemas.assignments import AssignmentOut


class FacultyDashboardAssignmentItem(AssignmentOut):
    subject_code: str = ""
    subject_name: str = ""
    submission_count: int = 0
    pending_count: int = 0
    flagged_count: int = 0


class FacultyDashboardStats(BaseModel):
    total_assignments: int = 0
    active_assignments: int = 0
    ready_to_release: int = 0
    released_assignments: int = 0
    total_submissions: int = 0
    pending_evaluations: int = 0
    flagged_criteria: int = 0
    reviewed_submissions: int = 0
    pending_review_submissions: int = 0
    attention_submissions: int = 0


class FacultyRecentActivityItem(BaseModel):
    submission_id: uuid.UUID
    assignment_id: uuid.UUID
    assignment_title: str
    student_name: str | None = None
    register_no: str | None = None
    status: SubmissionStatus
    submitted_at: datetime
    is_late: bool
    flagged_count: int = 0


class FacultyDashboardOut(BaseModel):
    subjects: list[SubjectOut] = Field(default_factory=list)
    assignments: list[FacultyDashboardAssignmentItem] = Field(default_factory=list)
    stats: FacultyDashboardStats
    recent_activity: list[FacultyRecentActivityItem] = Field(default_factory=list)

