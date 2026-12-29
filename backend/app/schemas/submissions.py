import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.db.models import AssignmentStatus, AssignmentType, SubmissionStatus
from app.schemas.assignments import RequiredFileSlot


class StudentAssignmentOut(BaseModel):
    id: uuid.UUID
    subject_id: uuid.UUID
    type: AssignmentType
    title: str
    instructions: str | None
    max_marks: Decimal
    deadline: datetime | None
    status: AssignmentStatus
    is_group: bool
    max_group_size: int | None
    late_penalty_per_day: Decimal
    late_penalty_cap: Decimal
    hard_cutoff_days: int | None
    required_files: list[RequiredFileSlot] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class SubmissionFileOut(BaseModel):
    id: uuid.UUID
    label: str
    original_filename: str
    extraction_quality: str | None = None

    model_config = {"from_attributes": True}


class SubmissionOut(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    student_id: uuid.UUID | None
    group_id: uuid.UUID | None
    attempt_no: int
    is_latest: bool
    status: SubmissionStatus
    submitted_at: datetime
    is_late: bool
    hours_late: Decimal
    file_path: str | None
    files: list[SubmissionFileOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class PenaltyPreview(BaseModel):
    is_late: bool
    hours_late: Decimal
    penalty_percent: Decimal
    accepts_submission: bool
    closure_reason: str | None = None


class StudentAssignmentViewOut(BaseModel):
    assignment: StudentAssignmentOut
    attempts: list[SubmissionOut]
    penalty_preview: PenaltyPreview
