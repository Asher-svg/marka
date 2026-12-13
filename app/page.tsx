"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "../components/icons";
import { Brand, Landing } from "../components/landing";
import { DrawLine, Glyphs, Roll, usePresentationMotion } from "../components/motion";
import { Workspace, type WorkView } from "../components/workspace";
import { api, getToken } from "../lib/api";
import type { View } from "../lib/demo";
import "./workspace.css";

// Landing-page views map onto workspace screens.
const toWork: Partial<Record<View, WorkView>> = {
  overview: "overview",
  assessments: "assessments",
  intake: "intake",
  review: "review",
  rubrics: "rubrics",
  materials: "materials",
  results: "results",
  student: "student",
};
const workViews: WorkView[] = ["overview", "assessments", "intake", "review", "rubrics", "materials", "results", "activity", "student"];

const MENU: { label: string; target: WorkView | "landing" | "research" }[] = [
  { label: "Home", target: "landing" },
  { label: "Overview", target: "overview" },
  { label: "Review desk", target: "review" },
  { label: "Scan intake", target: "intake" },
  { label: "Results", target: "results" },
  { label: "Student results", target: "student" },
  { label: "About the project", target: "research" },
];

export default function Home() {
  const [route, setRoute] = useState<WorkView | "landing" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [intro, setIntro] = useState(false);
  const [menuClosing, setMenuClosing] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [preview, setPreview] = useState({ pending: 3, average: "16.8", course: "CS-203 Digital Logic Design" });
  const menuRef = useRef<HTMLDialogElement>(null);
  usePresentationMotion(`${route}-${intro}`, reduced);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const onMedia = () => setReduced(media.matches);
    media.addEventListener("change", onMedia);
    const read = () => {
      const h = location.hash.slice(1) as WorkView;
      setRoute(workViews.includes(h) ? h : "landing");
      setMenuOpen(false);
    };
    read();
    window.addEventListener("hashchange", read);
    let seen = false;
    try {
      seen = sessionStorage.getItem("marka-intro") === "seen";
      sessionStorage.setItem("marka-intro", "seen");
    } catch {}
    if (!seen && !media.matches && !location.hash) {
      setIntro(true);
      setTimeout(() => setIntro(false), 1050);
    }
    // Awake-style: the floating nav returns when you scroll up, hides on the way down.
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setSticky(y > 380 && (y < last - 2 || y < 700));
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    if (getToken())
      api
        .assessments()
        .then((list) => {
          const a = list[0];
          if (a)
            setPreview({
              pending: a.progress.answers - a.progress.approved,
              average: "–",
              course: `${a.course_code} ${a.course_title}`,
            });
        })
        .catch(() => {});
    return () => {
      media.removeEventListener("change", onMedia);
      window.removeEventListener("hashchange", read);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const d = menuRef.current;
    d?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d?.close();
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [route]);

  const closeMenu = () => {
    if (reduced) {
      setMenuOpen(false);
      return;
    }
    setMenuClosing(true);
    setTimeout(() => {
      setMenuOpen(false);
      setMenuClosing(false);
    }, 380);
  };
  const go = (v: WorkView | "landing" | "research") => {
    setMenuOpen(false);
    setMenuClosing(false);
    if (v === "research") {
      window.open("/research.html", "_blank", "noopener");
      return;
    }
    const crossing = (route === "landing") !== (v === "landing");
    const apply = () => (location.hash = v === "landing" ? "home" : v);
    // Moving between the site and the workspace gets the red sweep; the
    // hash changes while the panel covers the screen.
    if (crossing && !reduced) {
      setWipe(true);
      setTimeout(apply, 300);
      setTimeout(() => setWipe(false), 720);
    } else apply();
  };
  const navigateLanding = (v: View) => go(v === "landing" ? "landing" : v === "research" ? "research" : toWork[v] || "overview");

  if (route === null) return null;

  return (
    <div className={`app-root ${reduced ? "motion-reduced" : ""}`} data-view={route}>
      <a className="skip-link" href={route === "landing" ? "#inside" : "#workspace-main"}>
        Skip to content
      </a>
      {wipe && (
        <div className="route-wipe" aria-hidden="true">
          <span>marka.</span>
        </div>
      )}
      {route === "landing" ? (
        <>
          {intro && (
            <div className="intro-panel" aria-hidden="true">
              <span>MAKE ROOM FOR</span>
              <Glyphs text="clarity." />
              <div className="intro-track"><i /></div>
            </div>
          )}
          <nav className="floating-nav" data-shown={sticky} inert={!sticky} aria-label="Quick navigation">
            <Brand onClick={() => go("landing")} />
            <span className="floating-actions">
              <button className="nav-pill nav-pill-grey" onClick={() => go("overview")}>
                <Roll text="enter workspace." />
              </button>
              <button className="nav-pill nav-pill-red" aria-label="Open navigation" onClick={() => setMenuOpen(true)}>
                <Roll text="menu." />
                <span className="burger" aria-hidden="true"><i /><i /></span>
              </button>
            </span>
          </nav>
          <Landing
            navigate={navigateLanding}
            openMenu={() => setMenuOpen(true)}
            reduced={reduced}
            pending={preview.pending}
            average={preview.average}
            course={preview.course}
            onCourse={(v) => setPreview((p) => ({ ...p, course: v }))}
          />
        </>
      ) : (
        <Workspace view={route} go={(v) => go(v)} home={() => go("landing")} />
      )}
      {menuOpen && (
        <dialog
          ref={menuRef}
          className={`menu-dialog ${menuClosing ? "closing" : ""}`}
          onCancel={(e) => {
            e.preventDefault();
            closeMenu();
          }}
          aria-label="Site navigation"
        >
          <div className="menu-top">
            <Brand onClick={() => go("landing")} />
            <button className="menu-trigger" onClick={closeMenu}>
              close <X size={17} />
            </button>
          </div>
          <div className="menu-content">
            <nav aria-label="Site pages">
              {MENU.map((m, i) => (
                <button key={m.label} style={{ "--i": i } as React.CSSProperties} onClick={() => go(m.target)}>
                  <span>0{i + 1}</span>
                  <Glyphs text={m.label} />
                </button>
              ))}
            </nav>
            <div className="menu-aside">
              <DrawLine />
              <p>
                Every answer.
                <br />
                Every detail.
                <br />
                <em>Your judgement.</em>
              </p>
            </div>
          </div>
          <div className="menu-bottom">
            <span>MARKA / EXAMINATION STUDIO</span>
            <span>MADE FOR THE PEOPLE WHO MARK.</span>
          </div>
        </dialog>
      )}
    </div>
  );
}
