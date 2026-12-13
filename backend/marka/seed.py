"""Sample workspace: one course, one assessment, course notes and six synthetic
handwritten scripts rendered as real scan images (skew, noise, a low-contrast
page and a phone photo on a desk). The images then go through the genuine
pipeline, so the demo exercises preprocessing, OCR, retrieval and grading.

Run:  python -m marka.seed            (adds the sample if the DB is empty)
      python -m marka.seed --reset    (wipes the data directory first)
"""
from __future__ import annotations

import argparse
import random
import shutil
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .auth import hash_password
from .config import settings
from .db import SessionLocal, init_db
from .models import Assessment, AuditLog, Course, Criterion, Material, Page, Question, Script, User
from .pipeline import retrieval
from .pipeline.run import process_script

FONTS = {
    "bradley": "/System/Library/Fonts/Supplemental/Bradley Hand Bold.ttf",
    "noteworthy": "/System/Library/Fonts/Noteworthy.ttc",
    "chalk": "/System/Library/Fonts/Supplemental/Chalkboard.ttc",
    "marker": "/System/Library/Fonts/MarkerFelt.ttc",
}
W, H = 1240, 1754
INK = (28, 36, 92)

TEACHER = {"email": "teacher@marka.test", "name": "Dr. Amanullah Yasin", "password": "marka-demo"}

NOTES = """# CS-203 Digital Logic Design: Unit 2 notes

## Universal gates
A NAND gate outputs the complement of AND: Y = (A.B)' which is NOT (A AND B). Its truth table is
A=0 B=0 gives Y=1; A=0 B=1 gives Y=1; A=1 B=0 gives Y=1; A=1 B=1 gives Y=0. The output is low only when every
input is high. The symbol is the AND shape followed by a small inversion bubble at the output. Inputs are
labelled A and B and the output Y. Forgetting the bubble draws an AND gate, which is a different function.

A NOR gate outputs Y = (A+B)'. NAND and NOR are universal: any Boolean function can be built from either.

## De Morgan's theorems
(A.B)' = A' + B' and (A+B)' = A'.B'. A NAND gate is therefore equivalent to an OR gate with inverted inputs.

## Karnaugh maps
A three-variable K-map has eight cells ordered in Gray code (00, 01, 11, 10) so adjacent cells differ by one bit.
Group adjacent 1s in rectangles of 1, 2, 4 or 8 cells; groups may wrap around the edges. Use the largest
possible groups and the fewest groups. Each group of four removes two variables; a pair removes one.

Worked example: F(A,B,C) = sum of minterms m(0,2,4,5,6). The four cells where C = 0 (m0, m2, m4, m6) form a
quad that wraps around the map, giving C'. The pair m4 and m5 has A = 1 and B = 0, giving AB'. The minimal
sum of products is F = C' + AB'. Show the map, circle each group, and write the term for each group.

## Marking conventions used in this course
Show working. A correct final expression without a map earns partial credit only. State the term each group
produces. Use ' or an overbar for complement consistently.
"""

QUESTIONS = [
    {
        "prompt": "Write the Boolean expression, the truth table and the gate diagram for a two-input NAND gate.",
        "reference": "Y = (A.B)' i.e. NOT (A AND B). Truth table: 00 -> 1, 01 -> 1, 10 -> 1, 11 -> 0. "
        "Diagram: AND gate shape with an inversion bubble at the output, inputs A and B, output Y.",
        "criteria": [
            ("Boolean expression", "States Y = (A.B)' including the output inversion (NOT / complement).", 3),
            ("Truth table", "All four input combinations with correct outputs; output is 0 only for A=1, B=1.", 4),
            ("Gate diagram", "AND gate shape with inversion bubble at the output; inputs A, B and output Y labelled.", 3),
        ],
    },
    {
        "prompt": "Use a Karnaugh map to simplify F(A,B,C) = Σm(0,2,4,5,6). Show your groups.",
        "reference": "Quad of C = 0 cells m0, m2, m4, m6 (wraps around) gives C'. Pair m4, m5 gives AB'. "
        "Minimal sum of products F = C' + AB'.",
        "criteria": [
            ("Grouping", "Valid adjacent groups: the wrap-around quad m0 m2 m4 m6 and the pair m4 m5.", 4),
            ("Simplified expression", "Minimal sum of products F = C' + AB'.", 4),
            ("Working and notation", "Map drawn with Gray-code order, groups circled and each group's term stated.", 2),
        ],
    },
]

