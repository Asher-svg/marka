"""Relational schema. Works on SQLite (default) and PostgreSQL (MARKA_DATABASE_URL)."""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    password_hash: Mapped[str] = mapped_column(String(300))
    role: Mapped[str] = mapped_column(String(20), default="teacher")


class Course(Base):
    __tablename__ = "courses"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(40))
    title: Mapped[str] = mapped_column(String(200))
    assessments: Mapped[list[Assessment]] = relationship(back_populates="course", cascade="all, delete-orphan")
    materials: Mapped[list[Material]] = relationship(back_populates="course", cascade="all, delete-orphan")


class Assessment(Base):
    __tablename__ = "assessments"
    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(200))
    # draft -> grading -> released
    status: Mapped[str] = mapped_column(String(20), default="draft")
    grade_scale: Mapped[list | None] = mapped_column(JSON, nullable=True)
    released_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    course: Mapped[Course] = relationship(back_populates="assessments")
    questions: Mapped[list[Question]] = relationship(
        back_populates="assessment", cascade="all, delete-orphan", order_by="Question.number"
    )
    scripts: Mapped[list[Script]] = relationship(
        back_populates="assessment", cascade="all, delete-orphan", order_by="Script.candidate_no"
    )


class Question(Base):
    __tablename__ = "questions"
    id: Mapped[int] = mapped_column(primary_key=True)
    assessment_id: Mapped[int] = mapped_column(ForeignKey("assessments.id", ondelete="CASCADE"))
    number: Mapped[int] = mapped_column(Integer)
    prompt: Mapped[str] = mapped_column(Text)
    reference_answer: Mapped[str] = mapped_column(Text, default="")
    # Page (1-based) where answers to this question usually start; used when
    # no "Question N" heading is found by OCR.
    page_hint: Mapped[int | None] = mapped_column(Integer, nullable=True)
    assessment: Mapped[Assessment] = relationship(back_populates="questions")
    criteria: Mapped[list[Criterion]] = relationship(
        back_populates="question", cascade="all, delete-orphan", order_by="Criterion.position"
    )

    @property
    def max_marks(self) -> float:
        return float(sum(c.max_marks for c in self.criteria))


class Criterion(Base):
    __tablename__ = "criteria"
    id: Mapped[int] = mapped_column(primary_key=True)
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer, default=0)
    label: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    max_marks: Mapped[float] = mapped_column(Float)
    question: Mapped[Question] = relationship(back_populates="criteria")


class Material(Base):
    __tablename__ = "materials"
    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id", ondelete="CASCADE"))
    filename: Mapped[str] = mapped_column(String(300))
    path: Mapped[str] = mapped_column(String(500))
    size: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    course: Mapped[Course] = relationship(back_populates="materials")
    chunks: Mapped[list[Chunk]] = relationship(back_populates="material", cascade="all, delete-orphan")


