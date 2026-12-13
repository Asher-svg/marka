# Design research: visual language, UX psychology and market

Date: 30 November 2026. This explains why Marka looks and behaves the way it does, so each design decision can be defended in the FYP report and viva.

## 1. The reference: Awake (awakeagency.dev)

These values were read from the site's live stylesheet, not estimated from screenshots.

| Token | Awake | Marka |
|---|---|---|
| Red | `#ff003d` | `#ff2050` for surfaces. It looks the same but gives ink text 4.6:1 contrast, where Awake's red gives 4.4:1 and fails AA for small text. Red text uses `#d90033`, as Awake does. |
| Ink | `#161d25` | same |
| Grey page / panel | `#f0f0ef` / `#f1f1f3` | same |
| Grey text | `#5d646b` | same (5.9:1 on white) |
| Display type | Syne 500, uppercase, neutral tracking | same, for hero and section titles |
| Body type | Aeonik (commercial) | Geist, a free grotesk with a similar texture |
| Meta labels | 12px uppercase, 0.06em tracking | same |
| Panel radius | 20–32px, framed by a 20px gutter | 22px with a 16px gutter |
| Pills | 40px tall, fully round | 44px tall, to meet Apple's minimum hit target |
| Main easing | `cubic-bezier(.16, 1, .3, 1)` (expo-out) | same |
| Transition easing | `cubic-bezier(.87, 0, .13, 1)` (expo-in-out) | same, for the route sweep |
| "Land" easing | `cubic-bezier(.34, 1.56, .64, 1)` | same, for presses, toasts and the approval stamp |
| Hover | fill mixed 14% toward white ("lift") or 9% toward ink ("sink") | same, with `color-mix` |
| Arrow | the arrow exits and a twin enters | same, on every forward action |

Awake's motion families are adapted, not copied: masked letter reveals, a red route sweep, pinned statements, a direction-aware floating nav, blur-to-focus media, an ink menu panel and springy pills. Awake's code, images and 3D objects are not reused.

## 2. Psychology and UX principles, and where each one is applied

| Principle | What it says | Where it shows up in Marka |
|---|---|---|
| **Automation bias and anchoring** | People follow machine suggestions, even wrong ones. In a randomized study of 1,339 teachers, those shown a wrong mark labelled as AI-generated ended up further from the fair grade than those told a human set it ([PsyPost summary](https://www.psypost.org/teachers-say-they-distrust-ai-but-still-accept-its-harsh-grading-mistakes-study-finds/)). | The **"Mark before seeing AI"** mode hides the suggestion until the teacher has scored the answer, and blocks approval until at least one criterion is scored. Every suggestion carries a model name, a confidence figure and reasons, which signals both competence and accountability, as the study recommends. The local model and the baseline cap their own confidence, so they can't skip review. |
| **Von Restorff (isolation effect)** | The one thing that looks different gets noticed. | Red is reserved for the primary decision on each screen (Approve, Release, Continue reviewing) and for things needing attention (review count). Everything else is ink or grey. |
| **Hick's law** | More choices mean slower decisions. | One primary action per screen. Secondary actions are grey pills, and destructive ones are outlined and sit inside confirmations. |
| **Fitts's law** | Bigger, closer targets are faster to hit. | 44pt minimum targets, wide steppers, and Approve fixed at the bottom of the inspector where the eye ends up. Keyboard: `[` and `]` switch questions, ⌘↩ approves. |
| **Doherty threshold** | Responses under ~400ms keep people in flow. | Panels start rising within 40ms of each other. Skeletons appear at once while a script loads. The approval stamp fires the moment the server accepts the mark, before counts refresh. |
| **Goal-gradient effect** | People speed up as a goal comes into view. | Progress bar and "N of M approved" counts on the overview, and a badge on the review desk. |
| **Zeigarnik effect** | Unfinished tasks stay on the mind. | "Next decisions" lists only unfinished scripts, and "Before you release" names exactly what's left. |
| **Peak-end rule** | Experiences are judged by their peak and their end. | A short, clear stamp on each approval (the peak). Release is a deliberate confirmed step that ends with access codes (the end). |
| **Aesthetic-usability effect** | Attractive interfaces are perceived as easier and are forgiven more. | The Awake visual language is applied consistently, but never at the cost of contrast, type size or target size. |
| **Gestalt: common region and proximity** | Things inside one boundary read as one group. | Every concern sits in its own rounded panel: queue, answer, judgement, AI suggestion. |
| **Progressive disclosure** | Show detail on demand. | AI reasons hide behind "Why 3?". Evidence, transcription and retrieval sit in their own tab. Confidence signals are listed under Evidence. |
| **Jakob's law** | People expect apps to work like the ones they already use. | Sidebar plus content split view (macOS and iPadOS), segmented controls, switches, a sheet-style confirmation for destructive actions, and `Esc` to close. |
| **Error prevention (Nielsen)** | Design out mistakes before you need messages. | Approval is blocked on unreadable scans and on untouched answers in mark-first mode. Rubric changes say exactly what they reopen. Deletes need confirmation. |

## 3. Market scan

| Product | Strength | Gap Marka targets |
|---|---|---|
| Gradescope (Turnitin) | The default for handwritten STEM exams, with answer grouping and rubric-based marking | AI grouping, not rubric-grounded recommendations with reasons. Enterprise pricing. |
| Crowdmark | Paper-exam workflow, question by question | Fewer AI-assisted features than newer tools |
| CoGrader | Low cost (about $15/month), essays and scanned work | Built mainly for essays, not diagrams or K-maps |
| Graide | Listed in academic evaluations of AI-assisted grading | Little public detail |

Sources: [University of Zurich AI-assisted grading overview](https://www.df.uzh.ch/static/ai-assisted-grading/tools/overview), [DEV Community comparison](https://dev.to/tahiralmas/top-10-ai-graded-exam-software-tools-in-2026-an-honest-feature-comparison-3ong), [G2 category](https://g2.com/categories/ai-grading-tools). Most third-party roundups are affiliate-style, so check details with each vendor.

**Where Marka is different:**
- Multimodal reading of diagrams, grounded in the course's own notes (RAG).
- Confidence routing with explicit reasons.
- An anchoring-aware review mode.
- An offline or local-model option for institutions that can't send scripts to a cloud API.
- Agreement metrics (QWK, MAE) built in for evaluation.

## 4. Design guidance used

- The Anthropic `frontend-design` skill ([registry entry](https://www.skills.sh/anthropics/claude-code/frontend-design)): commit to one bold direction and avoid generic defaults. Here the direction is Awake's red, ink and uppercase Syne, applied everywhere.
- Apple Human Interface Guidelines, for the usability floor. See `docs/design-audit.md`.
