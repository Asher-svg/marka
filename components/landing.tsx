"use client";
import { useEffect, useState, type CSSProperties } from "react";
import {
  ConstructionDrawing,
  DrawLine,
  Roll,
  Glyphs,
  Pill,
  MarkTokens,
  LiquidReveal,
} from "./motion";
import type { View } from "../lib/demo";

type Props = {
  navigate: (v: View) => void;
  openMenu: () => void;
  reduced: boolean;
  pending: number;
  average: string;
  course: string;
  onCourse: (v: string) => void;
};
const journeys = [
  {
    label: "Review handwritten answers",
    tag: "01 / REVIEW",
    title: "See the work.\nMake the call.",
    copy: "The original answer, its marking criteria and your decision. Together on one desk.",
    view: "review" as View,
  },
  {
    label: "Organise examination scans",
    tag: "02 / INTAKE",
    title: "A little order.\nA clearer start.",
    copy: "Bring your files into one place, check readability and keep the review queue moving.",
    view: "intake" as View,
  },
  {
    label: "Build a marking rubric",
    tag: "03 / RUBRIC",
    title: "Set the standard.\nKeep it fair.",
    copy: "Define what earns each mark, with a separate rubric for every question.",
    view: "rubrics" as View,
  },
  {
    label: "Share useful feedback",
    tag: "04 / FEEDBACK",
    title: "Every mark,\nmade clear.",
    copy: "A readable breakdown of marks and feedback, released when you are ready.",
    view: "student" as View,
  },
];
export function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button className="brand" aria-label="Marka home" onClick={onClick}>
      <span>marka</span>
      <b>.</b>
    </button>
  );
}
export function Circuit({ complete = false }: { complete?: boolean }) {
  return (
    <svg
      viewBox="0 0 360 170"
      className="circuit"
      role="img"
      aria-label={
        complete
          ? "NAND gate with output inversion"
          : "Student gate drawing with a missing output inversion"
      }
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <path d="M38 51H120M38 119H120M120 28H166C241 28 241 142 166 142H120Z" />
        <path d={complete ? "M229 85H309" : "M214 85H309"} />
        {complete && <circle cx="222" cy="85" r="7" />}
      </g>
      <g fill="currentColor" fontFamily="monospace" fontSize="15">
        <text x="16" y="56">
          A
        </text>
        <text x="16" y="124">
          B
        </text>
        <text x="320" y="90">
          Y
        </text>
      </g>
      {!complete && (
        <g fill="none" stroke="#bd2737" strokeWidth="2">
          <circle cx="220" cy="85" r="23" strokeDasharray="4 5" />
          <path d="M237 103L273 142" />
        </g>
      )}
    </svg>
  );
}
export function Landing({
  navigate,
  openMenu,
  reduced,
  pending,
  average,
  course,
  onCourse,
}: Props) {
  const [archive, setArchive] = useState(0);
  const [need, setNeed] = useState(0);
  const [step, setStep] = useState(0);
  const [courseDraft, setCourseDraft] = useState(course);
  const [error, setError] = useState("");
  const [pointerStart, setPointerStart] = useState<number | null>(null);
  const stageTitles = [
    "Bring the pages.",
    "Set the standard.",
    "Make the judgement.",
    "Close the loop.",
  ];
  const stageCopy = [
    "Choose PDFs or images, inspect the scan quality and organise your assessment. Try the six prepared sample scripts to explore the complete workflow.",
    "Define each criterion before you begin. Keep the model answer and your course references beside the rubric so the marking rules stay easy to find.",
    "Work question by question. Compare the answer with the rubric, adjust marks, leave a useful note and explicitly approve the result.",
    "Check the class breakdown and how often you agreed with the AI, export the marks, and release results with access codes once every answer is approved.",
  ];
  const stageViews: View[] = ["intake", "rubrics", "review", "results"];
  return (
    <>
      <section className="hero" id="home" data-scroll-motion>
        <nav className="hero-nav" aria-label="Main navigation">
          <Brand onClick={() => navigate("landing")} />
          <div className="nav-actions">
            <button
              className="nav-pill nav-pill-ghost desktop-only"
              onClick={() => navigate("overview")}
            >
              <Roll text="enter workspace." />
            </button>
            <button
              className="nav-pill nav-pill-solid"
              onClick={openMenu}
              aria-haspopup="dialog"
            >
              <Roll text="menu." />
              <span className="burger" aria-hidden="true"><i /><i /></span>
            </button>
          </div>
        </nav>
        <div className="hero-eyebrow">
          <span className="status-dot" /> THE EXAM REVIEW STUDIO{" "}
          <span>BUILT AROUND TEACHERS</span>
        </div>
        <h1 className="hero-heading">
          <Glyphs text="Less admin." />
          <Glyphs text="More insight." />
          <span className="hero-outline">
            <Glyphs text="Your judgement." />
            <DrawLine />
          </span>
        </h1>
        <div className="hero-bottom">
          <p>
            From the first scanned page
            <br />
            to the final “well done”.
            <br />
            <strong>A clearer way to mark.</strong>
          </p>
          <Pill light onClick={() => navigate("overview")}>
            Explore the workspace
          </Pill>
          <a className="scroll-cue" href="#inside">
            SCROLL TO EXPLORE
          </a>
        </div>
        <MarkTokens reduced={reduced} />
        <div className="hero-index">
          <span>MARKA / EXAMINATION STUDIO</span>
          <span>01 — 06</span>
          <span>DESIGNED FOR HUMAN JUDGEMENT</span>
        </div>
      </section>

      <section className="statement-section" id="inside" data-scroll-motion>
        <div className="statement-sticky">
          <ConstructionDrawing />
          <h2
            className="statement-text"
            aria-label="Marka reads handwritten answers, checks them against your rubric, and shows you why every mark was suggested."
          >
            {[
              "Marka reads handwritten answers,",
              "checks them against your rubric,",
              "and shows you why every",
              "mark was suggested.",
            ].map((line, i) => (
              <span className="statement-mask" key={line}>
                <span style={{ "--line": i } as CSSProperties}>{line}</span>
              </span>
            ))}
          </h2>
          <p className="statement-sub" data-reveal>
            Handwritten steps, diagrams and the almost-right answer. The AI
            suggests; the teacher has the last word.
          </p>
        </div>
      </section>

      <section
        className="capabilities section-space"
        id="experience"
        data-scroll-motion
      >
        <div className="section-eyebrow" data-reveal>
          <span>02 / INSIDE THE STUDIO</span>
          <span>ONE WORKFLOW. EVERY DETAIL.</span>
        </div>
        <div className="section-heading" data-reveal>
          <h2>
            Good work.
            <br />
            <em>Clearly seen.</em>
          </h2>
          <Pill onClick={() => navigate("review")}>Take a closer look</Pill>
        </div>
        <DrawLine variant="ribbon" />
        <div className="case-grid">
          <button
            className="case-card case-review"
            data-reveal
            data-pointer
            data-scroll-motion
            onClick={() => navigate("review")}
          >
            <div className="case-heading">
              <span>01 / THE REVIEW DESK</span>
            </div>
            <div className="case-art review-art">
              <LiquidReveal />
              <div className="art-sheet">
                <span>CS203 / QUESTION 01</span>
                <h3>Show your working.</h3>
                <div className="handwriting">Y = A · B</div>
                <Circuit />
                <div className="red-pencil">look for the inversion</div>
              </div>
              <span className="floating-note">
                YOUR DECISION{" "}
                <b>
                  8 <small>/ 10</small>
                </b>
                <span>2 of 3 criteria confirmed</span>
              </span>
            </div>
            <div className="case-caption">
              <h3>Every step tells a story.</h3>
              <p>Original answer. Clear criteria. A decision you own.</p>
            </div>
          </button>
          <button
            className="case-card case-intake"
            data-reveal
            data-pointer
            data-scroll-motion
            onClick={() => navigate("intake")}
          >
            <div className="case-heading">
              <span>02 / SCAN INTAKE</span>
            </div>
            <div className="case-art intake-art">
              <div className="scan-page">
                <span>EXAMINATION BOOKLET</span>
                <div className="scan-lines" />
                <div className="scan-lines short" />
                <div className="scan-lines" />
                <span className="scan-corner tl" />
                <span className="scan-corner tr" />
                <span className="scan-corner bl" />
                <span className="scan-corner br" />
              </div>
              <div className="scan-sweep" />
              <span className="scan-caption">A PLACE FOR EVERY PAGE</span>
            </div>
            <div className="case-caption">
              <h3>A clearer starting point.</h3>
              <p>Bring the pages in. Keep the next step in sight.</p>
            </div>
          </button>
          <button
            className="case-card case-rubric"
            data-reveal
            data-pointer
            data-scroll-motion
            onClick={() => navigate("rubrics")}
          >
            <div className="case-heading">
              <span>03 / YOUR MARKING RUBRIC</span>
            </div>
            <div className="case-art rubric-art">
              {["The expression", "The truth table", "The diagram"].map(
                (v, i) => (
                  <div
                    key={v}
                    className="rubric-slip"
                    style={{ "--i": i } as CSSProperties}
                  >
                    <span>0{i + 1}</span>
                    {v}
                    <b>
                      {[3, 4, 3][i]} <small>marks</small>
                    </b>
                  </div>
                ),
              )}
              <span className="scribble">fair from the first mark.</span>
            </div>
            <div className="case-caption">
              <h3>Your standard, made explicit.</h3>
              <p>A shared reference for every marking decision.</p>
            </div>
          </button>
          <button
            className="case-card case-feedback"
            data-reveal
            data-pointer
            data-scroll-motion
            onClick={() => navigate("results")}
          >
            <div className="case-heading">
              <span>04 / RESULTS & FEEDBACK</span>
            </div>
            <div className="case-art results-art">
              <span>THE CLASS AT A GLANCE</span>
              <div className="big-result">
                {average}
                <small>/20</small>
              </div>
              <div className="mini-chart" aria-hidden="true">
                {[55, 70, 48, 90, 67, 76, 52, 85, 62, 78].map((v, i) => (
                  <i
                    key={i}
                    style={{ "--bar": `${v}%`, "--i": i } as CSSProperties}
                  />
                ))}
              </div>
              <span>ILLUSTRATIVE DISTRIBUTION</span>
            </div>
            <div className="case-caption">
              <h3>Marks with meaning.</h3>
              <p>From the class overview to the individual next step.</p>
            </div>
          </button>
        </div>
      </section>

      <section className="archive section-space" data-scroll-motion>
        <div className="section-eyebrow" data-reveal>
          <span>03 / FIND YOUR STARTING POINT</span>
          <span>A HANDS-ON PRODUCT TOUR</span>
        </div>
        <h2 data-reveal>
          Meet your
          <br />
          <em>new marking desk.</em>
        </h2>
        <div className="archive-grid">
          <div className="archive-list">
            {journeys.map((j, i) => (
              <button
                key={j.tag}
                className={archive === i ? "selected" : ""}
                onPointerEnter={() => setArchive(i)}
                onFocus={() => setArchive(i)}
                onClick={() => {
                  setArchive(i);
                  navigate(j.view);
                }}
              >
                <span>0{i + 1}</span>
                <span>{j.label}</span>
              </button>
            ))}
          </div>
          <div className="archive-preview" data-pointer>
            <div className="preview-shadow shadow-one" />
            <div className="preview-shadow shadow-two" />
            <div className="preview-paper" key={archive}>
              <span>{journeys[archive].tag}</span>
              <h3>{journeys[archive].title}</h3>
              <p>{journeys[archive].copy}</p>
              <div className="preview-stamp">
                MARKA
                <br />
                STUDIO
              </div>
              <div className="preview-bottom">
                <span>
                  {archive === 0
                    ? `${pending} scripts awaiting review`
                    : "Your next step starts here"}
                </span>
                <button
                  className="nav-pill nav-pill-ink"
                  aria-label={`Open ${journeys[archive].label.toLowerCase()}`}
                  onClick={() => navigate(journeys[archive].view)}
                >
                  <Roll text="open." />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="services" id="workflow">
        <h2 className="services-title" data-reveal>
          How it works
        </h2>
        <div className="services-stack">
          {stageTitles.map((title, i) => (
            <article
              className="service-card"
              id={`workflow-card-${i}`}
              key={title}
              data-scroll-motion
              style={{ "--i": i } as CSSProperties}
            >
              <span className="service-num">0{i + 1}</span>
              <h3>{title}</h3>
              <p>{stageCopy[i]}</p>
              <Pill onClick={() => navigate(stageViews[i])}>
                {
                  [
                    "open scan intake",
                    "build your rubric",
                    "enter review desk",
                    "view class results",
                  ][i]
                }
              </Pill>
              <span className="service-meta">
                {
                  [
                    "PDF / JPG / PNG",
                    "QUESTION / CRITERION / MARK",
                    "EVIDENCE / FEEDBACK / APPROVAL",
                    "REVIEW / RELEASE / REFLECT",
                  ][i]
                }
              </span>
              <ConstructionDrawing variant="card" />
            </article>
          ))}
        </div>
      </section>

      <section className="cta-section" data-reveal>
        <div className="section-eyebrow">
          <span>05 / YOUR NEXT MOVE</span>
          <span>LET’S MAKE A START</span>
        </div>
        <div className="cta-content" key={step}>
          {step === 0 ? (
            <>
              <h2>
                I need <br />
                to <em>…</em>
              </h2>
              <div className="reel-wrap">
                <div className="reel-controls">
                  <button
                    className="reel-step"
                    aria-label="Previous starting point"
                    onClick={() => setNeed((need + 3) % 4)}
                  >
                    prev.
                  </button>
                  <span>0{need + 1} / 04</span>
                  <button
                    className="reel-step"
                    aria-label="Next starting point"
                    onClick={() => setNeed((need + 1) % 4)}
                  >
                    next.
                  </button>
                </div>
                <div
                  className="reel"
                  role="group"
                  aria-label="Choose a starting point"
                  onPointerDown={(e) => setPointerStart(e.clientY)}
                  onPointerUp={(e) => {
                    if (
                      pointerStart !== null &&
                      Math.abs(e.clientY - pointerStart) > 30
                    )
                      setNeed((need + (e.clientY < pointerStart ? 1 : 3)) % 4);
                    setPointerStart(null);
                  }}
                >
                  <div
                    className="reel-track"
                    style={{
                      transform: `translateY(calc(64px - ${need * 80}px))`,
                    }}
                  >
                    {journeys.map((j, i) => (
                      <button
                        key={j.tag}
                        tabIndex={need === i ? 0 : -1}
                        aria-pressed={need === i}
                        onClick={() => setNeed(i)}
                      >
                        {j.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <Pill onClick={() => setStep(1)}>next</Pill>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!courseDraft.trim()) {
                  setError("Add a course name to continue.");
                  return;
                }
                onCourse(courseDraft.trim());
                navigate(journeys[need].view);
              }}
            >
              <button
                type="button"
                className="text-link"
                onClick={() => setStep(0)}
              >
                Choose another starting point
              </button>
              <h2>
                Make it
                <br />
                <em>your desk.</em>
              </h2>
              <label htmlFor="course-name">COURSE NAME</label>
              <input
                id="course-name"
                maxLength={80}
                value={courseDraft}
                onChange={(e) => {
                  setCourseDraft(e.target.value);
                  setError("");
                }}
                aria-describedby={error ? "course-error" : undefined}
              />
              {error && (
                <p className="form-error" id="course-error">
                  {error}
                </p>
              )}
              <p>
                {journeys[need].label} · Six sample scripts are ready to
                explore.
              </p>
              <Pill type="submit">let’s begin</Pill>
            </form>
          )}
        </div>
        <div className="cta-note">
          <span>AI-ASSISTED · TEACHER-APPROVED</span>
          <span>OCR, course-grounded AI, your final call.</span>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-top">
          <p>
            A little less marking friction.
            <br />
            <strong>A lot more clarity.</strong>
          </p>
          <div>
            <button onClick={() => navigate("research")}>
              About the project
            </button>
            <button onClick={() => navigate("student")}>
              Student results
            </button>
            <button onClick={() => navigate("overview")}>
              Enter workspace
            </button>
          </div>
          <button
            className="back-top"
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: "instant",
              })
            }
          >
            back to top.
          </button>
        </div>
        <div className="footer-wordmark" data-scroll-motion>
          <Glyphs text="marka." />
        </div>
        <div className="footer-bottom">
          <span>© 2026 MARKA · BAHRIA UNIVERSITY</span>
          <span>MUHAMMAD ASHER & ABDUL WAHAB</span>
          <span>MADE FOR THE PEOPLE WHO MARK.</span>
        </div>
      </footer>
    </>
  );
}