# Each student: what they wrote, how the page was captured, and the marks an
# experienced teacher gave (used as ground truth for the agreement metrics).
STUDENTS = [
    dict(no="021", name="Ayesha Khan", font="bradley", capture="scan", teacher=[[3, 4, 1], [4, 4, 2]],
         q1=dict(expr="Y = (A . B)'  = NOT (A AND B)", table=[1, 1, 1, 0], bubble=False,
                 note="AND gate, output Y"),
         q2=dict(groups=["quad", "pair"], expr="F = C' + AB'", note="quad m0 m2 m4 m6 gives C', pair m4 m5 gives AB'")),
    dict(no="028", name="Hamza Ali", font="noteworthy", capture="faint", teacher=[[3, 4, 3], [2, 1, 1]],
         q1=dict(expr="Y = (A . B)'  complement of AND", table=[1, 1, 1, 0], bubble=True,
                 note="NAND: AND shape + inversion bubble"),
         q2=dict(groups=["quad"], expr="F = C' + A", note="quad gives C'")),
    dict(no="034", name="Sara Ahmed", font="chalk", capture="scan", teacher=[[1, 3, 3], [4, 4, 2]],
         q1=dict(expr="Y = A . B", table=[1, 1, 1, 1], bubble=True, note="NAND gate with bubble at output"),
         q2=dict(groups=["quad", "pair"], expr="F = C' + AB'", note="quad m0 m2 m4 m6 = C' ; pair m4 m5 = AB'")),
    dict(no="041", name="Bilal Hassan", font="marker", capture="scan", teacher=[[3, 4, 3], [4, 4, 2]],
         q1=dict(expr="Y = (A . B)'  = NOT (A AND B)", table=[1, 1, 1, 0], bubble=True,
                 note="NAND = AND + inversion bubble, output Y"),
         q2=dict(groups=["quad", "pair"], expr="F = C' + AB'", note="wrap-around quad gives C', pair m4 m5 gives AB'")),
    dict(no="052", name="Noor Fatima", font="bradley", capture="photo", teacher=[[3, 4, 3], [4, 3, 1]],
         q1=dict(expr="Y = (A . B)'  NOT of AND", table=[1, 1, 1, 0], bubble=True,
                 note="AND shape with inversion bubble, output Y"),
         q2=dict(groups=["quad", "pair"], expr="F = C' + AB'", note="")),
    dict(no="063", name="Zain Malik", font="noteworthy", capture="single", teacher=[[2, 2, 1], [1, 1, 1]],
         q1=dict(expr="Y = A + B", table=[0, 1, 1, 1], bubble=False, note="gate"),
         q2=dict(groups=["pair"], expr="F = AB", note="")),
]


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    path = FONTS.get(name, "")
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default(size)


class Pen:
    def __init__(self, d: ImageDraw.ImageDraw, f: str, rng: random.Random):
        self.d, self.f, self.rng = d, f, rng

    def text(self, xy, s, size=44):
        x, y = xy
        self.d.text((x + self.rng.randint(-4, 4), y + self.rng.randint(-3, 3)), s, font=font(self.f, size), fill=INK)

    def line(self, a, b, w=4):
        j = lambda p: (p[0] + self.rng.randint(-2, 2), p[1] + self.rng.randint(-2, 2))
        self.d.line([j(a), j(b)], fill=INK, width=w)


def draw_q1(pen: Pen, top: int, spec: dict) -> int:
    pen.text((90, top), "Question 1", 56)
    pen.text((110, top + 100), "Boolean expression:", 40)
    pen.text((150, top + 160), spec["expr"], 48)
    pen.text((110, top + 260), "Truth table:", 40)
    x0, y0, cw, rh = 170, top + 330, 120, 62
    for r in range(6):
        pen.line((x0, y0 + r * rh), (x0 + 3 * cw, y0 + r * rh), 3)
    for c in range(4):
        pen.line((x0 + c * cw, y0), (x0 + c * cw, y0 + 5 * rh), 3)
    for c, h in enumerate("ABY"):
        pen.text((x0 + c * cw + 45, y0 + 8), h, 40)
    for r, (a, b) in enumerate([(0, 0), (0, 1), (1, 0), (1, 1)]):
        for c, v in enumerate((a, b, spec["table"][r])):
            pen.text((x0 + c * cw + 45, y0 + (r + 1) * rh + 8), str(v), 40)
    gy = y0 + 5 * rh + 70
    pen.text((110, gy), "Gate diagram:", 40)
    gx, gy2 = 330, gy + 90
    pen.line((gx - 130, gy2 + 35), (gx, gy2 + 35))
    pen.line((gx - 130, gy2 + 115), (gx, gy2 + 115))
    pen.text((gx - 170, gy2 + 10), "A", 40)
    pen.text((gx - 170, gy2 + 90), "B", 40)
    pen.line((gx, gy2), (gx, gy2 + 150))
    pen.line((gx, gy2), (gx + 70, gy2))
    pen.line((gx, gy2 + 150), (gx + 70, gy2 + 150))
    pen.d.arc((gx - 5, gy2, gx + 145, gy2 + 150), -90, 90, fill=INK, width=4)
    end = gx + 145
    if spec["bubble"]:
        pen.d.ellipse((end, gy2 + 62, end + 26, gy2 + 88), outline=INK, width=4)
        end += 26
    pen.line((end, gy2 + 75), (end + 110, gy2 + 75))
    pen.text((end + 125, gy2 + 50), "Y", 40)
    if spec["note"]:
        pen.text((gx + 420, gy2 + 40), spec["note"][:28], 34)
        if len(spec["note"]) > 28:
            pen.text((gx + 420, gy2 + 90), spec["note"][28:60], 34)
    return gy2 + 230


