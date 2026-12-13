"""OCR support layer. OCR text helps segmentation, retrieval and the offline
baseline; the multimodal grader always sees the image itself as well.

Engines:
  rapidocr - PaddleOCR detection/recognition models in ONNX form (default)
  trocr    - microsoft/trocr-base-handwritten line recogniser (needs torch +
             transformers; lines are found with RapidOCR's detector first)
  none     - skip OCR
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import numpy as np

from ..config import settings

log = logging.getLogger(__name__)


@dataclass
class Line:
    text: str
    box: list[int]  # x0, y0, x1, y1
    confidence: float

    def dict(self) -> dict:
        return {"text": self.text, "box": self.box, "confidence": round(self.confidence, 3)}


@lru_cache(maxsize=1)
def _rapid():
    from rapidocr_onnxruntime import RapidOCR

    return RapidOCR()


@lru_cache(maxsize=1)
def _trocr():
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel

    name = "microsoft/trocr-base-handwritten"
    return TrOCRProcessor.from_pretrained(name), VisionEncoderDecoderModel.from_pretrained(name)


def engine_name() -> str:
    if settings.ocr_engine != "auto":
        return settings.ocr_engine
    try:
        import rapidocr_onnxruntime  # noqa: F401

        return "rapidocr"
    except ImportError:
        return "none"


def _rapid_lines(img: np.ndarray) -> list[Line]:
    result, _ = _rapid()(img)
    lines = []
    for quad, text, conf in result or []:
        xs = [p[0] for p in quad]
        ys = [p[1] for p in quad]
        lines.append(Line(text, [int(min(xs)), int(min(ys)), int(max(xs)), int(max(ys))], float(conf)))
    return lines


def read(path: Path) -> list[Line]:
    import cv2

    name = engine_name()
    if name == "none":
        return []
    img = cv2.imread(str(path))
    try:
        lines = _rapid_lines(img)
        if name == "trocr" and lines:
            from PIL import Image

            processor, model = _trocr()
            for ln in lines:
                x0, y0, x1, y1 = ln.box
                crop = Image.fromarray(cv2.cvtColor(img[y0:y1, x0:x1], cv2.COLOR_BGR2RGB))
                ids = model.generate(processor(images=crop, return_tensors="pt").pixel_values, max_new_tokens=64)
                ln.text = processor.batch_decode(ids, skip_special_tokens=True)[0]
        return sorted(lines, key=lambda ln: (ln.box[1] // 20, ln.box[0]))
    except Exception as exc:  # OCR must never stop the pipeline
        log.warning("OCR failed on %s: %s", path.name, exc)
        return []


def join(lines: list[Line] | list[dict]) -> str:
    """Group boxes into reading-order text lines."""
    rows: list[list[dict]] = []
    items = [ln.dict() if isinstance(ln, Line) else ln for ln in lines]
    for item in sorted(items, key=lambda d: (d["box"][1], d["box"][0])):
        mid = (item["box"][1] + item["box"][3]) / 2
        if rows:
            last = rows[-1][0]["box"]
            if abs(mid - (last[1] + last[3]) / 2) < max(12, (last[3] - last[1]) * 0.6):
                rows[-1].append(item)
                continue
        rows.append([item])
    return "\n".join(" ".join(i["text"] for i in sorted(r, key=lambda d: d["box"][0])) for r in rows)


def mean_confidence(lines: list[Line] | list[dict]) -> float:
    vals = [ln.confidence if isinstance(ln, Line) else ln["confidence"] for ln in lines]
    return float(np.mean(vals)) if vals else 0.0
