"""Marka API: teacher portal backend for AI-assisted examination grading."""
from __future__ import annotations

import logging
import secrets
import time
from contextlib import asynccontextmanager
import shutil
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import grades, reports
from .auth import current_user, issue_token, verify_password
from .config import settings
from .db import get_db, init_db
from .models import (Answer, Assessment, AuditLog, Course, Criterion, Evaluation, Mark, Material, Page,
                     Question, Script, User)
from .pipeline import ocr, retrieval
from .pipeline.grader import get_provider, has_claude_credentials
from .pipeline.preprocess import pdf_to_images
from .pipeline.run import pending_scripts, process_in_background

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    from .db import SessionLocal

    with SessionLocal() as db:
        # Scripts interrupted by a restart are picked up again.
        stuck = pending_scripts(db)
    if stuck:
        process_in_background(stuck)
    yield


app = FastAPI(title="Marka API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins), allow_credentials=False,
                   allow_methods=["*"], allow_headers=["*"])

IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
SCRIPT_TYPES = IMAGE_TYPES | {"application/pdf"}
MATERIAL_SUFFIXES = {".pdf", ".txt", ".md", ".markdown"}
MAX_UPLOAD = 50 * 1024 * 1024


def audit(db: Session, user: User | str, action: str, assessment_id: int | None, detail: str) -> None:
    db.add(AuditLog(actor=user if isinstance(user, str) else user.name, action=action,
                    assessment_id=assessment_id, detail=detail))


def _get(db: Session, model, id_: int):
    obj = db.get(model, id_)
    if obj is None:
        raise HTTPException(404, f"{model.__name__} not found")
    return obj


# --------------------------------------------------------------------------- auth & system


class LoginIn(BaseModel):
    email: str
    password: str


# Failed sign-ins per client, to slow password guessing once the API is public.
_FAILED: dict[str, list[float]] = {}
_WINDOW, _LIMIT = 15 * 60, 8


def _client_ip(request: Request) -> str:
    host = request.client.host if request.client else ""
    # Behind the Cloudflare tunnel every request arrives from loopback; the
    # real visitor address is in CF-Connecting-IP.
    if host in ("127.0.0.1", "::1"):
        return request.headers.get("cf-connecting-ip", host)
    return host