def draw_q2(pen: Pen, top: int, spec: dict) -> int:
    pen.text((90, top), "Question 2", 56)
    pen.text((110, top + 95), "F(A,B,C) = Σm(0,2,4,5,6)", 42)
    x0, y0, cw, rh = 330, top + 250, 130, 90
    for i, h in enumerate(["00", "01", "11", "10"]):
        pen.text((x0 + i * cw + 35, y0 - 60), h, 36)
    pen.text((x0 - 110, y0 - 60), "A\\BC", 30)
    for r, h in enumerate(["0", "1"]):
        pen.text((x0 - 60, y0 + r * rh + 20), h, 38)
    for r in range(3):
        pen.line((x0, y0 + r * rh), (x0 + 4 * cw, y0 + r * rh), 3)
    for c in range(5):
        pen.line((x0 + c * cw, y0), (x0 + c * cw, y0 + 2 * rh), 3)
    ones = {(0, 0), (0, 3), (1, 0), (1, 1), (1, 3)}  # m0 m2 m4 m5 m6 in Gray order
    for r in range(2):
        for c in range(4):
            pen.text((x0 + c * cw + 52, y0 + r * rh + 18), "1" if (r, c) in ones else "0", 40)
    if "quad" in spec["groups"]:
        pen.d.rounded_rectangle((x0 + 12, y0 + 8, x0 + cw - 12, y0 + 2 * rh - 8), 30, outline=INK, width=4)
        pen.d.rounded_rectangle((x0 + 3 * cw + 12, y0 + 8, x0 + 4 * cw - 12, y0 + 2 * rh - 8), 30, outline=INK, width=4)
    if "pair" in spec["groups"]:
        pen.d.rounded_rectangle((x0 + 20, y0 + rh + 16, x0 + 2 * cw - 20, y0 + 2 * rh - 14), 26, outline=INK, width=3)
    y = y0 + 2 * rh + 70
    if spec["note"]:
        pen.text((110, y), spec["note"], 34)
        y += 70
    pen.text((110, y), "Simplified:", 40)
    pen.text((140, y + 70), spec["expr"], 52)
    return y + 180


def blank(rng: random.Random) -> Image.Image:
    img = Image.new("RGB", (W, H), (250, 249, 244))
    d = ImageDraw.Draw(img)
    for y in range(180, H, 62):  # faint ruled lines
        d.line([(60, y), (W - 60, y)], fill=(214, 222, 236), width=2)
    d.line([(70, 0), (70, H)], fill=(238, 190, 190), width=2)
    return img


def header(pen: Pen, cand: str) -> None:
    pen.d.text((W - 430, 40), f"CS-203  Midterm   Candidate {cand}", font=font("chalk", 30), fill=(60, 60, 60))


def degrade(img: Image.Image, capture: str, rng: random.Random) -> Image.Image:
    img = img.rotate(rng.uniform(-2.6, 2.6), resample=Image.BICUBIC, fillcolor=(250, 249, 244), expand=False)
    arr = np.asarray(img).astype(np.float32)
    arr += np.random.default_rng(rng.randint(0, 9999)).normal(0, 6, arr.shape)
    if capture == "faint":
        arr = 150 + (arr - 150) * 0.22  # washed-out photocopy
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    out = Image.fromarray(arr).filter(ImageFilter.GaussianBlur(0.6 if capture != "faint" else 1.4))
    if capture == "photo":
        desk = np.zeros((2100, 1700, 3), np.uint8)
        desk[:] = (62, 84, 112)
        desk = cv2.add(desk, np.random.default_rng(1).integers(0, 25, desk.shape, dtype=np.uint8))
        src = np.float32([[0, 0], [W, 0], [W, H], [0, H]])
        dst = np.float32([[180, 140], [1530, 210], [1580, 1960], [120, 1890]])
        page = cv2.cvtColor(np.asarray(out), cv2.COLOR_RGB2BGR)
        warped = cv2.warpPerspective(page, cv2.getPerspectiveTransform(src, dst), (1700, 2100))
        mask = cv2.warpPerspective(np.full((H, W), 255, np.uint8), cv2.getPerspectiveTransform(src, dst), (1700, 2100))
        desk[mask > 0] = warped[mask > 0]
        out = Image.fromarray(cv2.cvtColor(desk, cv2.COLOR_BGR2RGB))
    return out


