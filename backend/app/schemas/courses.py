import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class FacultyCourseCreate(BaseModel):
    code: str
    name: str
    department: str | None = None


class FacultyCourseUpdate(BaseModel):
    code: str | None = None
    name: str | None = None
    department: str | None = None


class FacultyCourseOut(BaseModel):
    id: uuid.UUID
    code: str
    name: str
    department: str | None = None
    student_count: int = 0
    assignment_count: int = 0
    created_at: datetime


class EnrolledStudentOut(BaseModel):
    id: uuid.UUID
    name: str
    email: str
    register_no: str | None = None
    roll_no: str | None = None
    department: str | None = None
    section: str | None = None

    model_config = {"from_attributes": True}


class FacultyCourseDetailOut(FacultyCourseOut):
    students: list[EnrolledStudentOut] = Field(default_factory=list)


class RosterImportRowError(BaseModel):
    row: int
    email: str | None = None
    reason: str


class RosterImportResultOut(BaseModel):
    imported: int
    already_enrolled: int
    skipped: int
    errors: list[RosterImportRowError] = Field(default_factory=list)


class CourseStudentSearchOut(EnrolledStudentOut):
    already_enrolled: bool = False


class CourseStudentAddRequest(BaseModel):
    student_id: uuid.UUID | None = None
    register_no: str | None = None


class CourseStudentAddOut(BaseModel):
    student: EnrolledStudentOut
    already_enrolled: bool = False


