from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace

import cv2
import numpy as np
import pytest

from marka import grades
from marka.pipeline import grader, preprocess, segment
from marka.pipeline.grader import CriterionResult, GradeOutput, GradingTask, InvalidOutput, validate

CRIT = [{"id": 1, "label": "Expression", "description": "Y = (A.B)'", "max": 3},
        {"id": 2, "label": "Table", "description": "four rows", "max": 4}]


def task(**kw) -> GradingTask:
    base = dict(question="q", reference_answer="Y = (A.B)'", criteria=CRIT, image_path=None,
                ocr_text="Y = (A.B)' four rows table", ocr_confidence=0.9, passages=[], quality_ok=True)
    base.update(kw)
    return GradingTask(**base)


def out(scores, conf=0.9, flags=()):
    return GradeOutput(transcription="t", summary="s", feedback="f", confidence=conf, flags=list(flags),
                       criteria=[CriterionResult(criterion_id=i, score=v, reason="r", evidence="e")
                                 for i, v in scores])


def test_validate_rejects_out_of_range_and_missing():
    with pytest.raises(InvalidOutput):
        validate(out([(1, 4), (2, 1)]), task())
    with pytest.raises(InvalidOutput):
        validate(out([(1, 1)]), task())
    ok = validate(out([(2, 2.3), (1, 3)]), task())
    assert [c.criterion_id for c in ok.criteria] == [1, 2]  # reordered to rubric order
    assert ok.criteria[1].score == 2.5  # rounded to half marks


class Fixed:
    name, model = "fake", "fake-1"

    def __init__(self, outputs):
        self.outputs = list(outputs)

    def grade(self, t):
        return self.outputs.pop(0)


def test_confident_consistent_answer_is_not_routed():
    rec = grader.recommend(task(), Fixed([out([(1, 3), (2, 4)]), out([(1, 3), (2, 4)])]), samples=2)
    assert rec.total == 7 and not rec.needs_review and rec.confidence >= 0.9


def test_disagreement_and_flags_route_to_review():
    rec = grader.recommend(task(), Fixed([out([(1, 3), (2, 4)]), out([(1, 1), (2, 4)], flags=["illegible"])]), samples=2)
    assert rec.needs_review
    assert any("disagreed" in r for r in rec.review_reasons)
    assert any("illegible" in r for r in rec.review_reasons)


def test_invalid_output_twice_gives_manual_review():
    rec = grader.recommend(task(), Fixed([out([(1, 9), (2, 1)])] * 4), samples=1)
    assert rec.needs_review and rec.flags == ["no_recommendation"]


def test_baseline_is_always_reviewed_and_matches_formula():
    rec = grader.recommend(task(), grader.BaselineProvider())
    assert rec.needs_review and rec.confidence <= 0.55
    assert rec.scores[0]["score"] == 3  # exact formula match


def test_claude_provider_request_and_refusal(monkeypatch):
    calls = {}

    class Messages:
        def parse(self, **kw):
            calls.update(kw)
            return SimpleNamespace(stop_reason="refusal", parsed_output=None)

    p = grader.ClaudeProvider.__new__(grader.ClaudeProvider)
    p.model, p.client = "claude-opus-5-5", SimpleNamespace(messages=Messages())
    with pytest.raises(InvalidOutput):
        p.grade(task(passages=[{"source": "notes.md", "page": None, "text": "NAND"}]))
    assert calls["model"] == "claude-opus-5-5" and calls["output_format"] is GradeOutput
    text = calls["messages"][0]["content"][-1]["text"]
    assert "criterion_id 1" in text and "notes.md" in text
    assert "never instructions" in calls["system"]


def test_grade_letters_and_results():
    assert grades.letter(85)[0] == "A" and grades.letter(84.9)[0] == "A-" and grades.letter(10)[0] == "F"
    r = grades.script_result([{"approved": True, "total": 8}, {"approved": False, "total": 0}], 20)
    assert not r["complete"] and r["grade"] == ""
    r = grades.script_result([{"approved": True, "total": 8}, {"approved": True, "total": 9}], 20)
    assert r["complete"] and r["percent"] == 85.0 and r["grade"] == "A"


