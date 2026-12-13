"""Course-material retrieval (the R in RAG).

Materials are split into overlapping passages and ranked with Okapi BM25:
dependency-free, deterministic and strong on short technical notes. A dense
embedding store (e.g. ChromaDB) can replace `search` without changing callers.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Chunk, Material

_WORD = re.compile(r"[a-z0-9]+")
_STOP = set(
    "a an the and or of to in on for is are be by with as at it this that from your you their its was were "
    "which can will each all any use using into than then so if not but give show".split()
)


def tokens(text: str) -> list[str]:
    return [t for t in _WORD.findall(text.lower()) if t not in _STOP and len(t) > 1]


def extract_text(path: Path) -> list[tuple[int | None, str]]:
    """Return (page, text) pairs for PDF, text and Markdown files."""
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        import pymupdf

        with pymupdf.open(path) as doc:
            return [(i + 1, p.get_text()) for i, p in enumerate(doc)]
    if suffix in {".txt", ".md", ".markdown", ".csv"}:
        return [(None, path.read_text(errors="ignore"))]
    return []  # images of notes: no text layer


def chunk(text: str, size: int = 90, overlap: int = 25) -> list[str]:
    words = text.split()
    if not words:
        return []
    out, i = [], 0
    while i < len(words):
        out.append(" ".join(words[i : i + size]))
        if i + size >= len(words):
            break
        i += size - overlap
    return out


def index_material(db: Session, material: Material) -> int:
    material.chunks.clear()
    pos = 0
    for page, text in extract_text(Path(material.path)):
        for piece in chunk(text):
            material.chunks.append(Chunk(position=pos, page=page, text=piece))
            pos += 1
    db.flush()
    return pos


def search(db: Session, course_id: int, query: str, k: int = 4) -> list[dict]:
    rows = db.execute(
        select(Chunk, Material.filename).join(Material).where(Material.course_id == course_id)
    ).all()
    if not rows:
        return []
    docs = [tokens(c.text) for c, _ in rows]
    n = len(docs)
    avg = sum(map(len, docs)) / n or 1
    df: Counter[str] = Counter()
    for d in docs:
        df.update(set(d))
    q = tokens(query)
    k1, b = 1.5, 0.75
    scored = []
    for (c, filename), d in zip(rows, docs):
        tf = Counter(d)
        s = 0.0
        for term in q:
            if term not in tf:
                continue
            idf = math.log(1 + (n - df[term] + 0.5) / (df[term] + 0.5))
            s += idf * tf[term] * (k1 + 1) / (tf[term] + k1 * (1 - b + b * len(d) / avg))
        if s > 0:
            scored.append((s, c, filename))
    scored.sort(key=lambda t: t[0], reverse=True)
    return [
        {"chunk_id": c.id, "source": filename, "page": c.page, "score": round(s, 3), "text": c.text}
        for s, c, filename in scored[:k]
    ]
