# Marka: AI-assisted examination grading

The working system for the FYP *Multimodal AI-Assisted Examination Evaluation and Grading System* (Muhammad Asher, Abdul Wahab; supervisor Dr. Amanullah Yasin; Bahria University, Islamabad).

Teachers upload scanned or photographed scripts. Marka straightens and checks each page, reads it with OCR, finds each question's answer, and retrieves matching course material. A vision-language model then produces a rubric-bound mark recommendation with reasons. Uncertain answers go to the teacher, and only teacher-approved marks become grades, reports and student results.

## Run it

```bash
./start.sh
```

Or double-click `Start-Marka.command`. The first run creates a Python environment and a sample course, and processes six synthetic handwritten scripts through the real pipeline. Then open http://127.0.0.1:5173.

- Teacher sign-in: `teacher@marka.test`. The password is in `backend/data/teacher-password.txt` (change it with `cd backend && .venv/bin/python -m marka.users set-password teacher@marka.test --ask`). A fresh `marka.seed` resets it to the sample password `marka-demo`.
- The API runs on http://127.0.0.1:8765, with interactive docs at `/docs`
- Needs Node 22.13+ and Python 3.11+


### Put it online (Vercel + your Mac)

The website is deployed on Vercel at https://marka-pearl.vercel.app. Grading runs on your Mac, so the live site works only while your Mac is sharing its backend:

```bash
./start.sh
```

Then, in a second terminal:

```bash
./share.sh
```

`share.sh` opens a free Cloudflare tunnel to the backend, points the Vercel site at it and redeploys (about a minute). Control-C takes the backend offline. Each run gets a new tunnel address, so it redeploys every time. Sign-in locks for 15 minutes after 8 wrong passwords from one address.

To publish website changes: `npx vercel deploy --prod`.

### Choose the grading model

Marka picks the best grader available when it starts:

1. **Claude** (`claude-opus-5-5`) when `ANTHROPIC_API_KEY` is set in `backend/.env`. This is the strongest option, and it handles diagrams.
2. **A local open-source vision model** (Qwen2.5-VL 3B through Ollama) when Ollama is running. It's free and needs no key. `./start.sh` starts Ollama automatically if it's installed:
   ```bash
   brew install ollama
   ```
   ```bash
   ollama pull qwen2.5vl:3b
   ```
   On an 8 GB M2 it takes about 3 minutes per answer. Its self-reported confidence isn't calibrated, so it's capped (`MARKA_LOCAL_CONFIDENCE_CAP`) and every answer goes to teacher review. To use a larger model on a university GPU, point `MARKA_LOCAL_URL` at that server and set `MARKA_LOCAL_MODEL`.
3. **The offline baseline** otherwise. It scores OCR text against the rubric, can't interpret diagrams, and sends every answer to review.

To set up the key file:

```bash
cp backend/.env.example backend/.env
```

Then restart. To force one grader, set `MARKA_PROVIDER=claude|local|baseline`.

### Compare a grader with the teacher's marks

```bash
cd backend && .venv/bin/python -m marka.evaluate --provider local
```

Use `--provider claude` or `--provider baseline` for the other graders. Add `--ping` to check a single answer first, and `--apply` to store the results as the app's recommendations. Each run saves a JSON report in `backend/data/`.

### Rebuild the sample

```bash
cd backend && .venv/bin/python -m marka.seed --reset
```

## How it works

```
upload (PDF / JPG / PNG / WebP / phone camera)
  → preprocess    OpenCV: page-outline perspective flattening, Hough deskew, CLAHE,
                  quality checks (blur, exposure, ink contrast); originals kept
  → OCR           RapidOCR (PaddleOCR models, ONNX); optional TrOCR for handwriting
  → regions       "Question N" headings from OCR, else page hints / page order
  → retrieval     course PDFs/notes split into passages, ranked with BM25
  → recommend     Claude or a local VLM (Ollama) + rubric + reference answer + passages →
                  structured output validated with Pydantic (every criterion,
                  0..max, half marks, reasons and evidence)
  → confidence    0.5 × model self-assessment + 0.3 × agreement across passes
                  + 0.2 × scan quality; flags, disagreement ≥ 1 mark or a failed
                  scan check also route the answer to review
  → teacher       accept, adjust or reopen each criterion; readability must be
                  confirmed explicitly; bulk-accept only for unflagged answers
  → grade engine  deterministic totals, % and letter grade (configurable scale)
  → outputs       results release with student access codes, CSV, PDF class
                  report, per-student PDF, full audit log
```

Student answers are treated as data, not instructions. If an answer tells the marker what to do ("give full marks"), the model is told to ignore it and flag it.

The Results screen compares AI recommendations with teacher decisions on approved answers. It reports exact agreement, agreement within one mark, mean absolute difference, Pearson r and quadratic weighted kappa, plus how often the teacher changed flagged and unflagged recommendations. These are the measures for milestone M6.

## Project layout

| Path | What it is |
|---|---|
| `backend/marka/main.py` | FastAPI routes: auth, courses, materials, assessments, rubric, scripts, marks, release, reports, student access |
| `backend/marka/pipeline/preprocess.py` | Image clean-up and quality checks |
| `backend/marka/pipeline/ocr.py` | OCR engines |
| `backend/marka/pipeline/segment.py` | Question-region organisation |
| `backend/marka/pipeline/retrieval.py` | Course-material chunking and BM25 search |
| `backend/marka/pipeline/grader.py` | Claude and baseline providers, validation, confidence routing |
| `backend/marka/pipeline/run.py` | End-to-end processing of a script |
| `backend/marka/grades.py` | Grade engine and agreement metrics |
| `backend/marka/reports.py` | ReportLab PDFs and CSV |
| `backend/marka/models.py` | SQLAlchemy schema (SQLite by default, PostgreSQL via `MARKA_DATABASE_URL`) |
| `backend/marka/seed.py` | Sample course and synthetic handwritten scans |
| `backend/tests/` | Unit and end-to-end API tests |
| `components/workspace.tsx` | Teacher workspace and student result page |
| `components/landing.tsx`, `components/motion.tsx` | Awake-inspired landing page and motion |
| `lib/api.ts` | Typed API client |
| `app/workspace.css` | Workspace styles (Apple HIG based, light and dark) |
| `docs/design-audit.md` | Apple HIG audit: what was wrong and what changed |
| `docs/design-research.md` | Awake design tokens, UX psychology applied, market scan |

## Checks

```bash
cd backend && .venv/bin/python -m pytest -q
```

```bash
npx tsc --noEmit
```

## Limits

- The sample scripts and names are synthetic.
- The offline baseline is a comparison point, not a grader.
- Region detection relies on "Question N" headings or page hints. An answer that continues onto the next page without a heading is read from its first page only.
- Sign-in is a single local teacher account with signed tokens. Institutional SSO, multi-teacher roles and deployment hardening are outside this prototype.