@app.post("/api/auth/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    ip = _client_ip(request)
    now = time.time()
    recent = [t for t in _FAILED.get(ip, []) if now - t < _WINDOW]
    if len(recent) >= _LIMIT:
        raise HTTPException(429, "Too many failed sign-ins. Wait 15 minutes and try again.")
    user = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if user is None or not verify_password(body.password, user.password_hash):
        _FAILED[ip] = recent + [now]
        raise HTTPException(401, "That email and password don't match.")
    _FAILED.pop(ip, None)
    return {"token": issue_token(user), "user": {"id": user.id, "name": user.name, "email": user.email}}


@app.get("/api/me")
def me(user: User = Depends(current_user)):
    return {"id": user.id, "name": user.name, "email": user.email}


@app.get("/api/system")
def system(user: User = Depends(current_user)):
    provider = get_provider()
    return {
        "provider": provider.name,
        "model": provider.model,
        "claude_credentials": has_claude_credentials(),
        "ocr_engine": ocr.engine_name(),
        "review_threshold": settings.review_threshold,
        "samples": {"claude": settings.samples, "local": settings.local_samples}.get(provider.name, 1),
        "database": "postgresql" if settings.db_url.startswith("postgres") else "sqlite",
    }


@app.get("/api/health")
def health():
    return {"ok": True}


# --------------------------------------------------------------------------- courses & materials


class CourseIn(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=1, max_length=200)


@app.get("/api/courses")
def courses(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [{"id": c.id, "code": c.code, "title": c.title, "materials": len(c.materials)}
            for c in db.scalars(select(Course).order_by(Course.code))]


@app.post("/api/courses")
def create_course(body: CourseIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    c = Course(code=body.code.strip(), title=body.title.strip())
    db.add(c)
    db.commit()
    return {"id": c.id, "code": c.code, "title": c.title, "materials": 0}


def material_out(m: Material) -> dict:
    return {"id": m.id, "filename": m.filename, "size": m.size, "chunks": len(m.chunks),
            "created_at": m.created_at.isoformat()}


@app.get("/api/courses/{course_id}/materials")
def list_materials(course_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [material_out(m) for m in _get(db, Course, course_id).materials]


@app.post("/api/courses/{course_id}/materials")
async def upload_material(course_id: int, files: list[UploadFile] = File(...), db: Session = Depends(get_db),
                          user: User = Depends(current_user)):
    course = _get(db, Course, course_id)
    out = []
    folder = settings.uploads / f"course{course.id}"
    folder.mkdir(parents=True, exist_ok=True)
    for f in files:
        suffix = Path(f.filename or "").suffix.lower()
        if suffix not in MATERIAL_SUFFIXES:
            raise HTTPException(415, f"{f.filename}: use PDF, TXT or Markdown course material.")
        data = await f.read()
        if len(data) > MAX_UPLOAD:
            raise HTTPException(413, f"{f.filename} is larger than 50 MB.")
        path = folder / f"{secrets.token_hex(4)}-{Path(f.filename).name}"
        path.write_bytes(data)
        m = Material(course_id=course.id, filename=Path(f.filename).name, path=str(path), size=len(data))
        db.add(m)
        db.flush()
        retrieval.index_material(db, m)
        out.append(material_out(m))
    audit(db, user, "materials.added", None, f"{len(out)} file(s) added to {course.code}")
    db.commit()
    return out


@app.delete("/api/materials/{material_id}")
def delete_material(material_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    m = _get(db, Material, material_id)
    Path(m.path).unlink(missing_ok=True)
    db.delete(m)
    audit(db, user, "materials.removed", None, m.filename)
    db.commit()
    return {"ok": True}


@app.get("/api/courses/{course_id}/search")
def search_materials(course_id: int, q: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return retrieval.search(db, course_id, q, k=6)


# --------------------------------------------------------------------------- assessments & rubric


def criterion_out(c: Criterion) -> dict:
    return {"id": c.id, "label": c.label, "description": c.description, "max": c.max_marks}


def question_out(q: Question) -> dict:
    return {"id": q.id, "number": q.number, "prompt": q.prompt, "reference_answer": q.reference_answer,
            "page_hint": q.page_hint, "max": q.max_marks, "criteria": [criterion_out(c) for c in q.criteria]}


def progress(a: Assessment) -> dict:
    answers = [ans for s in a.scripts for ans in s.answers]
    return {
        "scripts": len(a.scripts),
        "processing": sum(s.status in ("uploaded", "processing") for s in a.scripts),
        "failed": sum(s.status == "failed" for s in a.scripts),
        "answers": len(answers),
        "approved": sum(bool(x.mark and x.mark.approved) for x in answers),
        "needs_review": sum(bool(x.evaluation and x.evaluation.needs_review and not (x.mark and x.mark.approved))
                            for x in answers),
        "unreadable": sum(not _script_readable(s) for s in a.scripts),
    }


def assessment_out(a: Assessment, full: bool = False) -> dict:
    d = {"id": a.id, "title": a.title, "status": a.status, "course_id": a.course_id,
         "course_code": a.course.code, "course_title": a.course.title,
         "released_at": a.released_at.isoformat() if a.released_at else None,
         "max": sum(q.max_marks for q in a.questions), "questions_count": len(a.questions),
         "progress": progress(a), "grade_scale": a.grade_scale or grades.DEFAULT_SCALE}
    if full:
        d["questions"] = [question_out(q) for q in a.questions]
    return d


@app.get("/api/assessments")
def list_assessments(db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [assessment_out(a) for a in db.scalars(select(Assessment).order_by(Assessment.created_at.desc()))]


class AssessmentIn(BaseModel):
    course_id: int
    title: str = Field(min_length=1, max_length=200)


@app.post("/api/assessments")
def create_assessment(body: AssessmentIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    _get(db, Course, body.course_id)
    a = Assessment(course_id=body.course_id, title=body.title.strip())
    db.add(a)
    db.flush()
    audit(db, user, "assessment.created", a.id, a.title)
    db.commit()
    db.refresh(a)
    return assessment_out(a, True)


@app.get("/api/assessments/{aid}")
def get_assessment(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return assessment_out(_get(db, Assessment, aid), True)


@app.delete("/api/assessments/{aid}")
def delete_assessment(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    shutil.rmtree(settings.uploads / f"a{a.id}", ignore_errors=True)
    audit(db, user, "assessment.deleted", None, a.title)
    db.delete(a)
    db.commit()
    return {"ok": True}


class CriterionIn(BaseModel):
    id: int | None = None
    label: str = Field(min_length=1, max_length=200)
    description: str = ""
    max: float = Field(gt=0, le=100)


class QuestionIn(BaseModel):
    id: int | None = None
    prompt: str = Field(min_length=1)
    reference_answer: str = ""
    page_hint: int | None = Field(default=None, ge=1, le=50)
    criteria: list[CriterionIn] = Field(min_length=1)


class RubricIn(BaseModel):
    questions: list[QuestionIn] = Field(min_length=1)
    grade_scale: list | None = None


def _rubric_signature(q: Question) -> list:
    return [(c.label, c.description, c.max_marks) for c in q.criteria] + [q.prompt, q.reference_answer]


@app.put("/api/assessments/{aid}/rubric")
def save_rubric(aid: int, body: RubricIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Replace the question/criteria set. Any question whose rubric changed has
    its recommendations and approvals cleared and is re-graded."""
    a = _get(db, Assessment, aid)
    old = {q.id: q for q in a.questions}
    before = {qid: _rubric_signature(q) for qid, q in old.items()}
    keep: set[int] = set()
    changed: list[Question] = []
    for i, qin in enumerate(body.questions):
        q = old.get(qin.id) if qin.id else None
        if q is None:
            q = Question(assessment_id=a.id, number=i + 1, prompt=qin.prompt)
            a.questions.append(q)
        q.number, q.prompt, q.reference_answer, q.page_hint = i + 1, qin.prompt, qin.reference_answer, qin.page_hint
        existing = {c.id: c for c in q.criteria}
        new_list = []
        for j, cin in enumerate(qin.criteria):
            c = existing.get(cin.id) if cin.id else None
            if c is None:
                c = Criterion(label=cin.label)
            c.position, c.label, c.description, c.max_marks = j, cin.label, cin.description, cin.max
            new_list.append(c)
        q.criteria = new_list
        db.flush()
        keep.add(q.id)
        if q.id not in before or before[q.id] != _rubric_signature(q):
            changed.append(q)
    for qid, q in old.items():
        if qid not in keep:
            db.delete(q)
    if body.grade_scale:
        a.grade_scale = body.grade_scale
    db.flush()
    reopened = 0
    rerun: set[int] = set()
    for q in changed:
        for ans in db.scalars(select(Answer).where(Answer.question_id == q.id)):
            if ans.mark and ans.mark.approved:
                reopened += 1
            if ans.mark:
                db.delete(ans.mark)
            if ans.evaluation:
                db.delete(ans.evaluation)
            rerun.add(ans.script_id)
    # New questions need answers on already-processed scripts.
    if any(q.id not in before for q in changed):
        rerun |= {s.id for s in a.scripts if s.status == "graded"}
    was_released = a.status == "released"
    if changed and was_released:
        a.status, a.released_at = "grading", None
    audit(db, user, "rubric.saved", a.id,
          f"{len(changed)} question(s) changed; {reopened} approval(s) reopened"
          + ("; release withdrawn" if changed and was_released else ""))
    for sid in rerun:
        db.get(Script, sid).status = "uploaded"
    db.commit()
    if rerun:
        process_in_background(sorted(rerun))
    db.refresh(a)
    return {"assessment": assessment_out(a, True), "changed": len(changed), "reopened": reopened,
            "regrading": len(rerun), "release_withdrawn": bool(changed and was_released)}


# --------------------------------------------------------------------------- scripts


def _script_readable(s: Script) -> bool:
    return s.readable_confirmed or all(p.quality.get("ok", True) for p in s.pages)


def file_url(page: Page, kind: str) -> str:
    return f"/files/page/{page.id}/{kind}"


def script_summary(s: Script) -> dict:
    answers = s.answers
    return {
        "id": s.id, "candidate_no": s.candidate_no, "student_name": s.student_name, "status": s.status,
        "error": s.error, "pages": len(s.pages), "readable": _script_readable(s),
        "readable_confirmed": s.readable_confirmed,
        "quality_issues": sorted({i for p in s.pages for i in p.quality.get("issues", [])}),
        "answers": len(answers),
        "approved": sum(bool(a.mark and a.mark.approved) for a in answers),
        "needs_review": sum(bool(a.evaluation and a.evaluation.needs_review and not (a.mark and a.mark.approved))
                            for a in answers),
        "ai_total": sum(a.evaluation.total for a in answers if a.evaluation),
        "total": sum(a.mark.total for a in answers if a.mark),
        "min_confidence": min((a.evaluation.confidence for a in answers if a.evaluation), default=None),
    }


@app.get("/api/assessments/{aid}/scripts")
def list_scripts(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return [script_summary(s) for s in _get(db, Assessment, aid).scripts]


def _next_candidate(a: Assessment) -> str:
    nums = [int(s.candidate_no) for s in a.scripts if s.candidate_no.isdigit()]
    return f"{(max(nums) + 1) if nums else 1:03d}"


@app.post("/api/assessments/{aid}/scripts")
async def upload_scripts(
    aid: int,
    files: list[UploadFile] = File(...),
    mode: str = Form("each"),  # "each": one script per file; "one": all files are pages of one script
    candidate_no: str = Form(""),
    student_name: str = Form(""),
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
):
    a = _get(db, Assessment, aid)
    if not a.questions:
        raise HTTPException(409, "Add at least one question and its rubric before uploading scripts.")
    for f in files:
        if f.content_type not in SCRIPT_TYPES:
            raise HTTPException(415, f"{f.filename}: use PDF, JPG, PNG or WebP.")
    groups = [files] if mode == "one" else [[f] for f in files]
    created: list[Script] = []
    taken = {s.candidate_no for s in a.scripts}
    for gi, group in enumerate(groups):
        cand = candidate_no.strip() if (candidate_no.strip() and len(groups) == 1) else ""
        if not cand:
            stem = Path(group[0].filename or "").stem
            digits = "".join(ch for ch in stem if ch.isdigit())
            cand = digits[-3:].zfill(3) if digits and mode == "each" else _next_candidate(a)
        while cand in taken:
            cand = f"{int(cand) + 1:03d}" if cand.isdigit() else cand + "-b"
        taken.add(cand)
        s = Script(assessment_id=a.id, candidate_no=cand,
                   student_name=student_name.strip() if len(groups) == 1 else "")
        db.add(s)
        db.flush()
        folder = settings.uploads / f"a{a.id}" / f"s{s.id}"
        folder.mkdir(parents=True, exist_ok=True)
        n = 0
        for f in group:
            data = await f.read()
            if len(data) > MAX_UPLOAD:
                raise HTTPException(413, f"{f.filename} is larger than 50 MB.")
            raw = folder / f"upload-{n}{Path(f.filename or 'x.png').suffix.lower() or '.png'}"
            raw.write_bytes(data)
            images = pdf_to_images(raw, folder) if f.content_type == "application/pdf" else [raw]
            for img in images:
                n += 1
                s.pages.append(Page(number=n, original_path=str(img)))
        created.append(s)
        a.scripts.append(s)
    if a.status == "draft":
        a.status = "grading"
    if a.status == "released":
        a.status, a.released_at = "grading", None
    audit(db, user, "scripts.uploaded", a.id, f"{len(created)} script(s) uploaded")
    db.commit()
    process_in_background([s.id for s in created])
    return [script_summary(s) for s in created]


def evaluation_out(ev: Evaluation | None) -> dict | None:
    if ev is None:
        return None
    return {"provider": ev.provider, "model": ev.model, "scores": ev.scores, "total": ev.total,
            "transcription": ev.transcription, "summary": ev.summary, "feedback": ev.feedback,
            "confidence": ev.confidence, "signals": ev.signals, "flags": ev.flags,
            "needs_review": ev.needs_review, "review_reasons": ev.review_reasons, "sources": ev.sources,
            "created_at": ev.created_at.isoformat()}


def mark_out(m: Mark | None) -> dict | None:
    if m is None:
        return None
    return {"scores": m.scores, "total": m.total, "feedback": m.feedback, "approved": m.approved,
            "modified_from_ai": m.modified_from_ai, "approved_by": m.approved_by,
            "approved_at": m.approved_at.isoformat() if m.approved_at else None}


@app.get("/api/scripts/{sid}")
def get_script(sid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    s = _get(db, Script, sid)
    by_q = {a.question_id: a for a in s.answers}
    return {
        **script_summary(s),
        "assessment_id": s.assessment_id,
        "page_list": [{"id": p.id, "number": p.number, "width": p.width, "height": p.height,
                       "quality": p.quality, "ocr_confidence": p.ocr_confidence,
                       "original": file_url(p, "original"), "processed": file_url(p, "processed") if p.processed_path else None}
                      for p in s.pages],
        "questions": [
            {
                **question_out(q),
                "answer": None if q.id not in by_q else {
                    "id": by_q[q.id].id, "page_id": by_q[q.id].page_id, "region": by_q[q.id].region,
                    "crop": f"/files/answer/{by_q[q.id].id}" if by_q[q.id].crop_path else None,
                    "ocr_text": by_q[q.id].ocr_text,
                    "evaluation": evaluation_out(by_q[q.id].evaluation),
                    "mark": mark_out(by_q[q.id].mark),
                },
            }
            for q in s.assessment.questions
        ],
    }


@app.post("/api/scripts/{sid}/reprocess")
def reprocess(sid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    s = _get(db, Script, sid)
    for a in s.answers:
        if a.mark and a.mark.approved:
            raise HTTPException(409, "Reopen approved answers before re-grading this script.")
    s.status = "uploaded"
    audit(db, user, "script.reprocess", s.assessment_id, f"Candidate {s.candidate_no}")
    db.commit()
    process_in_background([s.id])
    return script_summary(s)


class ScriptPatch(BaseModel):
    student_name: str | None = None
    candidate_no: str | None = None
    readable_confirmed: bool | None = None


@app.patch("/api/scripts/{sid}")
def patch_script(sid: int, body: ScriptPatch, db: Session = Depends(get_db), user: User = Depends(current_user)):
    s = _get(db, Script, sid)
    if body.student_name is not None:
        s.student_name = body.student_name.strip()
    if body.candidate_no is not None and body.candidate_no.strip() and body.candidate_no != s.candidate_no:
        if any(o.candidate_no == body.candidate_no.strip() for o in s.assessment.scripts):
            raise HTTPException(409, "Another script already uses that candidate number.")
        s.candidate_no = body.candidate_no.strip()
    if body.readable_confirmed is not None:
        s.readable_confirmed = body.readable_confirmed
        audit(db, user, "script.readability", s.assessment_id,
              f"Candidate {s.candidate_no}: readable {'confirmed' if body.readable_confirmed else 'unconfirmed'} by teacher")
    db.commit()
    return script_summary(s)


@app.delete("/api/scripts/{sid}")
def delete_script(sid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    s = _get(db, Script, sid)
    shutil.rmtree(settings.uploads / f"a{s.assessment_id}" / f"s{s.id}", ignore_errors=True)
    audit(db, user, "script.deleted", s.assessment_id, f"Candidate {s.candidate_no}")
    db.delete(s)
    db.commit()
    return {"ok": True}


# --------------------------------------------------------------------------- teacher decisions


class ScoreIn(BaseModel):
    criterion_id: int
    score: float


class MarkIn(BaseModel):
    scores: list[ScoreIn]
    feedback: str = ""
    approve: bool = False


@app.put("/api/answers/{answer_id}/mark")
def save_mark(answer_id: int, body: MarkIn, db: Session = Depends(get_db), user: User = Depends(current_user)):
    ans = _get(db, Answer, answer_id)
    crit = {c.id: c for c in ans.question.criteria}
    if sorted(s.criterion_id for s in body.scores) != sorted(crit):
        raise HTTPException(422, "Give a score for every criterion of this question.")
    for s in body.scores:
        if not 0 <= s.score <= crit[s.criterion_id].max_marks:
            raise HTTPException(422, f"{crit[s.criterion_id].label}: score must be 0 to {crit[s.criterion_id].max_marks:g}.")
    script = ans.script
    if body.approve and not _script_readable(script):
        raise HTTPException(409, "Confirm this scan is readable before approving. Contrast tools alone don't confirm it.")
    m = ans.mark or Mark(answer_id=ans.id)
    if ans.mark is None:
        db.add(m)
        ans.mark = m
    before = (m.total, m.approved)
    m.scores = [{"criterion_id": s.criterion_id, "score": grades_half(s.score)} for s in body.scores]
    m.total = sum(s["score"] for s in m.scores)
    m.feedback = body.feedback
    ai = {s["criterion_id"]: s["score"] for s in (ans.evaluation.scores if ans.evaluation else [])}
    m.modified_from_ai = any(ai.get(s["criterion_id"]) != s["score"] for s in m.scores)
    m.approved = body.approve
    m.approved_by = user.name if body.approve else ""
    m.approved_at = datetime.now(timezone.utc) if body.approve else None
    a = script.assessment
    if a.status == "released" and (not body.approve or before[0] != m.total):
        a.status, a.released_at = "grading", None
    audit(db, user, "mark.approved" if body.approve else "mark.saved", a.id,
          f"Candidate {script.candidate_no} · Q{ans.question.number}: {m.total:g}/{ans.question.max_marks:g}"
          + (" (changed from AI)" if m.modified_from_ai else ""))
    db.commit()
    return mark_out(m)


def grades_half(x: float) -> float:
    return round(x * 2) / 2


@app.post("/api/assessments/{aid}/accept-confident")
def accept_confident(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    """Teacher action: approve every unedited recommendation the system did not flag."""
    a = _get(db, Assessment, aid)
    n = 0
    for s in a.scripts:
        if not _script_readable(s):
            continue
        for ans in s.answers:
            ev, m = ans.evaluation, ans.mark
            if ev and m and not m.approved and not ev.needs_review and not m.modified_from_ai:
                m.approved, m.approved_by, m.approved_at = True, user.name, datetime.now(timezone.utc)
                n += 1
    audit(db, user, "marks.bulk_approved", a.id, f"{n} confident recommendation(s) accepted")
    db.commit()
    return {"approved": n}


# --------------------------------------------------------------------------- results & release


def results_payload(a: Assessment) -> dict:
    scale = a.grade_scale or grades.DEFAULT_SCALE
    max_total = sum(q.max_marks for q in a.questions)
    rows, totals, pairs = [], [], []
    dist: dict[str, int] = {}
    for s in a.scripts:
        by_q = {x.question_id: x for x in s.answers}
        qt, items = [], []
        for q in a.questions:
            ans = by_q.get(q.id)
            approved = bool(ans and ans.mark and ans.mark.approved)
            qt.append(ans.mark.total if approved else None)
            items.append({"approved": approved, "total": ans.mark.total if approved else 0})
            if approved and ans.evaluation and ans.evaluation.provider != "none":
                pairs.append({"ai": ans.evaluation.total, "teacher": ans.mark.total, "max": q.max_marks,
                              "flagged": ans.evaluation.needs_review, "modified": ans.mark.modified_from_ai})
        r = grades.script_result(items, max_total, scale)
        if r["complete"]:
            totals.append(r["total"])
            dist[r["grade"]] = dist.get(r["grade"], 0) + 1
        rows.append({"id": s.id, "candidate_no": s.candidate_no, "student_name": s.student_name,
                     "question_totals": qt, **r, "status": s.status, "readable": _script_readable(s)})
    order = [g[1] for g in sorted(scale, key=lambda g: -g[0])]
    return {
        "assessment": assessment_out(a),
        "questions": [{"id": q.id, "number": q.number, "max": q.max_marks} for q in a.questions],
        "scripts": rows,
        "complete": sum(r["complete"] for r in rows),
        "stats": grades.class_stats(totals, max_total),
        "distribution": {g: dist.get(g, 0) for g in order if dist.get(g)},
        "agreement": grades.agreement_metrics(pairs),
        "release_blockers": release_blockers(a),
    }


def release_blockers(a: Assessment) -> list[str]:
    p = progress(a)
    out = []
    if not a.scripts:
        out.append("No scripts uploaded yet.")
    if p["processing"]:
        out.append(f'{p["processing"]} script(s) still processing.')
    if p["failed"]:
        out.append(f'{p["failed"]} script(s) failed to process.')
    if p["unreadable"]:
        out.append(f'{p["unreadable"]} scan(s) need a readability check.')
    remaining = p["answers"] - p["approved"]
    if remaining:
        out.append(f"{remaining} answer(s) still need your approval.")
    return out


@app.get("/api/assessments/{aid}/results")
def results(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return results_payload(_get(db, Assessment, aid))


@app.post("/api/assessments/{aid}/release")
def release(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    blockers = release_blockers(a)
    if blockers:
        raise HTTPException(409, " ".join(blockers))
    for s in a.scripts:
        if not s.access_code:
            s.access_code = secrets.token_hex(3).upper()
    a.status, a.released_at = "released", datetime.now(timezone.utc)
    audit(db, user, "results.released", a.id, f"{len(a.scripts)} result(s) released")
    db.commit()
    return results_payload(a)


@app.post("/api/assessments/{aid}/withdraw")
def withdraw(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    a.status, a.released_at = "grading", None
    audit(db, user, "results.withdrawn", a.id, "Release withdrawn")
    db.commit()
    return results_payload(a)


@app.get("/api/assessments/{aid}/access-codes")
def access_codes(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    return [{"candidate_no": s.candidate_no, "student_name": s.student_name, "access_code": s.access_code}
            for s in a.scripts if s.access_code]


@app.get("/api/assessments/{aid}/export.csv")
def export_csv(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    return Response("﻿" + reports.csv_export(results_payload(a)), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="marka-{a.course.code}-{a.id}.csv"'})


@app.get("/api/assessments/{aid}/report.pdf")
def export_pdf(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Assessment, aid)
    return Response(reports.class_report(results_payload(a)), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="marka-{a.course.code}-{a.id}-report.pdf"'})


def student_payload(s: Script) -> dict:
    a = s.assessment
    by_q = {x.question_id: x for x in s.answers}
    qs = []
    for q in a.questions:
        m = by_q[q.id].mark if q.id in by_q else None
        sc = {x["criterion_id"]: x["score"] for x in (m.scores if m else [])}
        qs.append({"number": q.number, "prompt": q.prompt, "max": q.max_marks, "total": m.total if m else 0,
                   "feedback": m.feedback if m else "",
                   "criteria": [{"label": c.label, "max": c.max_marks, "score": sc.get(c.id, 0)} for c in q.criteria]})
    r = grades.script_result([{"approved": bool(by_q.get(q.id) and by_q[q.id].mark and by_q[q.id].mark.approved),
                               "total": by_q[q.id].mark.total if by_q.get(q.id) and by_q[q.id].mark else 0}
                              for q in a.questions], sum(q.max_marks for q in a.questions), a.grade_scale)
    return {"course_code": a.course.code, "course_title": a.course.title, "assessment": a.title,
            "candidate_no": s.candidate_no, "student_name": s.student_name, "questions": qs, **r}


@app.get("/api/scripts/{sid}/report.pdf")
def script_pdf(sid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    s = _get(db, Script, sid)
    return Response(reports.student_report(student_payload(s)), media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="result-{s.candidate_no}.pdf"'})


@app.get("/api/assessments/{aid}/audit")
def audit_log(aid: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    rows = db.scalars(select(AuditLog).where(AuditLog.assessment_id == aid).order_by(AuditLog.at.desc()).limit(200))
    return [{"at": r.at.isoformat(), "actor": r.actor, "action": r.action, "detail": r.detail} for r in rows]


# --------------------------------------------------------------------------- student access (released only)


class StudentIn(BaseModel):
    candidate_no: str
    access_code: str


def _student_script(db: Session, body: StudentIn) -> Script:
    s = db.scalar(select(Script).join(Assessment).where(
        Script.candidate_no == body.candidate_no.strip(),
        Script.access_code == body.access_code.strip().upper(),
        Script.access_code != "",
        Assessment.status == "released"))
    if s is None:
        raise HTTPException(404, "No released result matches that candidate number and access code.")
    return s


@app.post("/api/student/result")
def student_result(body: StudentIn, db: Session = Depends(get_db)):
    return student_payload(_student_script(db, body))


@app.post("/api/student/result.pdf")
def student_result_pdf(body: StudentIn, db: Session = Depends(get_db)):
    s = _student_script(db, body)
    return Response(reports.student_report(student_payload(s)), media_type="application/pdf")


# --------------------------------------------------------------------------- files


@app.get("/files/page/{page_id}/{kind}")
def page_file(page_id: int, kind: str, db: Session = Depends(get_db), user: User = Depends(current_user)):
    p = _get(db, Page, page_id)
    path = p.processed_path if kind == "processed" else p.original_path
    if not path or not Path(path).exists():
        raise HTTPException(404, "File not found")
    return FileResponse(path, headers={"Cache-Control": "private, max-age=3600"})


@app.get("/files/answer/{answer_id}")
def answer_file(answer_id: int, db: Session = Depends(get_db), user: User = Depends(current_user)):
    a = _get(db, Answer, answer_id)
    if not a.crop_path or not Path(a.crop_path).exists():
        raise HTTPException(404, "File not found")
    return FileResponse(a.crop_path, headers={"Cache-Control": "private, no-cache"})