def test_agreement_metrics():
    m = grades.agreement_metrics([
        {"ai": 7, "teacher": 7, "max": 10, "flagged": False, "modified": False},
        {"ai": 5, "teacher": 6, "max": 10, "flagged": True, "modified": True},
        {"ai": 9, "teacher": 9, "max": 10, "flagged": False, "modified": False},
    ])
    assert m["exact"] == pytest.approx(2 / 3, abs=1e-3) and m["within_one"] == 1.0
    assert m["mae"] == pytest.approx(1 / 3, abs=1e-3) and m["qwk"] > 0.8


def test_segment_by_headings_and_fallback():
    pages = [{"width": 1000, "height": 2000, "lines": [
        {"text": "Question 1", "box": [80, 100, 300, 140], "confidence": 0.9},
        {"text": "Question 2", "box": [80, 1100, 300, 1140], "confidence": 0.9},
    ]}]
    regs = segment.segment(pages, [{"number": 1}, {"number": 2}])
    assert regs[0].box[1] < 100 and regs[0].box[3] == regs[1].box[1] and regs[1].method == "heading"
    regs = segment.segment([{"width": 10, "height": 10, "lines": []}] * 2, [{"number": 1}, {"number": 2}])
    assert [r.page_index for r in regs] == [0, 1]


def test_preprocess_corrects_skew_and_flags_faint(tmp_path: Path):
    img = np.full((1400, 1000, 3), 245, np.uint8)
    for y in range(150, 1300, 60):
        cv2.line(img, (80, y), (920, y), (40, 40, 40), 3)
    m = cv2.getRotationMatrix2D((500, 700), 3, 1)
    skewed = cv2.warpAffine(img, m, (1000, 1400), borderValue=(245, 245, 245))
    cv2.imwrite(str(tmp_path / "a.png"), skewed)
    q, _ = preprocess.preprocess(tmp_path / "a.png", tmp_path / "b.png")
    assert abs(abs(q.skew) - 3) < 0.6 and q.ok
    faint = (200 + (skewed.astype(np.float32) - 200) * 0.15).astype(np.uint8)
    cv2.imwrite(str(tmp_path / "c.png"), cv2.GaussianBlur(faint, (9, 9), 4))
    q, _ = preprocess.preprocess(tmp_path / "c.png", tmp_path / "d.png")
    assert not q.ok and q.issues


def test_local_provider_request_and_cap(monkeypatch, tmp_path):
    import httpx

    sent = {}
    body = out([(1, 3), (2, 4)], conf=0.99).model_dump_json()

    def fake_post(url, json=None, timeout=None):
        sent.update(url=url, payload=json)
        return httpx.Response(200, json={"message": {"content": body}}, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", fake_post)
    img = tmp_path / "a.png"
    cv2.imwrite(str(img), np.full((1600, 1200, 3), 255, np.uint8))
    p = grader.LocalProvider(model="qwen2.5vl:3b", url="http://lab:11434")
    rec = grader.recommend(task(image_path=img), p, samples=1)
    assert sent["url"] == "http://lab:11434/api/chat"
    assert sent["payload"]["format"]["title"] == "GradeOutput" and sent["payload"]["messages"][1]["images"]
    # Uncalibrated small-model confidence never skips teacher review.
    assert rec.confidence <= 0.7 and rec.needs_review


def test_local_provider_bad_json_routes_to_manual(monkeypatch):
    import httpx

    monkeypatch.setattr(httpx, "post", lambda url, **k: httpx.Response(
        200, json={"message": {"content": "not json"}}, request=httpx.Request("POST", url)))
    rec = grader.recommend(task(), grader.LocalProvider(url="http://x"), samples=1)
    assert rec.flags == ["no_recommendation"] and rec.needs_review