class Chunk(Base):
    __tablename__ = "chunks"
    id: Mapped[int] = mapped_column(primary_key=True)
    material_id: Mapped[int] = mapped_column(ForeignKey("materials.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer)
    page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    text: Mapped[str] = mapped_column(Text)
    material: Mapped[Material] = relationship(back_populates="chunks")


class Script(Base):
    __tablename__ = "scripts"
    __table_args__ = (UniqueConstraint("assessment_id", "candidate_no"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    assessment_id: Mapped[int] = mapped_column(ForeignKey("assessments.id", ondelete="CASCADE"))
    candidate_no: Mapped[str] = mapped_column(String(40))
    student_name: Mapped[str] = mapped_column(String(200), default="")
    # uploaded -> processing -> graded | failed
    status: Mapped[str] = mapped_column(String(20), default="uploaded")
    error: Mapped[str] = mapped_column(Text, default="")
    # Teacher confirmed a low-quality scan is still readable.
    readable_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    access_code: Mapped[str] = mapped_column(String(20), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    assessment: Mapped[Assessment] = relationship(back_populates="scripts")
    pages: Mapped[list[Page]] = relationship(
        back_populates="script", cascade="all, delete-orphan", order_by="Page.number"
    )
    answers: Mapped[list[Answer]] = relationship(back_populates="script", cascade="all, delete-orphan")


class Page(Base):
    __tablename__ = "pages"
    id: Mapped[int] = mapped_column(primary_key=True)
    script_id: Mapped[int] = mapped_column(ForeignKey("scripts.id", ondelete="CASCADE"))
    number: Mapped[int] = mapped_column(Integer)
    original_path: Mapped[str] = mapped_column(String(500))
    processed_path: Mapped[str] = mapped_column(String(500), default="")
    width: Mapped[int] = mapped_column(Integer, default=0)
    height: Mapped[int] = mapped_column(Integer, default=0)
    quality: Mapped[dict] = mapped_column(JSON, default=dict)
    ocr_lines: Mapped[list] = mapped_column(JSON, default=list)
    ocr_text: Mapped[str] = mapped_column(Text, default="")
    ocr_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    script: Mapped[Script] = relationship(back_populates="pages")


class Answer(Base):
    """One student's response to one question (a region on one or more pages)."""

    __tablename__ = "answers"
    __table_args__ = (UniqueConstraint("script_id", "question_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    script_id: Mapped[int] = mapped_column(ForeignKey("scripts.id", ondelete="CASCADE"))
    question_id: Mapped[int] = mapped_column(ForeignKey("questions.id", ondelete="CASCADE"))
    page_id: Mapped[int | None] = mapped_column(ForeignKey("pages.id", ondelete="SET NULL"), nullable=True)
    # [x0, y0, x1, y1] in processed-page pixels
    region: Mapped[list | None] = mapped_column(JSON, nullable=True)
    crop_path: Mapped[str] = mapped_column(String(500), default="")
    ocr_text: Mapped[str] = mapped_column(Text, default="")
    script: Mapped[Script] = relationship(back_populates="answers")
    question: Mapped[Question] = relationship()
    evaluation: Mapped[Evaluation | None] = relationship(
        back_populates="answer", cascade="all, delete-orphan", uselist=False
    )
    mark: Mapped[Mark | None] = relationship(back_populates="answer", cascade="all, delete-orphan", uselist=False)


class Evaluation(Base):
    """The AI recommendation. Never shown to students; never final on its own."""

    __tablename__ = "evaluations"
    id: Mapped[int] = mapped_column(primary_key=True)
    answer_id: Mapped[int] = mapped_column(ForeignKey("answers.id", ondelete="CASCADE"), unique=True)
    provider: Mapped[str] = mapped_column(String(40))
    model: Mapped[str] = mapped_column(String(80))
    scores: Mapped[list] = mapped_column(JSON)  # [{criterion_id, score, max, reason, evidence}]
    total: Mapped[float] = mapped_column(Float)
    transcription: Mapped[str] = mapped_column(Text, default="")
    summary: Mapped[str] = mapped_column(Text, default="")
    feedback: Mapped[str] = mapped_column(Text, default="")
    confidence: Mapped[float] = mapped_column(Float)
    signals: Mapped[dict] = mapped_column(JSON, default=dict)
    flags: Mapped[list] = mapped_column(JSON, default=list)
    needs_review: Mapped[bool] = mapped_column(Boolean, default=True)
    review_reasons: Mapped[list] = mapped_column(JSON, default=list)
    sources: Mapped[list] = mapped_column(JSON, default=list)  # retrieved chunk refs
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    answer: Mapped[Answer] = relationship(back_populates="evaluation")


class Mark(Base):
    """The teacher's decision. Only approved marks feed grades and reports."""

    __tablename__ = "marks"
    id: Mapped[int] = mapped_column(primary_key=True)
    answer_id: Mapped[int] = mapped_column(ForeignKey("answers.id", ondelete="CASCADE"), unique=True)
    scores: Mapped[list] = mapped_column(JSON)  # [{criterion_id, score}]
    total: Mapped[float] = mapped_column(Float)
    feedback: Mapped[str] = mapped_column(Text, default="")
    approved: Mapped[bool] = mapped_column(Boolean, default=False)
    modified_from_ai: Mapped[bool] = mapped_column(Boolean, default=False)
    approved_by: Mapped[str] = mapped_column(String(200), default="")
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    answer: Mapped[Answer] = relationship(back_populates="mark")


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    actor: Mapped[str] = mapped_column(String(200))
    action: Mapped[str] = mapped_column(String(80))
    assessment_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    detail: Mapped[str] = mapped_column(Text, default="")
