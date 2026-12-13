"""Question-region organisation: decide which part of which page answers
which question, using OCR headings first and page hints as a fallback."""
from __future__ import annotations

import re
from dataclasses import dataclass

HEADING = re.compile(r"^\s*(?:q|ques(?:tion)?)\s*[.:#-]?\s*(\d{1,2})\b", re.I)


@dataclass
class Region:
    question_number: int
    page_index: int  # 0-based into the script's pages
    box: list[int]  # x0, y0, x1, y1
    method: str  # "heading" | "page-hint" | "page-order" | "whole-page"


def find_headings(pages: list[dict]) -> list[tuple[int, int, int]]:
    """Return (question_number, page_index, y_top) for each heading seen."""
    found: dict[int, tuple[int, int, int]] = {}
    for pi, page in enumerate(pages):
        for ln in page["lines"]:
            m = HEADING.match(ln["text"])
            # Headings sit near the left margin; ignore "q1" mid-sentence.
            if m and ln["box"][0] < page["width"] * 0.35:
                n = int(m.group(1))
                found.setdefault(n, (n, pi, max(0, ln["box"][1] - 12)))
    return sorted(found.values(), key=lambda t: (t[1], t[2]))


def segment(pages: list[dict], questions: list[dict]) -> list[Region]:
    """pages: [{width, height, lines}], questions: [{number, page_hint}]"""
    heads = find_headings(pages)
    by_num = {n: (pi, y) for n, pi, y in heads}
    regions: list[Region] = []
    for qi, q in enumerate(questions):
        n = q["number"]
        if n in by_num:
            pi, y0 = by_num[n]
            # Region ends at the next heading on the same page, else page bottom.
            later = [y for _, p2, y in heads if p2 == pi and y > y0]
            y1 = min(later) if later else pages[pi]["height"]
            regions.append(Region(n, pi, [0, y0, pages[pi]["width"], y1], "heading"))
            continue
        if q.get("page_hint") and 1 <= q["page_hint"] <= len(pages):
            pi, method = q["page_hint"] - 1, "page-hint"
        elif len(pages) >= len(questions):
            pi, method = qi, "page-order"
        else:
            pi, method = 0, "whole-page"
        regions.append(Region(n, pi, [0, 0, pages[pi]["width"], pages[pi]["height"]], method))
    return regions
