"""End-to-end processing of one uploaded script:
pages -> preprocessing -> OCR -> question regions -> retrieval -> AI recommendation."""
from __future__ import annotations

import logging
import threading
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import SessionLocal
from ..models import Answer, AuditLog, Evaluation, Mark, Page, Script
from . import ocr, preprocess, retrieval, segment
from .grader import GradingTask, Provider, recommend

log = logging.getLogger(__name__)
_lock = threading.Lock()  # one script at a time keeps memory and API use predictable


def script_dir(script: Script) -> Path:
    return settings.uploads / f"a{script.assessment_id}" / f"s{script.id}"


def prepare_pages(db: Session, script: Script) -> None:
    for page in script.pages:
        src = Path(page.original_path)
        dst = src.with_name(src.stem + "-clean.png")
        quality, (w, h) = preprocess.preprocess(src, dst)
        lines = ocr.read(dst)
        page.processed_path = str(dst)
        page.width, page.height = w, h
        page.quality = quality.dict()
        page.ocr_lines = [ln.dict() for ln in lines]
        page.ocr_text = ocr.join(lines)
        page.ocr_confidence = round(ocr.mean_confidence(lines), 3)
    db.flush()


def build_answers(db: Session, script: Script) -> list[Answer]:
    questions = script.assessment.questions
    pages = [{"width": p.width, "height": p.height, "lines": p.ocr_lines} for p in script.pages]
    if not pages:
        raise ValueError("Script has no pages")
    regions = segment.segment(pages, [{"number": q.number, "page_hint": q.page_hint} for q in questions])
    existing = {a.question_id: a for a in script.answers}
    out = []
    for q, region in zip(questions, regions):
        page = script.pages[region.page_index]
        a = existing.get(q.id) or Answer(script_id=script.id, question_id=q.id)
        if a.id is None:
            db.add(a)
        a.page_id = page.id
        a.region = region.box
        crop = Path(page.processed_path).with_name(f"q{q.number}-crop.png")
        preprocess.crop(Path(page.processed_path), region.box, crop)
        a.crop_path = str(crop)
        x0, y0, x1, y1 = region.box
        inside = [ln for ln in page.ocr_lines if ln["box"][1] >= y0 - 4 and ln["box"][3] <= y1 + 4]
        a.ocr_text = ocr.join(inside)
        out.append(a)
    db.flush()
    return out


def grade_answer(db: Session, answer: Answer, provider: Provider | None = None) -> Evaluation:
    q = answer.question
    page = db.get(Page, answer.page_id) if answer.page_id else None
    script = answer.script
    lines = [ln for ln in (page.ocr_lines if page else [])
             if answer.region and answer.region[1] - 4 <= ln["box"][1] <= answer.region[3] + 4]
    passages = retrieval.search(
        db, script.assessment.course_id, f"{q.prompt} {q.reference_answer} {answer.ocr_text}", k=4
    )
    task = GradingTask(
        question=q.prompt,
        reference_answer=q.reference_answer,
        criteria=[{"id": c.id, "label": c.label, "description": c.description, "max": c.max_marks}
                  for c in q.criteria],
        image_path=Path(answer.crop_path) if answer.crop_path else None,
        ocr_text=answer.ocr_text,
        ocr_confidence=ocr.mean_confidence(lines),
        passages=passages,
        quality_ok=bool(page and page.quality.get("ok")) or script.readable_confirmed,
    )
    rec = recommend(task, provider)
    ev = answer.evaluation or Evaluation(answer_id=answer.id)
    ev.provider, ev.model = rec.provider, rec.model
    ev.scores, ev.total = rec.scores, rec.total
    ev.transcription, ev.summary, ev.feedback = rec.transcription, rec.summary, rec.feedback
    ev.confidence, ev.flags, ev.signals = rec.confidence, rec.flags, rec.signals
    ev.needs_review, ev.review_reasons = rec.needs_review, rec.review_reasons
    ev.sources = [{k: p[k] for k in ("chunk_id", "source", "page", "score", "text")} for p in passages]
    if answer.evaluation is None:
        db.add(ev)
        answer.evaluation = ev
    # Pre-fill an unapproved teacher mark from the recommendation.
    if answer.mark is None or not answer.mark.approved:
        m = answer.mark or Mark(answer_id=answer.id)
        m.scores = [{"criterion_id": s["criterion_id"], "score": s["score"]} for s in rec.scores]
        m.total = rec.total
        m.feedback = rec.feedback
        m.approved = False
        m.modified_from_ai = False
        if answer.mark is None:
            db.add(m)
            answer.mark = m
    db.flush()
    return ev


def process_script(script_id: int, provider: Provider | None = None, regrade_only: bool = False) -> None:
    with _lock, SessionLocal() as db:
        script = db.get(Script, script_id)
        if script is None:
            return
        try:
            script.status, script.error = "processing", ""
            db.commit()
            if not regrade_only:
                prepare_pages(db, script)
                answers = build_answers(db, script)
                db.commit()
            else:
                answers = list(script.answers)
            # Commit per answer: model calls can take minutes, and teachers
            # must be able to save marks meanwhile (SQLite has one writer).
            for a in answers:
                grade_answer(db, a, provider)
                db.commit()
            script.status = "graded"
            db.add(AuditLog(actor="system", action="script.graded", assessment_id=script.assessment_id,
                            detail=f"Candidate {script.candidate_no}: {len(answers)} answers recommended"))
            db.commit()
        except Exception as exc:
            log.exception("processing failed for script %s", script_id)
            db.rollback()
            script = db.get(Script, script_id)
            script.status, script.error = "failed", str(exc)[:500]
            db.commit()


def process_in_background(script_ids: list[int], regrade_only: bool = False) -> None:
    def work():
        for sid in script_ids:
            process_script(sid, regrade_only=regrade_only)

    threading.Thread(target=work, daemon=True).start()


def pending_scripts(db: Session) -> list[int]:
    return list(db.scalars(select(Script.id).where(Script.status.in_(["uploaded", "processing"]))))
