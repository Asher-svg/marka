"""Grade the sample scripts with a provider and compare against the teacher's
ground-truth marks from the seed (milestone M6: teacher-vs-AI evaluation).

  python -m marka.evaluate --ping              one answer, checks the key works
  python -m marka.evaluate                     all sample answers, report only
  python -m marka.evaluate --apply             also store as the recommendations
  python -m marka.evaluate --provider baseline compare the offline baseline

Nothing here changes teacher-approved marks.
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from .config import settings
from .db import SessionLocal
from .grades import agreement_metrics
from .models import Answer, Script
from .pipeline import grader, run
from .seed import STUDENTS


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--provider", default="claude", choices=["claude", "local", "baseline"])
    ap.add_argument("--ping", action="store_true")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--samples", type=int, default=None)
    args = ap.parse_args()

    if args.provider == "claude" and not grader.has_claude_credentials():
        raise SystemExit("No ANTHROPIC_API_KEY found. Add it to backend/.env and run again.")
    if args.provider == "local" and not grader.local_model_available():
        raise SystemExit("Local model not found. Start Ollama and run: ollama pull " + settings.local_model)
    provider = grader.get_provider(args.provider)
    truth = {s["no"]: s["teacher"] for s in STUDENTS}
    rows, pairs, crit_pairs = [], [], []
    started = time.time()

    with SessionLocal() as db:
        answers = (
            db.query(Answer).join(Script).filter(Script.candidate_no.in_(truth)).order_by(Script.candidate_no).all()
        )
        if args.ping:
            answers = answers[:1]
        for ans in answers:
            cand, qn = ans.script.candidate_no, ans.question.number
            t0 = time.time()
            if args.apply:
                ev = run.grade_answer(db, ans, provider)
                db.commit()  # short transactions so the app can keep writing
                rec_scores, total, conf, review, reasons = ev.scores, ev.total, ev.confidence, ev.needs_review, ev.review_reasons
                summary = ev.summary
            else:
                task = _task(db, ans)
                rec = grader.recommend(task, provider, samples=args.samples)
                rec_scores, total, conf, review, reasons = rec.scores, rec.total, rec.confidence, rec.needs_review, rec.review_reasons
                summary = rec.summary
            want = truth[cand][qn - 1]
            got = [s["score"] for s in rec_scores]
            rows.append(dict(candidate=cand, q=qn, ai=got, teacher=want, ai_total=total, teacher_total=sum(want),
                             confidence=conf, review=review, reasons=reasons, summary=summary,
                             seconds=round(time.time() - t0, 1)))
            pairs.append({"ai": total, "teacher": float(sum(want)), "max": ans.question.max_marks,
                          "flagged": review, "modified": total != sum(want)})
            crit_pairs += [{"ai": a, "teacher": float(b), "max": 0, "flagged": review, "modified": a != b}
                           for a, b in zip(got, want)]
            print(f"{cand} Q{qn}: AI {got} = {total:g} | teacher {want} = {sum(want)} | "
                  f"conf {conf:.2f} {'REVIEW' if review else 'ok'} ({rows[-1]['seconds']}s)", flush=True)
        if args.apply:
            db.commit()

    per_answer = agreement_metrics(pairs)
    per_crit = agreement_metrics(crit_pairs)
    print("\nPer answer:   ", json.dumps(per_answer))
    print("Per criterion:", json.dumps(per_crit))
    out = settings.data_dir / f"evaluation-{provider.name}-{time.strftime('%Y%m%d-%H%M%S')}.json"
    out.write_text(json.dumps({"provider": provider.name, "model": provider.model, "rows": rows,
                               "per_answer": per_answer, "per_criterion": per_crit,
                               "seconds": round(time.time() - started, 1)}, indent=2))
    print(f"Saved {out}")


def _task(db, ans: Answer) -> grader.GradingTask:
    """Same inputs run.grade_answer builds, without writing anything."""
    from .models import Page
    from .pipeline import ocr, retrieval

    q, script = ans.question, ans.script
    page = db.get(Page, ans.page_id) if ans.page_id else None
    lines = [ln for ln in (page.ocr_lines if page else [])
             if ans.region and ans.region[1] - 4 <= ln["box"][1] <= ans.region[3] + 4]
    return grader.GradingTask(
        question=q.prompt,
        reference_answer=q.reference_answer,
        criteria=[{"id": c.id, "label": c.label, "description": c.description, "max": c.max_marks} for c in q.criteria],
        image_path=Path(ans.crop_path) if ans.crop_path else None,
        ocr_text=ans.ocr_text,
        ocr_confidence=ocr.mean_confidence(lines),
        passages=retrieval.search(db, script.assessment.course_id,
                                  f"{q.prompt} {q.reference_answer} {ans.ocr_text}", k=4),
        quality_ok=bool(page and page.quality.get("ok")) or script.readable_confirmed,
    )


if __name__ == "__main__":
    main()
