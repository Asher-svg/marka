"""Image ingestion and clean-up: PDF rasterising, perspective correction,
deskewing, contrast normalisation and quality checks (OpenCV + PyMuPDF)."""
from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from pathlib import Path

import cv2
import numpy as np

MAX_SIDE = 2000  # long edge after normalisation; keeps OCR and VLM payloads small


@dataclass
class Quality:
    blur: float  # variance of the Laplacian; < 60 is usually soft
    brightness: float  # mean grey 0-255
    contrast: float  # paper (median) minus ink (1st percentile) grey level
    skew: float  # degrees corrected
    perspective: bool  # a page outline was found and flattened
    ok: bool
    issues: list[str]

    def dict(self) -> dict:
        return asdict(self)


def pdf_to_images(pdf_path: Path, out_dir: Path, dpi: int = 170) -> list[Path]:
    import pymupdf

    out_dir.mkdir(parents=True, exist_ok=True)
    paths: list[Path] = []
    with pymupdf.open(pdf_path) as doc:
        for i, page in enumerate(doc):
            pix = page.get_pixmap(dpi=dpi)
            p = out_dir / f"{pdf_path.stem}-p{i + 1}.png"
            pix.save(p)
            paths.append(p)
    return paths


def load(path: Path) -> np.ndarray:
    data = np.fromfile(str(path), dtype=np.uint8)
    img = cv2.imdecode(data, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError(f"Could not read image {path.name}")
    return img


def _resize(img: np.ndarray) -> np.ndarray:
    h, w = img.shape[:2]
    s = MAX_SIDE / max(h, w)
    if s < 1:
        img = cv2.resize(img, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    return img


def _order(pts: np.ndarray) -> np.ndarray:
    s = pts.sum(axis=1)
    d = np.diff(pts, axis=1).ravel()
    return np.array([pts[np.argmin(s)], pts[np.argmin(d)], pts[np.argmax(s)], pts[np.argmax(d)]], dtype=np.float32)


def flatten_page(img: np.ndarray) -> tuple[np.ndarray, bool]:
    """Find a paper-shaped quadrilateral (photo of a page on a desk) and warp it flat."""
    h, w = img.shape[:2]
    grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(cv2.GaussianBlur(grey, (5, 5), 0), 50, 150)
    edges = cv2.dilate(edges, np.ones((3, 3), np.uint8))
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in sorted(contours, key=cv2.contourArea, reverse=True)[:5]:
        area = cv2.contourArea(c)
        # Must cover a good part of the frame but not be the frame itself.
        if area < 0.35 * w * h or area > 0.98 * w * h:
            continue
        approx = cv2.approxPolyDP(c, 0.02 * cv2.arcLength(c, True), True)
        if len(approx) != 4:
            continue
        src = _order(approx.reshape(4, 2).astype(np.float32))
        tl, tr, br, bl = src
        width = int(max(np.linalg.norm(br - bl), np.linalg.norm(tr - tl)))
        height = int(max(np.linalg.norm(tr - br), np.linalg.norm(tl - bl)))
        dst = np.array([[0, 0], [width - 1, 0], [width - 1, height - 1], [0, height - 1]], dtype=np.float32)
        return cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst), (width, height)), True
    return img, False


def estimate_skew(grey: np.ndarray) -> float:
    """Dominant text-line angle in degrees from a Hough transform on ink pixels."""
    ink = cv2.adaptiveThreshold(grey, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 31, 15)
    # Smear characters horizontally into line blobs, then look at their angles.
    blobs = cv2.morphologyEx(ink, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (25, 3)))
    lines = cv2.HoughLinesP(blobs, 1, np.pi / 720, threshold=120, minLineLength=grey.shape[1] // 6, maxLineGap=20)
    if lines is None:
        return 0.0
    angles = []
    for x1, y1, x2, y2 in lines.reshape(-1, 4):
        a = math.degrees(math.atan2(y2 - y1, x2 - x1))
        if abs(a) < 15:
            angles.append(a)
    return float(np.median(angles)) if angles else 0.0


def rotate(img: np.ndarray, angle: float) -> np.ndarray:
    h, w = img.shape[:2]
    m = cv2.getRotationMatrix2D((w / 2, h / 2), angle, 1.0)
    return cv2.warpAffine(img, m, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def assess(grey: np.ndarray, skew: float, perspective: bool) -> Quality:
    blur = float(cv2.Laplacian(grey, cv2.CV_64F).var())
    brightness = float(grey.mean())
    # Pages are mostly blank paper, so global std-dev says little; compare the
    # darkest strokes with the paper instead.
    contrast = float(np.percentile(grey, 50) - np.percentile(grey, 1))
    issues = []
    if blur < 60:
        issues.append("Image is blurred")
    if brightness < 90:
        issues.append("Page is too dark")
    if brightness > 248:
        issues.append("Page is overexposed")
    if contrast < 70:
        issues.append("Low contrast between ink and paper")
    return Quality(round(blur, 1), round(brightness, 1), round(contrast, 1), round(skew, 2), perspective, not issues, issues)


def preprocess(src: Path, dst: Path) -> tuple[Quality, tuple[int, int]]:
    """Clean one page image and write it to dst. Quality is measured on the
    original pixels so enhancement cannot hide a poor scan."""
    img = _resize(load(src))
    img, flattened = flatten_page(img)
    grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    skew = estimate_skew(grey)
    quality = assess(grey, skew, flattened)
    if abs(skew) > 0.3:
        img = rotate(img, skew)
    # Gentle local contrast lift for reading; the original stays available.
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    lab[:, :, 0] = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(lab[:, :, 0])
    img = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
    dst.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(dst), img)
    return quality, (img.shape[1], img.shape[0])


def crop(src: Path, box: list[int], dst: Path) -> Path:
    img = load(src)
    x0, y0, x1, y1 = box
    cv2.imwrite(str(dst), img[max(0, y0) : y1, max(0, x0) : x1])
    return dst
