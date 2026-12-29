import uuid

from fastapi import APIRouter, Depends, File, Query, UploadFile
from sqlalchemy.orm import Session

from app.deps import get_db
from app.schemas.courses import (
    CourseStudentAddOut,
    CourseStudentAddRequest,
    CourseStudentSearchOut,
    FacultyCourseCreate,
    FacultyCourseDetailOut,
    FacultyCourseOut,
    FacultyCourseUpdate,
    RosterImportResultOut,
)
from app.schemas.faculty import FacultyDashboardOut
from app.security import require_role
from app.services import courses as svc
from app.services import faculty_dashboard as dashboard_svc

router = APIRouter(prefix="/faculty", tags=["faculty"])


@router.get("/dashboard", response_model=FacultyDashboardOut)
def get_dashboard(
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return dashboard_svc.get_faculty_dashboard(db, uuid.UUID(user["id"]))


@router.get("/courses", response_model=list[FacultyCourseOut])
def list_courses(
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.list_faculty_courses(db, uuid.UUID(user["id"]))


@router.post("/courses", response_model=FacultyCourseOut, status_code=201)
def create_course(
    body: FacultyCourseCreate,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.create_faculty_course(db, uuid.UUID(user["id"]), body)


@router.get("/courses/{course_id}", response_model=FacultyCourseDetailOut)
def get_course_detail(
    course_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.get_faculty_course_detail(db, uuid.UUID(user["id"]), course_id)


@router.patch("/courses/{course_id}", response_model=FacultyCourseOut)
def update_course(
    course_id: uuid.UUID,
    body: FacultyCourseUpdate,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.update_faculty_course(db, uuid.UUID(user["id"]), course_id, body)


@router.delete("/courses/{course_id}", status_code=204)
def delete_course(
    course_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    svc.delete_faculty_course(db, uuid.UUID(user["id"]), course_id)


@router.get("/courses/{course_id}/students/search", response_model=list[CourseStudentSearchOut])
def search_course_students(
    course_id: uuid.UUID,
    q: str = Query("", min_length=0, max_length=64),
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.search_students_for_course(db, uuid.UUID(user["id"]), course_id, q)


@router.post("/courses/{course_id}/students", response_model=CourseStudentAddOut)
def add_course_student(
    course_id: uuid.UUID,
    body: CourseStudentAddRequest,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    return svc.add_student_to_course(db, uuid.UUID(user["id"]), course_id, body)


@router.delete("/courses/{course_id}/students/{student_id}", status_code=204)
def remove_course_student(
    course_id: uuid.UUID,
    student_id: uuid.UUID,
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    svc.remove_student_from_course(db, uuid.UUID(user["id"]), course_id, student_id)


@router.post("/courses/{course_id}/students/import", response_model=RosterImportResultOut)
def import_course_students(
    course_id: uuid.UUID,
    file: UploadFile = File(...),
    user: dict = Depends(require_role("FACULTY")),
    db: Session = Depends(get_db),
):
    raw_bytes = file.file.read()
    return svc.import_course_roster_xlsx(
        db,
        uuid.UUID(user["id"]),
        course_id,
        file.filename or "",
        raw_bytes,
    )
