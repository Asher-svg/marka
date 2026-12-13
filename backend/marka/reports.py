"""Printable reports (ReportLab) and CSV export, built only from approved marks."""
from __future__ import annotations

import csv
import io
from datetime import datetime

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

INK = colors.HexColor("#1d1d1f")
RED = colors.HexColor("#c8202f")
LINE = colors.HexColor("#d2d2d7")
SOFT = colors.HexColor("#f5f5f7")

_styles = getSampleStyleSheet()
H1 = ParagraphStyle("h1", parent=_styles["Title"], fontName="Helvetica-Bold", fontSize=20, textColor=INK, alignment=0, spaceAfter=4)
H2 = ParagraphStyle("h2", parent=_styles["Heading2"], fontName="Helvetica-Bold", fontSize=13, textColor=INK, spaceBefore=10)
BODY = ParagraphStyle("b", parent=_styles["BodyText"], fontName="Helvetica", fontSize=10, leading=14, textColor=INK)
SMALL = ParagraphStyle("s", parent=BODY, fontSize=8.5, textColor=colors.HexColor("#6e6e73"))


def _table(rows: list[list], widths: list[float]) -> Table:
    t = Table(rows, colWidths=widths, repeatRows=1)
    t.setStyle(TableStyle([
        ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 9),
        ("FONT", (0, 1), (-1, -1), "Helvetica", 9),
        ("TEXTCOLOR", (0, 0), (-1, -1), INK),
        ("BACKGROUND", (0, 0), (-1, 0), SOFT),
        ("LINEBELOW", (0, 0), (-1, -1), 0.4, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    return t


def _doc(buf: io.BytesIO, title: str) -> SimpleDocTemplate:
    return SimpleDocTemplate(buf, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                             topMargin=16 * mm, bottomMargin=16 * mm, title=title, author="Marka")


def class_report(summary: dict) -> bytes:
    """summary: output of api.results_payload()"""
    buf = io.BytesIO()
    a = summary["assessment"]
    story = [
        Paragraph(f'{a["course_code"]} · {a["title"]}', H1),
        Paragraph(f'Class results · generated {datetime.now():%d %b %Y %H:%M} · status: {a["status"]}', SMALL),
        Spacer(1, 8),
    ]
    st = summary["stats"]
    story.append(_table(
        [["Scripts", "Complete", "Mean", "Median", "Std dev", "Lowest", "Highest"],
         [st["count"], summary["complete"], st["mean"], st["median"], st["stdev"], st["min"], st["max"]]],
        [24 * mm] * 7,
    ))
    story.append(Paragraph("Mark sheet", H2))
    qs = summary["questions"]
    head = ["Candidate", "Name"] + [f'Q{q["number"]} /{q["max"]:g}' for q in qs] + ["Total", "%", "Grade"]
    rows = [head]
    for s in summary["scripts"]:
        rows.append([s["candidate_no"], s["student_name"]]
                    + [("-" if v is None else f"{v:g}") for v in s["question_totals"]]
                    + [f'{s["total"]:g}', f'{s["percent"]:g}', s["grade"] or "pending"])
    free = 174 - 22 - 40 - 16 - 14 - 18
    story.append(_table(rows, [22 * mm, 40 * mm] + [free / max(1, len(qs)) * mm] * len(qs) + [16 * mm, 14 * mm, 18 * mm]))
    if summary.get("distribution"):
        story.append(Paragraph("Grade distribution", H2))
        dist = summary["distribution"]
        story.append(_table([list(dist.keys()), list(dist.values())], [174 / max(1, len(dist)) * mm] * len(dist)))
    ag = summary.get("agreement") or {}
    if ag.get("answers"):
        story.append(Paragraph("AI recommendation vs teacher decision", H2))
        story.append(_table(
            [["Answers", "Mean abs. diff", "Exact", "Within 1", "Pearson r", "QWK", "Sent to review"],
             [ag["answers"], ag["mae"], f'{ag["exact"]:.0%}', f'{ag["within_one"]:.0%}',
              ag["pearson"] if ag["pearson"] is not None else "-", ag["qwk"] if ag["qwk"] is not None else "-",
              f'{ag["routed_to_review"]:.0%}']],
            [24 * mm] * 7,
        ))
    story.append(Spacer(1, 10))
    story.append(Paragraph("Only teacher-approved marks are included. AI recommendations are advisory.", SMALL))
    _doc(buf, "Class results").build(story)
    return buf.getvalue()


def student_report(data: dict) -> bytes:
    buf = io.BytesIO()
    story = [
        Paragraph(f'{data["course_code"]} · {data["assessment"]}', H1),
        Paragraph(f'Candidate {data["candidate_no"]} · {data["student_name"]}', BODY),
        Spacer(1, 6),
        Paragraph(f'<b>Total {data["total"]:g} / {data["max"]:g}</b> · {data["percent"]:g}% · Grade {data["grade"]}', BODY),
    ]
    for q in data["questions"]:
        story.append(Paragraph(f'Question {q["number"]} · {q["total"]:g} / {q["max"]:g}', H2))
        story.append(Paragraph(q["prompt"], SMALL))
        story.append(Spacer(1, 4))
        story.append(_table([["Criterion", "Marks"]] + [[c["label"], f'{c["score"]:g} / {c["max"]:g}'] for c in q["criteria"]],
                            [140 * mm, 34 * mm]))
        if q["feedback"]:
            story.append(Spacer(1, 4))
            story.append(Paragraph(f'<b>Feedback:</b> {q["feedback"]}', BODY))
    _doc(buf, "Result").build(story)
    return buf.getvalue()


def csv_export(summary: dict) -> str:
    out = io.StringIO()
    w = csv.writer(out)
    qs = summary["questions"]
    w.writerow(["candidate_no", "student_name"] + [f'q{q["number"]}' for q in qs] + ["total", "max", "percent", "grade", "complete"])
    for s in summary["scripts"]:
        w.writerow([s["candidate_no"], s["student_name"]] + ["" if v is None else v for v in s["question_totals"]]
                   + [s["total"], s["max"], s["percent"], s["grade"], s["complete"]])
    return out.getvalue()
