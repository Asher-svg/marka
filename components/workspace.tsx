"use client";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  ApiError,
  fileUrl,
  getToken,
  setToken,
  type Assessment,
  type AuditEntry,
  type Course,
  type Material,
  type Question,
  type Results,
  type ScriptDetail,
  type ScriptSummary,
  type StudentResult,
  type System,
  type User,
} from "../lib/api";
import {
  BarChart3,
  Eye,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Contrast,
  Download,
  FileText,
  History,
  Info,
  LayoutDashboard,
  Menu,
  RotateCw,
  ScanLine,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "./icons";
import { Dialog } from "./motion";

export type WorkView =
  | "overview"
  | "assessments"
  | "intake"
  | "review"
  | "rubrics"
  | "materials"
  | "results"
  | "activity"
  | "student";

const NAV: { view: WorkView; label: string; icon: typeof LayoutDashboard }[] =
  [
    { view: "overview", label: "Overview", icon: LayoutDashboard },
    { view: "assessments", label: "Assessments", icon: ClipboardList },
    { view: "rubrics", label: "Rubric", icon: FileText },
    { view: "materials", label: "Course materials", icon: BookOpen },
    { view: "intake", label: "Scan intake", icon: ScanLine },
    { view: "review", label: "Review desk", icon: SlidersHorizontal },
    { view: "results", label: "Results", icon: BarChart3 },
    { view: "activity", label: "Activity", icon: History },
  ];

const pct = (n: number | null | undefined) =>
  n == null ? "–" : `${Math.round(n * 100)}%`;
const num = (n: number) => (Number.isInteger(n) ? `${n}` : n.toFixed(1));
const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

// ------------------------------------------------------------------ primitives

/** Counts a number up on first show (expo-out), so totals read as live. */
function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      const e = 1 - Math.pow(1 - k, 4);
      setShown(a + (value - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{decimals ? shown.toFixed(decimals) : Math.round(shown)}</>;
}

function Button({
  children,
  kind = "quiet",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: "primary" | "secondary" | "quiet" | "plain" | "destructive";
}) {
  return (
    <button {...props} className={`ws-btn ws-btn-${kind} ${props.className || ""}`}>
      {children}
    </button>
  );
}

function Tag({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "green" | "orange" | "red" | "blue";
  children: ReactNode;
}) {
  return <span className={`ws-tag ws-tag-${tone}`}>{children}</span>;
}

function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ws-card ${className}`}>
      {(title || action) && (
        <header className="ws-card-head">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
}) {
  return (
    <div className="ws-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="ws-empty">
      <FileText size={28} />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <span className="ws-spinner" role="status">
      <i aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

function statusTag(s: ScriptSummary) {
  if (s.status === "failed") return <Tag tone="red">Failed</Tag>;
  if (s.status !== "graded") return <Tag tone="blue">Processing</Tag>;
  if (!s.readable) return <Tag tone="orange">Check scan</Tag>;
  if (s.approved === s.answers && s.answers) return <Tag tone="green">Approved</Tag>;
  if (s.needs_review) return <Tag tone="orange">Needs review</Tag>;
  return <Tag>Ready to approve</Tag>;
}

function ConfidenceMeter({ value }: { value: number }) {
  const tone = value >= 0.75 ? "green" : value >= 0.5 ? "orange" : "red";
  return (
    <span className={`ws-meter ws-meter-${tone}`} title="Recommendation confidence">
      <span className="ws-meter-track" aria-hidden="true">
        <i style={{ width: `${Math.round(value * 100)}%` }} />
      </span>
      <span>{pct(value)} confidence</span>
    </span>
  );
}

// ------------------------------------------------------------------ sign in

function SignIn({ onDone }: { onDone: (u: User) => void }) {
  const [email, setEmail] = useState("teacher@marka.test");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="ws-split">
      <section className="ws-split-art" aria-hidden="true">
        <span className="ws-wordmark">
          marka<b>.</b>
        </span>
        <h2 className="ws-split-lines">
          <span><i>Mark what</i></span>
          <span><i>matters.</i></span>
          <span><i>Keep the call.</i></span>
        </h2>
        <p>
          <span>AI-assisted marking</span>
          <span>Teacher decides</span>
        </p>
      </section>
      <div className="ws-split-form">
      <form
        className="ws-signin-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const r = await api.login(email, password);
            setToken(r.token);
            onDone(r.user);
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <p className="ws-eyebrow">Teacher workspace</p>
        <h1>Sign in</h1>
        <label className="ws-field">
          <span>Email</span>
          <input
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="ws-field">
          <span>Password</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="ws-error" role="alert">
            {error}
          </p>
        )}
        <Button kind="primary" type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
        <p className="ws-hint">
          Sample account details are in the project README.
        </p>
      </form>
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ student (public)

export function StudentLookup({ onBack }: { onBack: () => void }) {
  const [cand, setCand] = useState("");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<StudentResult | null>(null);
  const [error, setError] = useState("");
  return (
    <main className={result ? "ws-student" : "ws-split"}>
      {!result && (
        <section className="ws-split-art" aria-hidden="true">
          <span className="ws-wordmark">
            marka<b>.</b>
          </span>
          <h2 className="ws-split-lines">
            <span><i>Every mark,</i></span>
            <span><i>explained.</i></span>
          </h2>
          <p>
            <span>Student results</span>
            <span>Released by your teacher</span>
          </p>
        </section>
      )}
      <div className={result ? "" : "ws-split-form"}>
      <button className="ws-back" onClick={onBack}>
        <ChevronLeft size={18} /> Marka
      </button>
      {!result ? (
        <form
          className="ws-signin-card"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              setResult(await api.studentResult(cand, code));
            } catch (err) {
              setError((err as Error).message);
            }
          }}
        >
          <p className="ws-eyebrow">Students</p>
          <h1>See your result</h1>
          <p className="ws-hint">
            Your teacher shares an access code when results are released.
          </p>
          <label className="ws-field">
            <span>Candidate number</span>
            <input value={cand} onChange={(e) => setCand(e.target.value)} required inputMode="numeric" />
          </label>
          <label className="ws-field">
            <span>Access code</span>
            <input value={code} onChange={(e) => setCode(e.target.value)} required autoCapitalize="characters" />
          </label>
          {error && <p className="ws-error" role="alert">{error}</p>}
          <Button kind="primary" type="submit">View result</Button>
        </form>
      ) : (
        <div className="ws-student-result">
          <p className="ws-eyebrow">
            {result.course_code} · {result.assessment}
          </p>
          <h1>
            {num(result.total)}
            <small> / {num(result.max)}</small>
          </h1>
          <p className="ws-lede">
            {result.percent}% · Grade {result.grade} · Candidate {result.candidate_no}
          </p>
          {result.questions.map((q) => (
            <Card key={q.number} title={`Question ${q.number} · ${num(q.total)} / ${num(q.max)}`}>
              <p className="ws-muted">{q.prompt}</p>
              <ul className="ws-rows">
                {q.criteria.map((c) => (
                  <li key={c.label}>
                    <span>{c.label}</span>
                    <b>
                      {num(c.score)} / {num(c.max)}
                    </b>
                  </li>
                ))}
              </ul>
              {q.feedback && <p className="ws-feedback">{q.feedback}</p>}
            </Card>
          ))}
          <div className="ws-actions">
            <Button onClick={() => api.studentPdf(cand, code)}>
              <Download size={18} /> Download PDF
            </Button>
            <Button kind="plain" onClick={() => setResult(null)}>Done</Button>
          </div>
        </div>
      )}
      </div>
    </main>
  );
}

// ------------------------------------------------------------------ main workspace

export function Workspace({
  view,
  go,
  home,
}: {
  view: WorkView;
  go: (v: WorkView) => void;
  home: () => void;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [system, setSystem] = useState<System | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [aid, setAid] = useState<number | null>(null);
  const [current, setCurrent] = useState<Assessment | null>(null);
  const [scripts, setScripts] = useState<ScriptSummary[]>([]);
  const [toast, setToast] = useState("");
  const [fatal, setFatal] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [reviewScript, setReviewScript] = useState<number | null>(null);

  const notify = useCallback((m: string) => setToast(m), []);
  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) {
      setToken("");
      setUser(null);
      return;
    }
    setToast((e as Error).message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!getToken()) {
      setChecked(true);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setToken("");
        else setFatal(e.message);
      })
      .finally(() => setChecked(true));
  }, []);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const list = await api.assessments();
      setAssessments(list);
      let id = aid;
      if (!id || !list.some((a) => a.id === id)) {
        const saved = Number(localStorage.getItem("marka-assessment"));
        id = list.find((a) => a.id === saved)?.id ?? list[0]?.id ?? null;
        setAid(id);
      }
      if (id) {
        const [a, s] = await Promise.all([api.assessment(id), api.scripts(id)]);
        setCurrent(a);
        setScripts(s);
      } else {
        setCurrent(null);
        setScripts([]);
      }
    } catch (e) {
      fail(e);
    }
  }, [user, aid, fail]);

  useEffect(() => {
    if (user) {
      refresh();
      api.system().then(setSystem).catch(fail);
    }
  }, [user, aid, refresh, fail]);

  // Poll while the pipeline is working.
  const busy = scripts.some((s) => s.status === "uploaded" || s.status === "processing");
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [busy, refresh]);

  useEffect(() => {
    setNavOpen(false);
  }, [view]);

  if (view === "student") return <StudentLookup onBack={home} />;
  if (!checked) return <div className="ws-boot"><Spinner label="Opening your workspace…" /></div>;
  if (fatal)
    return (
      <div className="ws-boot">
        <EmptyState title="Marka can't reach its server" action={<Button kind="primary" onClick={() => location.reload()}>Try again</Button>}>
          {fatal}
        </EmptyState>
      </div>
    );
  if (!user) return <SignIn onDone={setUser} />;

  const pickAssessment = (id: number) => {
    setAid(id);
    setReviewScript(null);
    try {
      localStorage.setItem("marka-assessment", String(id));
    } catch {}
  };
  const openReview = (scriptId: number) => {
    setReviewScript(scriptId);
    go("review");
  };

  const p = current?.progress;
  const title = NAV.find((n) => n.view === view)?.label || "";
  const navIndex = NAV.findIndex((n) => n.view === view);

  return (
    <div className="ws" data-nav-open={navOpen} data-view={view}>
      <aside className="ws-sidebar" aria-label="Workspace">
        <button className="ws-wordmark" onClick={home} aria-label="Marka home">
          marka<b>.</b>
        </button>
        {assessments.length > 0 && (
          <label className="ws-field ws-switcher">
            <span>Assessment</span>
            <select value={aid ?? ""} onChange={(e) => pickAssessment(Number(e.target.value))}>
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.course_code} · {a.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <nav>
          {/* One pill slides between items instead of each item lighting up. */}
          <span
            className="ws-indicator"
            aria-hidden="true"
            style={{ transform: `translateY(${Math.max(0, navIndex) * 48}px)`, opacity: navIndex < 0 ? 0 : 1 }}
          />
          {NAV.map(({ view: v, label, icon: Icon }) => (
            <button key={v} className="ws-nav-item" aria-current={view === v ? "page" : undefined} onClick={() => go(v)}>
              <Icon size={20} />
              <span>{label}</span>
              {v === "review" && p && p.needs_review > 0 && <em aria-label={`${p.needs_review} need review`}>{p.needs_review}</em>}
            </button>
          ))}
        </nav>
        <div className="ws-sidebar-foot">
          {system && (
            <p className="ws-engine">
              <span className={`ws-dot ${system.provider === "baseline" ? "ws-dot-orange" : "ws-dot-green"}`} />
              {system.provider === "claude" ? `AI: ${system.model}` : system.provider === "local" ? `AI: ${system.model} (local)` : "AI: offline baseline"}
            </p>
          )}
          <p className="ws-user">{user.name}</p>
          <Button
            kind="plain"
            onClick={() => {
              setToken("");
              setUser(null);
            }}
          >
            Sign out
          </Button>
        </div>
      </aside>
      <div className="ws-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      <div className="ws-main-wrap">
        <header className="ws-toolbar">
          <button className="ws-icon-btn ws-nav-toggle" aria-label="Show sidebar" onClick={() => setNavOpen(true)}>
            <Menu size={22} />
          </button>
          <div className="ws-toolbar-title">
            <span>{current ? `${current.course_code} · ${current.title}` : "No assessment"}</span>
            <strong>{title}</strong>
          </div>
          {busy && <Spinner label="Processing scans…" />}
        </header>
        <main className="ws-main" id="workspace-main" tabIndex={-1} key={`${view}-${aid}`}>
          {!current && view !== "assessments" ? (
            <EmptyState title="Create your first assessment" action={<Button kind="primary" onClick={() => go("assessments")}>New assessment</Button>}>
              An assessment holds the questions, rubric and scripts for one examination.
            </EmptyState>
          ) : view === "overview" && current ? (
            <Overview a={current} scripts={scripts} system={system} go={go} openReview={openReview} />
          ) : view === "assessments" ? (
            <Assessments list={assessments} currentId={aid} pick={pickAssessment} refresh={refresh} notify={notify} fail={fail} go={go} />
          ) : view === "rubrics" && current ? (
            <RubricEditor a={current} refresh={refresh} notify={notify} fail={fail} />
          ) : view === "materials" && current ? (
            <Materials courseId={current.course_id} notify={notify} fail={fail} />
          ) : view === "intake" && current ? (
            <Intake a={current} scripts={scripts} refresh={refresh} notify={notify} fail={fail} openReview={openReview} />
          ) : view === "review" && current ? (
            <ReviewDesk a={current} scripts={scripts} initial={reviewScript} refresh={refresh} notify={notify} fail={fail} system={system} />
          ) : view === "results" && current ? (
            <ResultsView a={current} refresh={refresh} notify={notify} fail={fail} openReview={openReview} />
          ) : view === "activity" && current ? (
            <Activity a={current} fail={fail} />
          ) : null}
        </main>
      </div>
      <div className="ws-toast" role="status" aria-live="polite" data-shown={!!toast}>
        {toast}
        {toast && (
          <button aria-label="Dismiss" onClick={() => setToast("")}>
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

type Common = {
  notify: (m: string) => void;
  fail: (e: unknown) => void;
};

// ------------------------------------------------------------------ overview

function Overview({
  a,
  scripts,
  system,
  go,
  openReview,
}: {
  a: Assessment;
  scripts: ScriptSummary[];
  system: System | null;
  go: (v: WorkView) => void;
  openReview: (id: number) => void;
}) {
  const p = a.progress;
  const next = scripts.filter((s) => s.status === "graded" && s.approved < s.answers).slice(0, 5);
  const done = p.answers ? p.approved / p.answers : 0;
  return (
    <div className="ws-page">
      <section className="ws-hero-panel">
        <span className="ws-hero-ring" aria-hidden="true" />
        <p className="ws-eyebrow">{a.course_code} · {a.course_title}</p>
        <h1>{a.title}</h1>
        <div className="ws-hero-row">
          <p className="ws-lede">
            {p.scripts} scripts · {a.questions_count} questions · out of {num(a.max)} marks
          </p>
          <Button kind="primary" onClick={() => go(p.needs_review || p.approved < p.answers ? "review" : "results")}>
            {p.approved < p.answers ? "Continue reviewing" : "View results"}
          </Button>
        </div>
      </section>
      <div className="ws-stats">
        <Stat label="Approved answers" value={<><CountUp value={p.approved} /><small> / {p.answers}</small></>} detail={`${Math.round(done * 100)}% of marking done`} />
        <Stat label="Need your review" value={<CountUp value={p.needs_review} />} detail="Flagged by confidence routing" />
        <Stat label="Scan checks" value={<CountUp value={p.unreadable} />} detail="Readability to confirm" />
        <Stat label="Status" value={a.status === "released" ? "Released" : a.status === "draft" ? "Draft" : "In review"} detail={a.status === "released" ? "Students can see results" : "Hidden from students"} />
      </div>
      <div className="ws-progress" aria-label="Marking progress">
        <i style={{ width: `${done * 100}%` }} />
      </div>
      <div className="ws-grid-2">
        <Card title="Next decisions" action={<Button kind="plain" onClick={() => go("review")}>Open review desk</Button>}>
          {next.length ? (
            <ul className="ws-list">
              {next.map((s) => (
                <li key={s.id}>
                  <button className="ws-list-row" onClick={() => openReview(s.id)}>
                    <span className="ws-chip">{s.candidate_no}</span>
                    <span className="ws-list-main">
                      <b>Candidate {s.candidate_no}</b>
                      <small>
                        {s.approved}/{s.answers} approved
                        {s.min_confidence != null && ` · lowest confidence ${pct(s.min_confidence)}`}
                      </small>
                    </span>
                    {statusTag(s)}
                    <ChevronRight size={18} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ws-muted">Nothing waiting. Every processed answer has been approved.</p>
          )}
        </Card>
        <Card title="How grading runs">
          <ol className="ws-steps">
            <li><b>Clean</b> perspective, skew and contrast checks on each page.</li>
            <li><b>Read</b> OCR with {system?.ocr_engine ?? "…"} to find question regions.</li>
            <li><b>Ground</b> the rubric, reference answer and matching course passages.</li>
            <li>
              <b>Recommend</b> {system?.provider === "claude" ? `${system.model} reads each answer image` : system?.provider === "local" ? `${system.model} reads each answer image on this machine` : "the offline baseline scores OCR text"}
              {system && system.samples > 1 ? `, ${system.samples} independent passes` : ""}.
            </li>
            <li><b>Route</b> anything below {pct(system?.review_threshold ?? 0.75)} confidence to you.</li>
            <li><b>You decide.</b> Only approved marks reach grades and reports.</li>
          </ol>
          {system?.provider === "local" && (
            <p className="ws-note">
              <Info size={18} /><span>A small local vision model is grading, with no API key. Its confidence isn’t calibrated, so every answer comes to you for review. Add <code>ANTHROPIC_API_KEY</code> to <code>backend/.env</code> for stronger grading.</span>

            </p>
          )}
          {system?.provider === "baseline" && (
            <p className="ws-note">
              <Info size={18} /><span>No AI model is available, so the offline baseline makes recommendations and every answer goes to review. Start Ollama for local grading, or add <code>ANTHROPIC_API_KEY</code> to <code>backend/.env</code>.</span>

            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ assessments

function Assessments({
  list,
  currentId,
  pick,
  refresh,
  notify,
  fail,
  go,
}: Common & {
  list: Assessment[];
  currentId: number | null;
  pick: (id: number) => void;
  refresh: () => Promise<void>;
  go: (v: WorkView) => void;
}) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [course, setCourse] = useState<number | "new">("new");
  const [code, setCode] = useState("");
  const [ctitle, setCtitle] = useState("");
  const [title, setTitle] = useState("");
  const [confirm, setConfirm] = useState<Assessment | null>(null);
  useEffect(() => {
    api.courses().then((c) => {
      setCourses(c);
      if (c[0]) setCourse(c[0].id);
    }).catch(fail);
  }, [fail]);
  return (
    <div className="ws-page">
      <h1 className="ws-large-title">Assessments</h1>
      <div className="ws-grid-2">
        <Card title="Your assessments">
          {list.length ? (
            <ul className="ws-list">
              {list.map((a) => (
                <li key={a.id}>
                  <div className="ws-list-row ws-static">
                    <span className="ws-list-main">
                      <b>{a.title}</b>
                      <small>
                        {a.course_code} · {a.progress.scripts} scripts · {a.progress.approved}/{a.progress.answers} approved
                      </small>
                    </span>
                    {a.status === "released" ? <Tag tone="green">Released</Tag> : a.status === "draft" ? <Tag>Draft</Tag> : <Tag tone="blue">In review</Tag>}
                    {a.id === currentId ? (
                      <Tag tone="neutral">Open</Tag>
                    ) : (
                      <Button kind="plain" onClick={() => pick(a.id)}>Open</Button>
                    )}
                    <Button kind="plain" className="ws-danger-text" onClick={() => setConfirm(a)} aria-label={`Delete ${a.title}`}>
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ws-muted">No assessments yet.</p>
          )}
        </Card>
        <Card title="New assessment">
          <form
            className="ws-form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                let cid = course;
                if (cid === "new") {
                  const c = await api.createCourse(code, ctitle);
                  cid = c.id;
                }
                const a = await api.createAssessment(cid as number, title);
                pick(a.id);
                await refresh();
                notify("Assessment created. Add its questions and rubric next.");
                go("rubrics");
              } catch (err) {
                fail(err);
              }
            }}
          >
            <label className="ws-field">
              <span>Course</span>
              <select value={course} onChange={(e) => setCourse(e.target.value === "new" ? "new" : Number(e.target.value))}>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} · {c.title}</option>
                ))}
                <option value="new">New course…</option>
              </select>
            </label>
            {course === "new" && (
              <div className="ws-row-2">
                <label className="ws-field">
                  <span>Course code</span>
                  <input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="CS-203" />
                </label>
                <label className="ws-field">
                  <span>Course title</span>
                  <input value={ctitle} onChange={(e) => setCtitle(e.target.value)} required placeholder="Digital Logic Design" />
                </label>
              </div>
            )}
            <label className="ws-field">
              <span>Assessment title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Final examination" />
            </label>
            <Button kind="primary" type="submit">Create assessment</Button>
          </form>
        </Card>
      </div>
      {confirm && (
        <Dialog title={`Delete “${confirm.title}”?`} onClose={() => setConfirm(null)}>
          <p className="ws-muted">
            This permanently removes its rubric, {confirm.progress.scripts} uploaded scripts, AI recommendations and your marks. It can’t be undone.
          </p>
          <div className="ws-actions">
            <Button onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              kind="destructive"
              onClick={async () => {
                try {
                  await api.deleteAssessment(confirm.id);
                  setConfirm(null);
                  await refresh();
                  notify("Assessment deleted.");
                } catch (e) {
                  fail(e);
                }
              }}
            >
              Delete assessment
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ rubric

function RubricEditor({
  a,
  refresh,
  notify,
  fail,
}: Common & { a: Assessment; refresh: () => Promise<void> }) {
  const [draft, setDraft] = useState<Question[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setDraft(structuredClone(a.questions || []));
  }, [a.id, a.questions]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(a.questions || []);
  const update = (qi: number, patch: Partial<Question>) =>
    setDraft((d) => d.map((q, i) => (i === qi ? { ...q, ...patch } : q)));
  const total = draft.reduce((s, q) => s + q.criteria.reduce((t, c) => t + (Number(c.max) || 0), 0), 0);
  return (
    <div className="ws-page">
      <div className="ws-hero">
        <div>
          <h1 className="ws-large-title">Rubric</h1>
          <p className="ws-lede">
            The criteria the AI recommends against and you approve against. Out of {num(total)} marks.
          </p>
        </div>
        <div className="ws-actions">
          <Button disabled={!dirty || saving} onClick={() => setDraft(structuredClone(a.questions || []))}>Revert</Button>
          <Button
            kind="primary"
            disabled={!dirty || saving}
            onClick={async () => {
              setError("");
              const bad = draft.find((q) => !q.prompt.trim() || q.criteria.some((c) => !c.label.trim() || !(Number(c.max) > 0)));
              if (bad || !draft.length) {
                setError("Every question needs a prompt, and every criterion a name and a maximum above zero.");
                return;
              }
              setSaving(true);
              try {
                const r = await api.saveRubric(a.id, draft.map((q) => ({ ...q, criteria: q.criteria.map((c) => ({ ...c, max: Number(c.max) })) })));
                await refresh();
                notify(
                  r.changed
                    ? `Rubric saved. ${r.changed} question(s) changed${r.reopened ? `, ${r.reopened} approval(s) reopened` : ""}${r.regrading ? `, re-grading ${r.regrading} script(s)` : ""}${r.release_withdrawn ? ". Release withdrawn" : ""}.`
                    : "Rubric saved.",
                );
              } catch (e) {
                fail(e);
              } finally {
                setSaving(false);
              }
            }}
          >
            {saving ? "Saving…" : "Save rubric"}
          </Button>
        </div>
      </div>
      {a.progress.approved > 0 && dirty && (
        <p className="ws-note">
          <Info size={18} /><span>Changing a question’s criteria, prompt or reference answer clears its recommendations and approvals, then re-grades it.</span>

        </p>
      )}
      {error && <p className="ws-error" role="alert">{error}</p>}
      {draft.map((q, qi) => (
        <Card
          key={q.id ?? `new-${qi}`}
          title={`Question ${qi + 1}`}
          action={
            <Button kind="plain" className="ws-danger-text" onClick={() => setDraft((d) => d.filter((_, i) => i !== qi))}>
              Remove question
            </Button>
          }
        >
          <div className="ws-form">
            <label className="ws-field">
              <span>Question</span>
              <textarea rows={2} value={q.prompt} onChange={(e) => update(qi, { prompt: e.target.value })} />
            </label>
            <label className="ws-field">
              <span>Reference answer</span>
              <textarea rows={2} value={q.reference_answer} onChange={(e) => update(qi, { reference_answer: e.target.value })} />
            </label>
            <label className="ws-field ws-narrow">
              <span>Usually on page (optional)</span>
              <input
                type="number"
                min={1}
                value={q.page_hint ?? ""}
                onChange={(e) => update(qi, { page_hint: e.target.value ? Number(e.target.value) : null })}
              />
            </label>
            <table className="ws-table ws-rubric-table">
              <thead>
                <tr>
                  <th>Criterion</th>
                  <th>What earns the marks</th>
                  <th>Max</th>
                  <th><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {q.criteria.map((c, ci) => {
                  const setC = (patch: Partial<typeof c>) =>
                    update(qi, { criteria: q.criteria.map((x, j) => (j === ci ? { ...x, ...patch } : x)) });
                  return (
                    <tr key={c.id ?? `c-${ci}`}>
                      <td><input aria-label="Criterion name" value={c.label} onChange={(e) => setC({ label: e.target.value })} /></td>
                      <td><input aria-label="What earns the marks" value={c.description} onChange={(e) => setC({ description: e.target.value })} /></td>
                      <td><input aria-label="Maximum marks" type="number" min={0.5} step={0.5} value={c.max} onChange={(e) => setC({ max: Number(e.target.value) })} /></td>
                      <td>
                        <button
                          className="ws-icon-btn"
                          aria-label={`Remove ${c.label || "criterion"}`}
                          disabled={q.criteria.length === 1}
                          onClick={() => update(qi, { criteria: q.criteria.filter((_, j) => j !== ci) })}
                        >
                          <X size={18} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Button kind="plain" onClick={() => update(qi, { criteria: [...q.criteria, { label: "", description: "", max: 1 }] })}>
              Add criterion
            </Button>
          </div>
        </Card>
      ))}
      <Button
        onClick={() =>
          setDraft((d) => [...d, { prompt: "", reference_answer: "", page_hint: null, criteria: [{ label: "", description: "", max: 1 }] }])
        }
      >
        Add question
      </Button>
    </div>
  );
}

// ------------------------------------------------------------------ materials

function Materials({ courseId, notify, fail }: Common & { courseId: number }) {
  const [items, setItems] = useState<Material[]>([]);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ source: string; text: string; score: number; page: number | null }[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const load = useCallback(() => api.materials(courseId).then(setItems).catch(fail), [courseId, fail]);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <div className="ws-page">
      <div className="ws-hero">
        <div>
          <h1 className="ws-large-title">Course materials</h1>
          <p className="ws-lede">Notes and reference texts the grader retrieves from for each answer.</p>
        </div>
        <Button kind="primary" disabled={uploading} onClick={() => input.current?.click()}>
          <Upload size={18} /> {uploading ? "Indexing…" : "Add materials"}
        </Button>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept=".pdf,.txt,.md"
          onChange={async (e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (!files.length) return;
            setUploading(true);
            try {
              const r = await api.uploadMaterials(courseId, files);
              notify(`${r.length} file(s) indexed into ${r.reduce((s, m) => s + m.chunks, 0)} passages.`);
              load();
            } catch (err) {
              fail(err);
            } finally {
              setUploading(false);
            }
          }}
        />
      </div>
      <div className="ws-grid-2">
        <Card title="Library">
          {items.length ? (
            <ul className="ws-list">
              {items.map((m) => (
                <li key={m.id}>
                  <div className="ws-list-row ws-static">
                    <FileText size={20} />
                    <span className="ws-list-main">
                      <b>{m.filename}</b>
                      <small>
                        {m.chunks} passages · {Math.max(1, Math.round(m.size / 1024))} KB
                      </small>
                    </span>
                    <button
                      className="ws-icon-btn"
                      aria-label={`Remove ${m.filename}`}
                      onClick={async () => {
                        try {
                          await api.deleteMaterial(m.id);
                          notify(`${m.filename} removed.`);
                          load();
                        } catch (err) {
                          fail(err);
                        }
                      }}
                    >
                      <X size={18} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No materials yet">Add PDF, TXT or Markdown notes. Scanned images have no text layer, so use their text version.</EmptyState>
          )}
        </Card>
        <Card title="Try retrieval">
          <form
            className="ws-search"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!q.trim()) return;
              try {
                setHits(await api.search(courseId, q));
              } catch (err) {
                fail(err);
              }
            }}
          >
            <Search size={18} />
            <input aria-label="Search course materials" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. NAND truth table" />
            <Button type="submit">Search</Button>
          </form>
          {hits && (hits.length ? (
            <ol className="ws-passages">
              {hits.map((h, i) => (
                <li key={i}>
                  <small>{h.source}{h.page ? ` · p.${h.page}` : ""} · relevance {h.score}</small>
                  <p>{h.text}</p>
                </li>
              ))}
            </ol>
          ) : <p className="ws-muted">No passage matched.</p>)}
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ intake

function Intake({
  a,
  scripts,
  refresh,
  notify,
  fail,
  openReview,
}: Common & {
  a: Assessment;
  scripts: ScriptSummary[];
  refresh: () => Promise<void>;
  openReview: (id: number) => void;
}) {
  const [mode, setMode] = useState<"each" | "one">("each");
  const [cand, setCand] = useState("");
  const [name, setName] = useState("");
  const [drag, setDrag] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<ScriptSummary | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const send = async (files: File[]) => {
    setError("");
    const ok = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!files.length) return;
    if (files.some((f) => !ok.includes(f.type))) {
      setError("Use PDF, JPG, PNG or WebP files. Nothing was uploaded.");
      return;
    }
    setUploading(true);
    try {
      const r = await api.upload(a.id, files, mode, cand, name);
      notify(`${r.length} script(s) uploaded. Processing has started.`);
      setCand("");
      setName("");
      await refresh();
    } catch (e) {
      fail(e);
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="ws-page">
      <h1 className="ws-large-title">Scan intake</h1>
      {!a.questions_count && (
        <p className="ws-note"><Info size={18} /><span>Add questions to the rubric before uploading scripts.</span>
</p>
      )}
      <Card>
        <div className="ws-segment" role="radiogroup" aria-label="How files map to scripts">
          <button role="radio" aria-checked={mode === "each"} onClick={() => setMode("each")}>One script per file</button>
          <button role="radio" aria-checked={mode === "one"} onClick={() => setMode("one")}>All files are one script</button>
        </div>
        {mode === "one" && (
          <div className="ws-row-2">
            <label className="ws-field">
              <span>Candidate number</span>
              <input value={cand} onChange={(e) => setCand(e.target.value)} placeholder="Next free number" />
            </label>
            <label className="ws-field">
              <span>Student name (optional)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          </div>
        )}
        <div
          className="ws-drop"
          data-drag={drag}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            send(Array.from(e.dataTransfer.files));
          }}
        >
          <Upload size={30} />
          <h3>{uploading ? "Uploading…" : "Drop scanned scripts here"}</h3>
          <p>PDF, JPG, PNG or WebP, up to 50 MB each. {mode === "each" ? "Digits in a file name become the candidate number." : "Files become pages in the order selected."}</p>
          <div className="ws-actions">
            <Button kind="primary" disabled={uploading || !a.questions_count} onClick={() => input.current?.click()}>Choose files</Button>
            <Button disabled={uploading || !a.questions_count} onClick={() => camera.current?.click()}>Take photo</Button>
          </div>
          <input ref={input} type="file" hidden multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { send(Array.from(e.target.files || [])); e.target.value = ""; }} />
          <input ref={camera} type="file" hidden accept="image/*" capture="environment" onChange={(e) => { send(Array.from(e.target.files || [])); e.target.value = ""; }} />
        </div>
        {error && <p className="ws-error" role="alert">{error}</p>}
      </Card>
      <Card title={`Scripts (${scripts.length})`}>
        {scripts.length ? (
          <div className="ws-table-wrap">
            <table className="ws-table">
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Pages</th>
                  <th>Scan quality</th>
                  <th>Status</th>
                  <th><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {scripts.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.candidate_no}</b>
                      {s.student_name && <small className="ws-block">{s.student_name}</small>}
                    </td>
                    <td>{s.pages}</td>
                    <td>
                      {s.status !== "graded" ? "–" : s.quality_issues.length ? (
                        <span className="ws-block">
                          <small>{s.quality_issues.join(" · ")}</small>
                          {s.readable_confirmed ? (
                            <small className="ws-ok"><Check size={14} /> Confirmed readable</small>
                          ) : null}
                        </span>
                      ) : (
                        <small className="ws-ok"><Check size={14} /> Passed</small>
                      )}
                    </td>
                    <td>{statusTag(s)}{s.error && <small className="ws-block ws-error-text">{s.error}</small>}</td>
                    <td className="ws-cell-actions">
                      {s.status === "graded" && <Button kind="plain" onClick={() => openReview(s.id)}>Review</Button>}
                      {(s.status === "failed" || (s.status === "graded" && s.approved === 0)) && (
                        <Button kind="plain" onClick={async () => { try { await api.reprocess(s.id); await refresh(); } catch (e) { fail(e); } }}>
                          <RotateCw size={16} /> Re-run
                        </Button>
                      )}
                      <Button kind="plain" className="ws-danger-text" onClick={() => setConfirmDelete(s)}>Delete</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No scripts yet">Upload scans above. Each page is straightened, checked and read before grading.</EmptyState>
        )}
      </Card>
      {confirmDelete && (
        <Dialog title={`Delete candidate ${confirmDelete.candidate_no}?`} onClose={() => setConfirmDelete(null)}>
          <p className="ws-muted">The scan, its AI recommendations and your marks for this script are removed permanently.</p>
          <div className="ws-actions">
            <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button kind="destructive" onClick={async () => {
              try {
                await api.deleteScript(confirmDelete.id);
                setConfirmDelete(null);
                await refresh();
                notify("Script deleted.");
              } catch (e) {
                fail(e);
              }
            }}>Delete script</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ review desk

function ReviewDesk({
  a,
  scripts,
  initial,
  refresh,
  notify,
  fail,
  system,
}: Common & {
  a: Assessment;
  scripts: ScriptSummary[];
  initial: number | null;
  refresh: () => Promise<void>;
  system: System | null;
}) {
  const [filter, setFilter] = useState<"todo" | "all">("todo");
  const [query, setQuery] = useState("");
  const [blind, setBlind] = useState(true);
  const [sid, setSid] = useState<number | null>(initial);
  const [detail, setDetail] = useState<ScriptDetail | null>(null);
  const [qi, setQi] = useState(0);
  const [tab, setTab] = useState<"answer" | "page" | "evidence">("answer");
  const [scores, setScores] = useState<Record<number, number>>({});
  const [feedback, setFeedback] = useState("");
  const [zoom, setZoom] = useState(1);
  const [contrast, setContrast] = useState(false);
  const [processed, setProcessed] = useState(true);
  const [saving, setSaving] = useState(false);
  const [bulk, setBulk] = useState(false);
  const [stamp, setStamp] = useState(false);
  // "Mark first": hide the AI suggestion until the teacher has scored the
  // answer, to counter anchoring and automation bias (teachers measurably
  // follow AI-labelled marks, even wrong ones).
  const [markFirst, setMarkFirst] = useState(() => {
    try {
      return localStorage.getItem("marka-mark-first") === "1";
    } catch {
      return false;
    }
  });
  const [revealed, setRevealed] = useState<number[]>([]);
  const [touched, setTouched] = useState(false);

  const graded = scripts.filter((s) => s.status === "graded");
  const queue = graded.filter(
    (s) =>
      (filter === "all" || s.approved < s.answers) &&
      `${s.candidate_no} ${blind ? "" : s.student_name}`.toLowerCase().includes(query.toLowerCase()),
  );
  useEffect(() => {
    if (initial) setSid(initial);
  }, [initial]);
  useEffect(() => {
    if ((sid == null || !graded.some((s) => s.id === sid)) && queue[0]) setSid(queue[0].id);
  }, [sid, graded, queue]);

  const load = useCallback(
    async (id: number, keepQuestion = false) => {
      try {
        const d = await api.script(id);
        setDetail(d);
        if (!keepQuestion) {
          const first = d.questions.findIndex((q) => !q.answer?.mark?.approved);
          setQi(first < 0 ? 0 : first);
        }
      } catch (e) {
        fail(e);
      }
    },
    [fail],
  );
  useEffect(() => {
    if (sid) load(sid);
  }, [sid, load]);

  const q = detail?.questions[qi];
  const ans = q?.answer;
  const ev = ans?.evaluation;
  const mark = ans?.mark;
  const hideAI = !!(markFirst && ans && ev && !mark?.approved && !mark?.modified_from_ai && !revealed.includes(ans.id));
  useEffect(() => {
    const m: Record<number, number> = {};
    // While the AI is hidden, start from zero rather than from its marks.
    if (!hideAI) (mark?.scores || ev?.scores || []).forEach((s) => (m[s.criterion_id] = s.score));
    setScores(m);
    setFeedback(hideAI ? "" : (mark?.feedback ?? ev?.feedback ?? ""));
    setZoom(1);
    setContrast(false);
    setTouched(false);
  }, [ans?.id, mark, ev, hideAI]);

  const total = Object.values(scores).reduce((s, v) => s + v, 0);
  const readable = detail?.readable ?? true;
  const aiScore = (cid: number) => ev?.scores.find((s) => s.criterion_id === cid);
  const page = detail?.page_list.find((p) => p.id === ans?.page_id) || detail?.page_list[0];

  async function save(approve: boolean) {
    if (!ans || !q) return;
    setSaving(true);
    try {
      await api.saveMark(ans.id, q.criteria.map((c) => ({ criterion_id: c.id!, score: scores[c.id!] ?? 0 })), feedback, approve);
      // Confirm the decision the moment the server accepts it; refreshing
      // counts can follow.
      if (approve) {
        setStamp(true);
        setTimeout(() => setStamp(false), 1100);
      }
      await refresh();
      if (approve) {
        notify(`Candidate ${detail!.candidate_no}, question ${q.number} approved at ${num(total)}/${num(q.max)}.`);
        const nextQ = detail!.questions.findIndex((x, i) => i !== qi && !x.answer?.mark?.approved);
        if (nextQ >= 0) {
          await load(detail!.id, true);
          setQi(nextQ);
        } else {
          const nextS = queue.find((s) => s.id !== detail!.id);
          if (nextS) setSid(nextS.id);
          else await load(detail!.id, true);
        }
      } else {
        notify("Marks saved as a draft.");
        await load(detail!.id, true);
      }
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
    }
  }

  // Keyboard: [ and ] switch question, ⌘/Ctrl+Enter approves.
  const saveRef = useRef(save);
  const hideAIRef = useRef(hideAI);
  const touchedRef = useRef(touched);
  useEffect(() => {
    saveRef.current = save;
    hideAIRef.current = hideAI;
    touchedRef.current = touched;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (!(hideAIRef.current && !touchedRef.current)) saveRef.current(true);
        return;
      }
      if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "]" && detail) setQi((i) => Math.min(detail.questions.length - 1, i + 1));
      if (e.key === "[") setQi((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detail]);

  const confident = graded.reduce((n, s) => n + (s.readable ? s.answers - s.approved - s.needs_review : 0), 0);

  if (!graded.length)
    return (
      <div className="ws-page">
        <EmptyState title="Nothing to review yet">Upload scripts in Scan intake. They appear here once processed.</EmptyState>
      </div>
    );

  return (
    <div className="ws-review">
      <aside className="ws-queue" aria-label="Script queue">
        <div className="ws-segment ws-segment-sm" role="radiogroup" aria-label="Filter scripts">
          <button role="radio" aria-checked={filter === "todo"} onClick={() => setFilter("todo")}>To review</button>
          <button role="radio" aria-checked={filter === "all"} onClick={() => setFilter("all")}>All</button>
        </div>
        <div className="ws-search ws-search-sm">
          <Search size={16} />
          <input aria-label="Find candidate" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find candidate" />
        </div>
        <label className="ws-switch">
          <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} />
          <span>Hide names while marking</span>
        </label>
        <label className="ws-switch">
          <input
            type="checkbox"
            checked={markFirst}
            onChange={(e) => {
              setMarkFirst(e.target.checked);
              try {
                localStorage.setItem("marka-mark-first", e.target.checked ? "1" : "0");
              } catch {}
            }}
          />
          <span>Mark before seeing AI</span>
        </label>
        {confident > 0 && (
          <Button className="ws-full" onClick={() => setBulk(true)}>
            <ShieldCheck size={18} /> Accept {confident} confident
          </Button>
        )}
        <ul className="ws-queue-list">
          {queue.map((s) => (
            <li key={s.id}>
              <button aria-current={s.id === sid ? "true" : undefined} onClick={() => setSid(s.id)}>
                <span className="ws-list-main">
                  <b>Candidate {s.candidate_no}</b>
                  <small>{blind ? `${s.approved}/${s.answers} approved` : s.student_name || "No name"}</small>
                </span>
                {statusTag(s)}
              </button>
            </li>
          ))}
          {!queue.length && <li className="ws-muted ws-pad">All caught up.</li>}
        </ul>
      </aside>

      {sid != null && (!detail || detail.id !== sid) && (
        <>
          <section className="ws-viewer" aria-busy="true" aria-label="Loading answer">
            <div className="ws-skeleton" style={{ height: 38, width: "60%" }} />
            <div className="ws-skeleton" style={{ height: 20, width: "80%" }} />
            <div className="ws-skeleton" style={{ flex: 1, minHeight: 300 }} />
          </section>
          <section className="ws-inspector" aria-busy="true" aria-label="Loading marks">
            <div className="ws-skeleton" style={{ height: 56, width: "50%" }} />
            <div className="ws-skeleton" style={{ height: 120 }} />
            <div className="ws-skeleton" style={{ height: 90 }} />
            <div className="ws-skeleton" style={{ height: 90 }} />
          </section>
        </>
      )}
      {detail && detail.id === sid && q && (
        <>
          <section className="ws-viewer" aria-label="Student answer">
            <div className="ws-viewer-head">
              <div className="ws-segment ws-segment-sm" role="tablist" aria-label="Question">
                {detail.questions.map((x, i) => (
                  <button key={x.id} role="tab" aria-selected={i === qi} onClick={() => setQi(i)}>
                    Q{x.number} {x.answer?.mark?.approved && <Check size={14} />}
                  </button>
                ))}
              </div>
              <div className="ws-segment ws-segment-sm" role="tablist" aria-label="View">
                <button role="tab" aria-selected={tab === "answer"} onClick={() => setTab("answer")}>Answer</button>
                <button role="tab" aria-selected={tab === "page"} onClick={() => setTab("page")}>Full page</button>
                <button role="tab" aria-selected={tab === "evidence"} onClick={() => setTab("evidence")}>Evidence</button>
              </div>
            </div>
            <p className="ws-question"><b>Q{q.number}.</b> {q.prompt}</p>
            {!readable && (
              <div className="ws-banner ws-banner-orange" role="alert">
                <span>
                  <b>Check this scan.</b> {detail.quality_issues.join(" · ")}. Confirm you can read it before approving. Enhancing contrast doesn’t count as confirmation.
                </span>
                <Button onClick={async () => { try { await api.patchScript(detail.id, { readable_confirmed: true }); await refresh(); await load(detail.id, true); notify("Readability confirmed and recorded."); } catch (e) { fail(e); } }}>
                  I can read it
                </Button>
              </div>
            )}
            {tab !== "evidence" ? (
              <>
                <div className="ws-viewer-tools">
                  <button className="ws-icon-btn" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><ZoomOut size={20} /></button>
                  <span className="ws-zoom">{Math.round(zoom * 100)}%</span>
                  <button className="ws-icon-btn" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}><ZoomIn size={20} /></button>
                  <button className="ws-icon-btn" aria-label="Increase contrast" aria-pressed={contrast} onClick={() => setContrast((c) => !c)}><Contrast size={20} /></button>
                  {tab === "page" && (
                    <label className="ws-switch ws-switch-inline">
                      <input type="checkbox" checked={processed} onChange={(e) => setProcessed(e.target.checked)} />
                      <span>Cleaned</span>
                    </label>
                  )}
                </div>
                <div className="ws-canvas">
                  <img
                    key={`${tab}-${processed}-${ans?.id}`}
                    ref={(el) => {
                      if (el?.complete && el.naturalWidth) el.dataset.loaded = "true";
                    }}
                    onLoad={(e) => (e.currentTarget.dataset.loaded = "true")}
                    style={{ width: `${zoom * 100}%`, filter: contrast ? "contrast(1.8) brightness(1.05)" : undefined }}
                    src={fileUrl(tab === "answer" ? ans?.crop : processed ? page?.processed : page?.original)}
                    alt={`Candidate ${detail.candidate_no}, question ${q.number}${tab === "page" ? ", full page" : ""}`}
                  />
                </div>
                {page && (
                  <p className="ws-caption">
                    Page {page.number} · skew corrected {num(page.quality.skew ?? 0)}°{page.quality.perspective ? " · perspective flattened" : ""} · sharpness {Math.round(page.quality.blur ?? 0)} · OCR confidence {pct(page.ocr_confidence)}
                  </p>
                )}
              </>
            ) : (
              <div className="ws-evidence">
                <h3>Transcription</h3>
                <pre>{ev?.transcription || ans?.ocr_text || "No text was read from this answer."}</pre>
                <h3>Course passages used</h3>
                {ev?.sources.length ? (
                  <ol className="ws-passages">
                    {ev.sources.map((s) => (
                      <li key={s.chunk_id}>
                        <small>{s.source}{s.page ? ` · p.${s.page}` : ""} · relevance {s.score}</small>
                        <p>{s.text}</p>
                      </li>
                    ))}
                  </ol>
                ) : <p className="ws-muted">No course material matched this answer.</p>}
                {ev && (
                  <>
                    <h3>Confidence signals</h3>
                    <ul className="ws-rows">
                      <li><span>Model self-assessment</span><b>{pct(ev.signals.model_confidence)}</b></li>
                      <li><span>Agreement across {ev.signals.samples ?? 1} pass(es)</span><b>{pct(ev.signals.agreement)}</b></li>
                      <li><span>Scan quality</span><b>{pct(ev.signals.quality)}</b></li>
                      <li><span>OCR confidence</span><b>{pct(ev.signals.ocr_confidence)}</b></li>
                    </ul>
                  </>
                )}
              </div>
            )}
          </section>

          <section className="ws-inspector" aria-label="Your judgement">
            {stamp && (
              <div className="ws-stamp" aria-hidden="true">
                <div>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12 4 4L19 6" />
                  </svg>
                  Approved
                </div>
              </div>
            )}
            <div className="ws-inspector-head">
              <div>
                <span className="ws-eyebrow">Candidate {detail.candidate_no}{!blind && detail.student_name ? ` · ${detail.student_name}` : ""}</span>
                <h2>
                  {num(total)}
                  <small> / {num(q.max)}</small>
                </h2>
              </div>
              {mark?.approved ? <Tag tone="green">Approved</Tag> : ev?.needs_review ? <Tag tone="orange">Needs review</Tag> : <Tag>Not approved</Tag>}
            </div>
            {ev && hideAI && (
              <div className="ws-blind">
                <b>Your marks first.</b>
                <span className="ws-muted">The AI suggestion is hidden so it can’t anchor your judgement. Score each criterion, then compare.</span>
                <Button kind="quiet" onClick={() => setRevealed((r) => [...r, ans!.id])}>
                  <Eye size={18} /> Reveal AI suggestion
                </Button>
              </div>
            )}
            {ev && !hideAI && (
              <div className="ws-ai">
                <div className="ws-ai-head">
                  <span>AI recommendation · {ev.provider === "baseline" ? "offline baseline" : ev.provider === "local" ? `${ev.model} (local)` : ev.model}</span>
                  <b>{num(ev.total)}</b>
                </div>
                <ConfidenceMeter value={ev.confidence} />
                {ev.summary && <p>{ev.summary}</p>}
                {ev.review_reasons.length > 0 && !mark?.approved && (
                  <ul className="ws-reasons">
                    {ev.review_reasons.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
              </div>
            )}
            <ol className="ws-criteria">
              {q.criteria.map((c) => {
                const ai = hideAI ? undefined : aiScore(c.id!);
                const v = scores[c.id!] ?? 0;
                // Functional update: fast repeated clicks each count.
                const step = (delta: number) => {
                  setTouched(true);
                  setScores((s) => ({ ...s, [c.id!]: Math.min(c.max, Math.max(0, (s[c.id!] ?? 0) + delta)) }));
                };
                return (
                  <li key={c.id}>
                    <div className="ws-crit-head">
                      <b>{c.label}</b>
                      {ai && ai.score !== v && <Tag tone="blue">AI {num(ai.score)}</Tag>}
                    </div>
                    <p className="ws-muted">{c.description}</p>
                    {ai?.reason && (
                      <details>
                        <summary>Why {num(ai.score)}?</summary>
                        <p>{ai.reason}</p>
                        {ai.evidence && <p className="ws-muted">Evidence: {ai.evidence}</p>}
                      </details>
                    )}
                    <div className="ws-stepper" role="group" aria-label={`${c.label} marks`}>
                      <button aria-label={`Decrease ${c.label}`} disabled={v <= 0 || mark?.approved} onClick={() => step(-0.5)}>−</button>
                      <output aria-live="polite">
                        <span className="ws-bump" key={v}>{num(v)}</span> / {num(c.max)}
                      </output>
                      <button aria-label={`Increase ${c.label}`} disabled={v >= c.max || mark?.approved} onClick={() => step(0.5)}>+</button>
                    </div>
                  </li>
                );
              })}
            </ol>
            <label className="ws-field">
              <span>Feedback to student</span>
              <textarea rows={3} value={feedback} disabled={mark?.approved} onChange={(e) => setFeedback(e.target.value)} placeholder="What went well and what to improve" />
            </label>
            <div className="ws-inspector-actions">
              {mark?.approved ? (
                <>
                  <p className="ws-muted">Approved by {mark.approved_by}{mark.approved_at ? ` · ${when(mark.approved_at)}` : ""}{mark.modified_from_ai ? " · changed from AI" : ""}</p>
                  <Button onClick={() => save(false)} disabled={saving}>Reopen</Button>
                </>
              ) : (
                <>
                  <Button onClick={() => save(false)} disabled={saving}>Save draft</Button>
                  <Button kind="primary" onClick={() => save(true)} disabled={saving || !readable || (hideAI && !touched)} title={hideAI && !touched ? "Score at least one criterion first" : "⌘↩"}>
                    <Check size={18} /> Approve {num(total)}
                  </Button>
                </>
              )}
            </div>
            <p className="ws-hint">[ and ] switch questions · ⌘↩ approves</p>
            {ev?.provider === "baseline" && (
              <p className="ws-hint">Offline baseline: diagrams aren’t interpreted, so check every criterion yourself.</p>
            )}
            {ev?.provider === "local" && (
              <p className="ws-hint">Small local model: often generous on diagrams, so check every criterion yourself.</p>
            )}
          </section>
        </>
      )}
      {bulk && (
        <Dialog title={`Accept ${confident} confident recommendations?`} onClose={() => setBulk(false)}>
          <p className="ws-muted">
            These answers passed every check: confidence above {pct(system?.review_threshold ?? 0.75)}, consistent across passes, readable scan and no flags. They’ll be approved in your name and recorded in Activity. You can reopen any of them later.
          </p>
          <div className="ws-actions">
            <Button onClick={() => setBulk(false)}>Cancel</Button>
            <Button kind="primary" onClick={async () => {
              try {
                const r = await api.acceptConfident(a.id);
                setBulk(false);
                await refresh();
                if (sid) await load(sid, true);
                notify(`${r.approved} recommendation(s) approved.`);
              } catch (e) {
                fail(e);
              }
            }}>Approve all</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ results

function ResultsView({
  a,
  refresh,
  notify,
  fail,
  openReview,
}: Common & {
  a: Assessment;
  refresh: () => Promise<void>;
  openReview: (id: number) => void;
}) {
  const [r, setR] = useState<Results | null>(null);
  const [confirm, setConfirm] = useState<"release" | "withdraw" | null>(null);
  const [codes, setCodes] = useState<{ candidate_no: string; student_name: string; access_code: string }[] | null>(null);
  const load = useCallback(() => api.results(a.id).then(setR).catch(fail), [a.id, fail]);
  useEffect(() => {
    load();
  }, [load, a.progress.approved, a.status]);
  const dist = useMemo(() => Object.entries(r?.distribution || {}), [r]);
  if (!r) return <div className="ws-page"><Spinner label="Loading results…" /></div>;
  const ag = r.agreement;
  const maxBin = Math.max(1, ...dist.map(([, v]) => v));
  const released = r.assessment.status === "released";
  return (
    <div className="ws-page">
      <div className="ws-hero">
        <div>
          <h1 className="ws-large-title">Results</h1>
          <p className="ws-lede">{released ? `Released ${r.assessment.released_at ? when(r.assessment.released_at) : ""}. Students can see their results.` : "Hidden from students until you release them."}</p>
        </div>
        <div className="ws-actions">
          <Button onClick={() => api.download(`/api/assessments/${a.id}/export.csv`, `marka-${a.course_code}-${a.id}.csv`).catch(fail)}>
            <Download size={18} /> CSV
          </Button>
          <Button onClick={() => api.download(`/api/assessments/${a.id}/report.pdf`, `marka-${a.course_code}-${a.id}-report.pdf`).catch(fail)}>
            <Download size={18} /> PDF report
          </Button>
          {released ? (
            <>
              <Button onClick={() => api.accessCodes(a.id).then(setCodes).catch(fail)}>Access codes</Button>
              <Button kind="destructive" onClick={() => setConfirm("withdraw")}>Withdraw</Button>
            </>
          ) : (
            <Button kind="primary" disabled={r.release_blockers.length > 0} onClick={() => setConfirm("release")}>Release results</Button>
          )}
        </div>
      </div>
      {!released && r.release_blockers.length > 0 && (
        <div className="ws-banner">
          <span><b>Before you release:</b> {r.release_blockers.join(" ")}</span>
        </div>
      )}
      <div className="ws-stats">
        <Stat label="Class average" value={<>{num(r.stats.mean)}<small> / {num(r.stats.max_total)}</small></>} detail={`${r.complete} of ${r.scripts.length} scripts complete`} />
        <Stat label="Median" value={num(r.stats.median)} detail={`Std dev ${num(r.stats.stdev)}`} />
        <Stat label="Range" value={r.stats.count ? `${num(r.stats.min)}–${num(r.stats.max)}` : "–"} detail="Approved scripts only" />
        <div className="ws-stat">
          <span>Grades</span>
          {dist.length ? (
            <div className="ws-bars" aria-label="Grade distribution">
              {dist.map(([g, v]) => (
                <div key={g} className="ws-bar">
                  <i style={{ height: `${(v / maxBin) * 100}%` }} />
                  <small>{g}</small>
                  <span className="sr-only">{v} students</span>
                </div>
              ))}
            </div>
          ) : (
            <small>Appears when scripts are complete</small>
          )}
        </div>
      </div>
      <Card title="Mark sheet">
        <div className="ws-table-wrap">
          <table className="ws-table">
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Name</th>
                {r.questions.map((q) => <th key={q.id} className="ws-num">Q{q.number} <small>/{num(q.max)}</small></th>)}
                <th className="ws-num">Total</th>
                <th className="ws-num">%</th>
                <th>Grade</th>
                <th><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {r.scripts.map((s) => (
                <tr key={s.id}>
                  <td><b>{s.candidate_no}</b></td>
                  <td>{s.student_name || "–"}</td>
                  {s.question_totals.map((v, i) => <td key={i} className="ws-num">{v == null ? <span className="ws-muted">–</span> : num(v)}</td>)}
                  <td className="ws-num"><b>{num(s.total)}</b></td>
                  <td className="ws-num">{s.complete ? num(s.percent) : "–"}</td>
                  <td>{s.complete ? <b>{s.grade}</b> : <Tag tone="orange">Pending</Tag>}</td>
                  <td className="ws-cell-actions">
                    <button className="ws-icon-btn" aria-label={`Review candidate ${s.candidate_no}`} onClick={() => openReview(s.id)}><ChevronRight size={18} /></button>
                    {s.complete && (
                      <button className="ws-icon-btn" aria-label={`Download result PDF for ${s.candidate_no}`} onClick={() => api.download(`/api/scripts/${s.id}/report.pdf`, `result-${s.candidate_no}.pdf`).catch(fail)}><Download size={18} /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="AI recommendation vs your decisions">
        {ag.answers ? (
          <>
            <div className="ws-stats ws-stats-tight">
              <Stat label="Answers compared" value={ag.answers} />
              <Stat label="Exact match" value={pct(ag.exact)} detail={`${pct(ag.within_one)} within one mark`} />
              <Stat label="Mean difference" value={num(ag.mae ?? 0)} detail="marks per answer" />
              <Stat label="Weighted kappa" value={ag.qwk == null ? "–" : ag.qwk.toFixed(2)} detail={`Pearson r ${ag.pearson == null ? "–" : ag.pearson.toFixed(2)}`} />
            </div>
            <p className="ws-muted">
              {pct(ag.routed_to_review)} of answers were routed to review. You changed {pct(ag.changed_when_flagged)} of flagged recommendations
              {ag.changed_when_confident != null ? ` and ${pct(ag.changed_when_confident)} of confident ones` : ""}. These figures come from approved answers only and support the project’s teacher-vs-AI evaluation.
            </p>
          </>
        ) : (
          <p className="ws-muted">Approve some answers to compare the recommendations with your marks.</p>
        )}
      </Card>
      {confirm && (
        <Dialog title={confirm === "release" ? "Release results to students?" : "Withdraw released results?"} onClose={() => setConfirm(null)}>
          <p className="ws-muted">
            {confirm === "release"
              ? `Each of the ${r.scripts.length} students gets an access code to see their marks and feedback. You can withdraw the release later.`
              : "Students will no longer be able to see their results until you release them again."}
          </p>
          <div className="ws-actions">
            <Button onClick={() => setConfirm(null)}>Cancel</Button>
            <Button
              kind={confirm === "release" ? "primary" : "destructive"}
              onClick={async () => {
                try {
                  setR(confirm === "release" ? await api.release(a.id) : await api.withdraw(a.id));
                  await refresh();
                  notify(confirm === "release" ? "Results released." : "Release withdrawn.");
                  setConfirm(null);
                } catch (e) {
                  fail(e);
                }
              }}
            >
              {confirm === "release" ? "Release" : "Withdraw"}
            </Button>
          </div>
        </Dialog>
      )}
      {codes && (
        <Dialog title="Student access codes" onClose={() => setCodes(null)} wide>
          <p className="ws-muted">Share each code privately. Students enter it on the Student results page.</p>
          <table className="ws-table">
            <thead><tr><th>Candidate</th><th>Name</th><th>Code</th></tr></thead>
            <tbody>{codes.map((c) => <tr key={c.candidate_no}><td>{c.candidate_no}</td><td>{c.student_name}</td><td><code>{c.access_code}</code></td></tr>)}</tbody>
          </table>
        </Dialog>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ activity

function Activity({ a, fail }: { a: Assessment; fail: (e: unknown) => void }) {
  const [rows, setRows] = useState<AuditEntry[]>([]);
  useEffect(() => {
    api.audit(a.id).then(setRows).catch(fail);
  }, [a.id, a.progress.approved, a.status, fail]);
  return (
    <div className="ws-page">
      <h1 className="ws-large-title">Activity</h1>
      <p className="ws-lede">Every upload, recommendation, decision and release, newest first.</p>
      <Card>
        {rows.length ? (
          <ul className="ws-timeline">
            {rows.map((r, i) => (
              <li key={i}>
                <time>{when(r.at)}</time>
                <div>
                  <b>{r.detail}</b>
                  <small>{r.actor} · {r.action}</small>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className="ws-muted">No activity yet.</p>}
      </Card>
    </div>
  );
}
