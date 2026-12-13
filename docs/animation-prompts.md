# Marka: animation and video prompts

Ready-to-paste prompts for producing Marka's motion pieces. Each one keeps to the Awake design language already in the site.

**Shared style line.** Paste this into every prompt:

> Style: Awake-agency look. Vivid red #FF2050, ink #161D25, white and light grey #F1F1F3. Uppercase Syne 500 headlines, lowercase grotesk labels ending in a full stop ("menu."). Big rounded panels with a 20px gutter. Thin grey construction lines with bezier anchor squares and handle circles. Motion uses expo-out (cubic-bezier .16,1,.3,1), with a soft overshoot on buttons. No arrows, no gradients, no glow, no stock 3D.

---

## 1. Hero loop (6–8 s, seamless, for the landing page or a presentation title slide)

**Tool:** Jitter, After Effects or Rive. Use an AI video tool only for the paper texture.

> A full-frame red panel with rounded corners on an ink background. The words "LESS ADMIN." "MORE INSIGHT." "YOUR JUDGEMENT." rise line by line from behind a mask, each letter 16 ms after the previous one. A thin hand-drawn loop draws itself under "JUDGEMENT" in 0.8 s. Three round tokens (a red tick, an ink "A+" and a grey asterisk) drop in from above, bounce twice with soft physics and settle at the right. Hold 2 s, then everything slides up behind a red wipe and the loop restarts. 1920×1080, 60 fps, export as WebM with alpha and as MP4. [shared style line]

## 2. Construction-drawing reveal (4 s, for the statement section or a slide transition)

**Tool:** After Effects (Trim Paths) or SVG with GSAP DrawSVG.

> A light grey panel #F1F1F3. Faint grid lines draw across first (0–0.6 s). Then a large circle and a rectangle are drawn as single 1px strokes (0.4–1.6 s). Square anchors and round bezier handles pop in at the corners with a 0.3 s overshoot (1.4–2 s). The shapes fill with 5% ink. Centred, a sentence in Syne 500 fades up line by line: "Marka reads handwritten answers, checks them against your rubric, and shows you why every mark was suggested." Calm, precise, like a designer's working canvas. [shared style line]

## 3. Product demo film (60–90 s, for the FYP presentation and viva)

**Tool:** Remotion. This project can build it for you: the Remotion skills are installed. Otherwise use a screen recording edited in CapCut or Premiere.

> Scene 1 (0–6 s): a red title card, "MARK WHAT MATTERS.", with a text roll-in.
> Scene 2 (6–18 s): a phone photo of a handwritten script becomes flat and straight: perspective correction, deskew, contrast lift. Label: "clean."
> Scene 3 (18–30 s): OCR boxes appear over the handwriting line by line. Then "Question 1" and "Question 2" regions are outlined and cropped. Label: "read."
> Scene 4 (30–45 s): course-note passages slide in beside the answer and the rubric. The AI fills each criterion with a score and a one-line reason. A confidence bar grows to 55% and turns orange. Label: "suggest."
> Scene 5 (45–60 s): the review desk. The teacher toggles "Mark before seeing AI", scores the answer and presses Approve. A red "APPROVED" stamp lands with a small overshoot. Label: "you decide."
> Scene 6 (60–75 s): the results screen. The mark sheet counts up, grade bars grow, then Release and access codes appear. Label: "release."
> End card: "marka." on ink, with names and Bahria University.
> 1920×1080, 30 fps, captions on every scene, calm piano bed. [shared style line]

## 4. Feature micro-loops (3–5 s each, for slides or social posts)

Make one per feature, each looping seamlessly. Tool: Jitter or Rive.

- **Text roll button:** "enter workspace." in a grey pill. On hover the label rolls up and an identical copy rolls in from below in 0.6 s.
- **Card stack:** four tilted grey cards on ink (numbered 01–04 in red) pin over one another as if scrolled, each straightening slightly as it lands.
- **Confidence routing:** twelve answer chips fall through a gate. Chips with high confidence pass into a grey "ready" tray; low ones turn orange and drop into a red "your review" tray.
- **Approval stamp:** a red rounded badge with a check mark scales in with an overshoot, the check draws itself, and the badge fades up and away.

## 5. AI video tools (Runway, Kling, Veo, Sora): only for textures and atmosphere

AI video tools are poor at UI and text. Use them for backgrounds only, then put real UI on top.

> Top-down macro shot of a handwritten university exam page on a desk, soft daylight, shallow depth of field. A red pencil slowly moves into frame and stops. Neutral grey desk, no faces, no logos, no readable text. 6 seconds, slow push-in, 4K.

> Abstract: thin grey technical lines and bezier handles drawing themselves on off-white paper, like a designer's construction grid. Minimal, flat, no colour except one red accent dot. 5 seconds, seamless loop.

---

## What to study (search terms)

The Awake site's motion is built from a few well-documented techniques. These searches find good tutorials:

| Effect on the site | Search for |
|---|---|
| Letters rising from behind a mask | "split text mask reveal GSAP" |
| Label rolling up on hover | "CSS text roll hover effect" |
| Lines drawing themselves | "SVG stroke-dashoffset line drawing animation" |
| Cards pinning over each other | "sticky stacking cards scroll CSS" or "GSAP ScrollTrigger card stack" |
| Red page wipe between pages | "page transition clip-path wipe" |
| Nav that hides on scroll down | "hide header on scroll down show on scroll up" |
| Physics tokens | "matter.js draggable objects website hero" |

For more inspiration, browse Awwwards "Site of the Day" winners tagged *agency*, *minimal* and *typography*.
