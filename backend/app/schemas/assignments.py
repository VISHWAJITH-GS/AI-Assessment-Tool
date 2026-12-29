import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, Field

from app.db.models import AssignmentStatus, AssignmentType, SampleKind


class RubricLevel(BaseModel):
    label: str
    marks: Decimal
    description: str = ""


class RubricCriterionIn(BaseModel):
    name: str
    description: str | None = None
    max_marks: Decimal
    levels_json: list[dict[str, Any]] = Field(default_factory=list)


class RubricCriterionOut(BaseModel):
    id: uuid.UUID
    position: int
    name: str
    description: str | None
    max_marks: Decimal
    levels_json: list[dict[str, Any]]

    model_config = {"from_attributes": True}


class SampleDocumentOut(BaseModel):
    id: uuid.UUID
    kind: SampleKind
    file_path: str
    created_at: datetime

    model_config = {"from_attributes": True}


class RequiredFileSlot(BaseModel):
    label: str
    required: bool = True


class AssignmentCreate(BaseModel):
    subject_id: uuid.UUID
    type: AssignmentType
    title: str
    instructions: str | None = None
    core_idea: str | None = None
    max_marks: Decimal = Decimal("40")
    deadline: datetime | None = None
    is_group: bool = False
    max_group_size: int | None = None
    late_penalty_per_day: Decimal = Decimal("0")
    late_penalty_cap: Decimal = Decimal("100")
    hard_cutoff_days: int | None = None
    show_ai_label: bool = False
    required_files: list[RequiredFileSlot] = Field(default_factory=list)
    config_json: dict[str, Any] = Field(default_factory=dict)


class AssignmentUpdate(BaseModel):
    title: str | None = None
    instructions: str | None = None
    core_idea: str | None = None
    max_marks: Decimal | None = None
    deadline: datetime | None = None
    is_group: bool | None = None
    max_group_size: int | None = None
    late_penalty_per_day: Decimal | None = None
    late_penalty_cap: Decimal | None = None
    hard_cutoff_days: int | None = None
    show_ai_label: bool | None = None
    required_files: list[RequiredFileSlot] | None = None
    config_json: dict[str, Any] | None = None


class AssignmentOut(BaseModel):
    id: uuid.UUID
    subject_id: uuid.UUID
    created_by: uuid.UUID
    type: AssignmentType
    title: str
    instructions: str | None
    core_idea: str | None
    max_marks: Decimal
    deadline: datetime | None
    status: AssignmentStatus
    is_group: bool
    max_group_size: int | None
    late_penalty_per_day: Decimal
    late_penalty_cap: Decimal
    hard_cutoff_days: int | None
    show_ai_label: bool
    rubric_version: int
    required_files: list[RequiredFileSlot] = Field(default_factory=list)
    config_json: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AssignmentDetailOut(AssignmentOut):
    criteria: list[RubricCriterionOut] = Field(default_factory=list)
    sample_documents: list[SampleDocumentOut] = Field(default_factory=list)


class RubricReplace(BaseModel):
    criteria: list[RubricCriterionIn]


class GformLinkRequest(BaseModel):
    form_url: str
