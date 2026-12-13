"""Deterministic grade engine and AI-vs-teacher evaluation metrics.
Plain program logic only: no model output reaches a grade without approval."""
from __future__ import annotations

import math
from statistics import mean, pstdev

# Bahria University style letter scale (lower bound %, letter, grade points).
DEFAULT_SCALE = [
    [85, "A", 4.0], [80, "A-", 3.67], [75, "B+", 3.33], [71, "B", 3.0], [68, "B-", 2.67],
    [64, "C+", 2.33], [60, "C", 2.0], [57, "C-", 1.67], [54, "D+", 1.33], [50, "D", 1.0], [0, "F", 0.0],
]


def letter(pct: float, scale: list | None = None) -> tuple[str, float]:
    for lower, name, gp in sorted(scale or DEFAULT_SCALE, key=lambda r: -r[0]):
        if pct >= lower - 1e-9:
            return name, gp
    return "F", 0.0


def script_result(answers: list[dict], max_total: float, scale: list | None = None) -> dict:
    """answers: [{approved: bool, total: float}] for every question of the assessment."""
    approved = [a for a in answers if a["approved"]]
    complete = len(approved) == len(answers) and len(answers) > 0
    total = sum(a["total"] for a in approved)
    pct = 100 * total / max_total if max_total else 0
    grade, gp = letter(pct, scale) if complete else ("", 0.0)
    return {"complete": complete, "total": total, "max": max_total, "percent": round(pct, 1),
            "grade": grade, "grade_points": gp}


def class_stats(totals: list[float], max_total: float) -> dict:
    if not totals:
        return {"count": 0, "mean": 0, "median": 0, "stdev": 0, "min": 0, "max": 0, "max_total": max_total}
    s = sorted(totals)
    mid = len(s) // 2
    median = s[mid] if len(s) % 2 else (s[mid - 1] + s[mid]) / 2
    return {"count": len(s), "mean": round(mean(s), 2), "median": median, "stdev": round(pstdev(s), 2),
            "min": s[0], "max": s[-1], "max_total": max_total}


def _pearson(x: list[float], y: list[float]) -> float | None:
    if len(x) < 2:
        return None
    mx, my = mean(x), mean(y)
    sx = math.sqrt(sum((a - mx) ** 2 for a in x))
    sy = math.sqrt(sum((b - my) ** 2 for b in y))
    if sx == 0 or sy == 0:
        return None
    return round(sum((a - mx) * (b - my) for a, b in zip(x, y)) / (sx * sy), 3)


def _qwk(x: list[int], y: list[int]) -> float | None:
    """Quadratic weighted kappa on integer (or doubled half-mark) scores."""
    if len(x) < 2:
        return None
    lo, hi = min(x + y), max(x + y)
    k = hi - lo + 1
    if k == 1:
        return 1.0
    obs = [[0] * k for _ in range(k)]
    for a, b in zip(x, y):
        obs[a - lo][b - lo] += 1
    n = len(x)
    ha = [sum(r) for r in obs]
    hb = [sum(obs[i][j] for i in range(k)) for j in range(k)]
    num = den = 0.0
    for i in range(k):
        for j in range(k):
            w = (i - j) ** 2 / (k - 1) ** 2
            num += w * obs[i][j]
            den += w * ha[i] * hb[j] / n
    return round(1 - num / den, 3) if den else 1.0


def agreement_metrics(pairs: list[dict]) -> dict:
    """pairs: [{ai, teacher, max, flagged, modified}] per approved answer."""
    if not pairs:
        return {"answers": 0}
    ai = [p["ai"] for p in pairs]
    te = [p["teacher"] for p in pairs]
    diff = [abs(a - t) for a, t in zip(ai, te)]
    flagged = [p for p in pairs if p["flagged"]]
    unflagged = [p for p in pairs if not p["flagged"]]
    return {
        "answers": len(pairs),
        "mae": round(mean(diff), 3),
        "exact": round(sum(d == 0 for d in diff) / len(diff), 3),
        "within_one": round(sum(d <= 1 for d in diff) / len(diff), 3),
        "pearson": _pearson(ai, te),
        "qwk": _qwk([round(a * 2) for a in ai], [round(t * 2) for t in te]),
        "routed_to_review": round(len(flagged) / len(pairs), 3),
        # How often the teacher changed marks the system was confident about.
        "changed_when_confident": round(sum(p["modified"] for p in unflagged) / len(unflagged), 3) if unflagged else None,
        "changed_when_flagged": round(sum(p["modified"] for p in flagged) / len(flagged), 3) if flagged else None,
    }
