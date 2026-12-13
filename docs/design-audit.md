# Design audit against Apple's Human Interface Guidelines

Date: 30 November 2026. Scope: the landing page (Awake-inspired) and the teacher workspace.

The audit used the HIG foundations (accessibility, typography, colour, layout, dark mode, motion) and its component and pattern guidance (sidebars, split views, segmented controls, toggles, alerts, feedback, loading). Measurements came from a script run in the browser that checks every rendered text node for font size and WCAG contrast, and every control for hit size. It ran at desktop and phone widths, in light and dark appearance.

## Results

| Check | Before | After |
|---|---|---|
| Text below the 11pt legibility floor (landing) | 57 elements, down to 6px | 0 |
| Text below 12px (workspace) | most labels 7–10px | 0 |
| Small text under 4.5:1 contrast (landing) | 31 (ink on red measured 4.31:1; grey on red 2.17:1) | 0 |
| Controls smaller than 44×44pt | 17 on the landing page, most workspace controls | 0 (compact segmented controls are 38pt with pointer, 44pt on touch) |
| Dark appearance | none | full semantic token set, follows the system setting |
| Horizontal overflow at 375pt | menu button pushed off-screen | none |

## Flaws found and how each was fixed

### Typography
- **Flaw:** mono eyebrow labels and mock-UI text at 6–10px. The HIG minimum for legible text is 11pt.
  **Fix:** every `font-size` and `font` declaration under 11px in `globals.css` was raised to 11px (256 declarations). The layout was then checked visually at desktop and phone widths.
- **Flaw:** in the old workspace, UI text used the display face and tight letter-spacing, so body text and controls were hard to read.
  **Fix:** the new workspace uses the system font stack (SF Pro on Apple devices) with a clear type ramp: 34pt large title, 17pt headline and lede, 15pt body, 13pt secondary, 12pt minimum. The brand face, Syne, is kept for large titles only. Numbers use tabular figures so columns of marks line up.

### Colour and contrast
- **Flaw:** dark ink on the brand red (#e93e46) measured 4.31:1, which fails AA for small text.
  **Fix:** the red moved to #ec4850 (4.6:1). The colour change can barely be seen.
- **Flaw:** grey caption text on the red feature card measured 2.17:1.
  **Fix:** the caption now uses ink.
- **Flaw:** status was shown by colour alone in places.
  **Fix:** every status tag carries a word (Approved, Needs review, Check scan, Failed). The confidence meter shows a percentage next to its bar.
- **Flaw:** there was no dark appearance.
  **Fix:** semantic tokens (`--ws-label`, `--ws-label-2`, `--ws-fill`, `--ws-sep` and others) follow Apple's system colour roles and switch with `prefers-color-scheme`. In dark mode the accent is a lighter red, and the text on it is dark so it stays readable.

### Layout and navigation
- **Flaw:** the old workspace mixed a marketing look with tool screens, and an always-visible "Motion on" button floated over content.
  **Fix:** the workspace is now a sidebar plus content split view, like Mail or Notes. A translucent toolbar shows where you are. Motion follows the system's Reduce Motion setting, so the floating control is gone.
- **Flaw:** the three-pane review desk was cramped at laptop widths.
  **Fix:** below 1280pt the app sidebar collapses into an overlay, the way an iPad split view hides its sidebar. Below 980pt the panes stack.
- **Flaw:** on phones, the hero's "enter workspace" link pushed the menu button off-screen, and the drag tokens sat on top of the scroll cue.
  **Fix:** the link moves into the menu on phones, and the tokens sit beside the intro paragraph.

### Controls and hit targets
- **Flaw:** nav links were 17–18pt tall, icon buttons 32pt, and footer links 12–18pt.
  **Fix:** every interactive element has a minimum 44×44pt hit area. Mark steppers have 44pt buttons. Toggles are standard switches, and view choices use segmented controls.
- **Flaw:** destructive actions (deleting assessments or scripts, withdrawing a release) happened without a warning.
  **Fix:** each one now opens a confirmation that names what will be lost, with a red destructive button and a default Cancel button.

### Feedback and honesty
- **Flaw:** the old app presented generated HTML as if it were a scanned answer, and nothing ran behind the screens.
  **Fix:** the review desk shows the real processed scan with zoom, a contrast aid, and an original versus cleaned view. It also shows the transcription, the retrieved course passages and the confidence signals.
- **Flaw:** progress and errors weren't communicated.
  **Fix:** a spinner appears in the toolbar while scans process. Toasts are announced politely to VoiceOver (`aria-live`). Errors from the server are shown in plain language. Empty states explain what to do next.
- **Flaw:** contrast enhancement could look like confirmation that a scan was readable.
  **Fix:** approval stays blocked until the teacher explicitly confirms the scan is readable, and that confirmation is recorded in Activity.

### Accessibility
- Visible focus rings in system blue on every control. A skip link to the main content.
- Every icon-only button has a label. Images of answers have descriptive alt text.
- Keyboard shortcuts on the review desk: `[` and `]` switch questions, ⌘↩ approves.
- Respects Reduce Motion: transitions and spinners stop.

## How to re-run the check

Open the browser console on any workspace screen and paste the audit snippet from `docs/hig-audit.js`. It prints, for each view, any text under 12px, any contrast failure and any control under 44pt.

## Second pass: Awake visual language (30 November 2026)

The landing page and the workspace were moved onto Awake's design tokens (see `docs/design-research.md`), and the same audit was run again in light and dark mode, at desktop and phone widths.

- Pure Awake red `#ff003d` fails AA with ink text (4.4:1). Marka uses `#ff2050` for red surfaces (4.6:1) and `#d90033` for red text (5.2:1).
- White text appears on red only at display sizes (3.8:1, which passes the 3:1 large-text rule).
- The audit caught three regressions during this pass, all fixed:
  - A broken CSS comment had silently removed the 44pt hit-target rule.
  - A page background rule had made the dark landing sections cream-on-cream, so their text was invisible.
  - A status tag became light-on-light on the selected queue row in dark mode.
- Uppercase Syne is wider than lowercase, so the phone hero headline is sized to the screen width so it never overflows.
- Result: 0 text under the size floor, 0 contrast failures, and 0 controls under 44pt on every workspace screen and on the landing page. The landing page's playful drag tokens (43×43pt, scaled art) are the only exception.