def render_script(st: dict, folder: Path, seed: int) -> list[Path]:
    rng = random.Random(seed)
    folder.mkdir(parents=True, exist_ok=True)
    pages = []
    if st["capture"] == "single":
        img = blank(rng)
        pen = Pen(ImageDraw.Draw(img), st["font"], rng)
        header(pen, st["no"])
        y = draw_q1(pen, 120, st["q1"])
        draw_q2(pen, y + 10, st["q2"])
        pages.append(img)
    else:
        for draw in (draw_q1, draw_q2):
            img = blank(rng)
            pen = Pen(ImageDraw.Draw(img), st["font"], rng)
            header(pen, st["no"])
            draw(pen, 140, st["q1"] if draw is draw_q1 else st["q2"])
            pages.append(img)
    paths = []
    for i, img in enumerate(pages):
        p = folder / f"scan-{st['no']}-p{i + 1}.jpg"
        degrade(img, st["capture"], rng).save(p, quality=88)
        paths.append(p)
    return paths


def build(reset: bool = False, verbose: bool = True) -> None:
    if reset:
        from .db import engine

        engine.dispose()
        shutil.rmtree(settings.data_dir, ignore_errors=True)
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        settings.uploads.mkdir(parents=True, exist_ok=True)
    init_db()
    with SessionLocal() as db:
        if db.query(User).count():
            if verbose:
                print("Database already has data; use --reset to rebuild the sample.")
            return
        db.add(User(email=TEACHER["email"], name=TEACHER["name"], password_hash=hash_password(TEACHER["password"])))
        course = Course(code="CS-203", title="Digital Logic Design")
        db.add(course)
        db.flush()
        notes = settings.uploads / f"course{course.id}" / "dld-unit2-notes.md"
        notes.parent.mkdir(parents=True, exist_ok=True)
        notes.write_text(NOTES)
        m = Material(course_id=course.id, filename=notes.name, path=str(notes), size=notes.stat().st_size)
        db.add(m)
        db.flush()
        retrieval.index_material(db, m)
        a = Assessment(course_id=course.id, title="Midterm examination", status="grading")
        db.add(a)
        db.flush()
        for i, q in enumerate(QUESTIONS):
            question = Question(assessment_id=a.id, number=i + 1, prompt=q["prompt"], reference_answer=q["reference"])
            question.criteria = [Criterion(position=j, label=l, description=d, max_marks=mx)
                                 for j, (l, d, mx) in enumerate(q["criteria"])]
            db.add(question)
        db.flush()
        ids = []
        for k, st in enumerate(STUDENTS):
            s = Script(assessment_id=a.id, candidate_no=st["no"], student_name=st["name"])
            db.add(s)
            db.flush()
            folder = settings.uploads / f"a{a.id}" / f"s{s.id}"
            for n, p in enumerate(render_script(st, folder, 100 + k)):
                s.pages.append(Page(number=n + 1, original_path=str(p)))
            ids.append((s.id, st))
        db.add(AuditLog(actor="system", action="sample.created", assessment_id=a.id,
                        detail="Sample course, rubric and six synthetic scripts created"))
        db.commit()
        aid = a.id

    for sid, st in ids:
        if verbose:
            print(f"processing candidate {st['no']} ...", flush=True)
        process_script(sid)

    # Three scripts already reviewed by the teacher, so results and the
    # AI-vs-teacher comparison have data from the first launch.
    with SessionLocal() as db:
        for sid, st in ids[3:]:
            s = db.get(Script, sid)
            for ans in s.answers:
                truth = st["teacher"][ans.question.number - 1]
                m = ans.mark
                m.scores = [{"criterion_id": c.id, "score": float(v)} for c, v in zip(ans.question.criteria, truth)]
                m.total = float(sum(truth))
                ai = {x["criterion_id"]: x["score"] for x in ans.evaluation.scores}
                m.modified_from_ai = any(ai.get(x["criterion_id"]) != x["score"] for x in m.scores)
                m.feedback = m.feedback or "Clear, well-structured work."
                m.approved, m.approved_by, m.approved_at = True, TEACHER["name"], datetime.now(timezone.utc)
            if not all(p.quality.get("ok") for p in s.pages):
                s.readable_confirmed = True
        db.add(AuditLog(actor=TEACHER["name"], action="mark.approved", assessment_id=aid,
                        detail="Candidates 041, 052 and 063 reviewed"))
        db.commit()
    if verbose:
        print(f"Sample ready. Sign in as {TEACHER['email']} / {TEACHER['password']}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--reset", action="store_true")
    build(ap.parse_args().reset)
