"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export function Glyphs({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={`glyphs ${className}`} aria-label={text}>
      {text.split("").map((c, i) => (
        <span aria-hidden="true" className="glyph-mask" key={i}>
          <span
            className="glyph"
            data-letter={c}
            style={{ "--i": i } as CSSProperties}
          >
            {c === " " ? "\u00a0" : c}
          </span>
        </span>
      ))}
    </span>
  );
}
/** Awake-style hover: the label rolls up and an identical copy rolls in
 *  from below. No arrows; the movement itself says "this goes somewhere". */
export function Roll({ text }: { text: string }) {
  return (
    <span className="roll" aria-label={text}>
      <span aria-hidden="true">{text}</span>
      <span aria-hidden="true">{text}</span>
    </span>
  );
}
export function Pill({
  children,
  onClick,
  light = false,
  className = "",
  disabled = false,
  type = "button",
}: {
  children: string;
  onClick?: () => void;
  light?: boolean;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      className={`pill ${light ? "pill-light" : ""} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      <Roll text={children} />
    </button>
  );
}

/** A designer's construction drawing (grid, a circle and a block with
 *  bezier anchors and handles) that draws itself as its section scrolls
 *  in. Driven by the section's --progress; static when motion is off. */
export function ConstructionDrawing({ variant = "statement" }: { variant?: "statement" | "card" }) {
  if (variant === "card")
    return (
      <svg className="sketch sketch-card" viewBox="0 0 420 260" aria-hidden="true">
        <path className="sk-line" pathLength={1} d="M10 30H410" />
        <path className="sk-line" pathLength={1} d="M80 246C80 120 140 52 214 52C288 52 348 120 348 246" />
        <path className="sk-line" pathLength={1} d="M150 246C150 160 176 118 214 118C252 118 278 160 278 246" />
        <g className="sk-handles">
          <path d="M150 52H278M176 118H252M80 160V90M348 160V90" />
          <rect x="207" y="45" width="14" height="14" />
          <rect x="207" y="111" width="14" height="14" />
          <circle cx="150" cy="52" r="5" />
          <circle cx="278" cy="52" r="5" />
          <circle cx="176" cy="118" r="5" />
          <circle cx="252" cy="118" r="5" />
          <circle cx="80" cy="90" r="5" />
          <circle cx="348" cy="90" r="5" />
        </g>
      </svg>
    );
  return (
    <svg className="sketch sketch-statement" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g className="sk-grid">
        <path pathLength={1} d="M110 0V800" />
        <path pathLength={1} d="M420 0V800" />
        <path pathLength={1} d="M620 0V800" />
        <path pathLength={1} d="M0 150H1200" />
        <path pathLength={1} d="M0 660H1200" />
      </g>
      <circle className="sk-fill" cx="420" cy="380" r="232" />
      <path className="sk-fill" d="M110 360H420V660H110Z" />
      <path className="sk-line" pathLength={1} d="M188 380A232 232 0 0 1 652 380A232 232 0 0 1 188 380" />
      <path className="sk-line" pathLength={1} d="M110 360H330M110 360V660H420V600" />
      <g className="sk-handles">
        <path d="M310 148H530M190 252V380" />
        <rect x="413" y="141" width="14" height="14" />
        <rect x="103" y="353" width="14" height="14" />
        <rect x="103" y="653" width="14" height="14" />
        <rect x="413" y="653" width="14" height="14" />
        <circle cx="310" cy="148" r="5" />
        <circle cx="530" cy="148" r="5" />
        <circle cx="190" cy="252" r="5" />
      </g>
    </svg>
  );
}
export function DrawLine({
  variant = "loop",
}: {
  variant?: "loop" | "ribbon";
}) {
  return (
    <svg
      className={`draw-line ${variant}`}
      viewBox={variant === "loop" ? "0 0 440 220" : "0 0 1200 850"}
      fill="none"
      aria-hidden="true"
    >
      <path
        pathLength="1"
        d={
          variant === "loop"
            ? "M19 148C63 57 347 29 414 93C471 148 108 224 45 164C-13 109 315 64 379 116"
            : "M-20 100C300-130 990 140 711 334C435 525 152 283 322 236C590 162 1255 486 1135 643C1059 741 526 655 465 880"
        }
      />
    </svg>
  );
}

// Original marking tokens: a small DOM physics scene, isolated from reading content.
// It runs only while visible, stops after settling and can be nudged or dragged.
export function MarkTokens({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const wake = useRef<(i: number) => void>(() => {});
  const [active, setActive] = useState(-1);
  useEffect(() => {
    const root = ref.current;
    if (!root || reduced) return;
    const nodes = [...root.querySelectorAll<HTMLButtonElement>("button")];
    const size = 62;
    let width = root.clientWidth;
    const height = root.clientHeight;
    const bodies = nodes.map((el, i) => ({
      el,
      x: 20 + i * 72,
      y: 8 + i * 10,
      vx: (i - 1) * 1.2,
      vy: 0,
      r: (i - 1) * 15,
      vr: (i - 1) * 0.3,
    }));
    let frame = 0,
      visible = false,
      steps = 0,
      drag = -1,
      last = 0;
    const render = () =>
      bodies.forEach(
        (b) =>
          (b.el.style.transform = `translate(${b.x}px,${b.y}px) rotate(${b.r}deg)`),
      );
    const tick = (time: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = Math.min(2, (time - last) / 16.67 || 1);
      last = time;
      steps++;
      bodies.forEach((b, i) => {
        if (i === drag) return;
        b.vy += 0.14 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.r += b.vr * dt;
        b.vx *= 0.995;
        b.vr *= 0.99;
        if (b.y > height - size) {
          b.y = height - size;
          b.vy *= -0.58;
          b.vx *= 0.94;
        }
        if (b.x < 0 || b.x > width - size) {
          b.x = Math.max(0, Math.min(width - size, b.x));
          b.vx *= -0.8;
        }
      });
      for (let i = 0; i < bodies.length; i++)
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i],
            b = bodies[j],
            dx = b.x - a.x,
            dy = b.y - a.y,
            d = Math.hypot(dx, dy);
          if (d > 0 && d < size && i !== drag && j !== drag) {
            const overlap = (size - d) / 2;
            a.x -= (dx / d) * overlap;
            b.x += (dx / d) * overlap;
            a.y -= (dy / d) * overlap;
            b.y += (dy / d) * overlap;
            const vx = a.vx;
            a.vx = b.vx * 0.8;
            b.vx = vx * 0.8;
            a.vy -= 0.25;
            b.vy -= 0.25;
          }
        }
      render();
      if (steps < 280 || drag >= 0) frame = requestAnimationFrame(tick);
    };
    const start = () => {
      steps = 0;
      last = 0;
      if (visible && !frame && !document.hidden)
        frame = requestAnimationFrame(tick);
    };
    wake.current = (i) => {
      bodies[i].vy = -5;
      bodies[i].vx = (i % 2 ? 1 : -1) * 2;
      bodies[i].vr = i % 2 ? 0.9 : -0.9;
      start();
    };
    const observer = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) start();
        else {
          cancelAnimationFrame(frame);
          frame = 0;
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(root);
    const down = (e: PointerEvent) => {
      const index = nodes.indexOf((e.target as HTMLElement).closest("button")!);
      if (index < 0) return;
      drag = index;
      setActive(index);
      nodes[index].setPointerCapture(e.pointerId);
      start();
    };
    const move = (e: PointerEvent) => {
      if (drag < 0) return;
      const r = root.getBoundingClientRect();
      const b = bodies[drag];
      b.x = Math.max(0, Math.min(width - size, e.clientX - r.left - size / 2));
      b.y = Math.max(0, Math.min(height - size, e.clientY - r.top - size / 2));
      b.vx = 0;
      b.vy = 0;
      render();
    };
    const up = () => {
      if (drag < 0) return;
      bodies[drag].vy = -2;
      drag = -1;
      setActive(-1);
      start();
    };
    const visibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else start();
    };
    const resize = () => {
      width = root.clientWidth;
      bodies.forEach((b) => (b.x = Math.min(b.x, width - size)));
      start();
    };
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
    root.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("resize", resize);
    render();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      root.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("resize", resize);
      wake.current = () => {};
    };
  }, [reduced]);
  return (
    <div ref={ref} className="mark-tokens" aria-label="Playful marking tokens">
      {["✓", "A+", "✳"].map((text, i) => (
        <button
          key={text}
          className={active === i ? "dragging" : ""}
          aria-label={`Nudge ${["approval", "grade", "insight"][i]} token`}
          onClick={() => wake.current(i)}
        >
          {text}
        </button>
      ))}
      <span>DRAG A LITTLE CLARITY</span>
    </div>
  );
}

export function LiquidReveal() {
  return (
    <div className="liquid-reveal" aria-hidden="true">
      <svg width="0" height="0">
        <filter id="marka-liquid">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".022"
            numOctaves="2"
            seed="5"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="22"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <span>
        evidence.
        <br />
        insight.
        <br />
        <b>your call.</b>
      </span>
    </div>
  );
}

// Native scrolling remains intact. Only visible presentation elements receive updates.
export function usePresentationMotion(key: string, reduced: boolean) {
  useEffect(() => {
    const nodes = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    if (reduced) {
      nodes.forEach((n) => n.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.12 },
    );
    nodes.forEach((n) => observer.observe(n));
    const moving = [
      ...document.querySelectorAll<HTMLElement>("[data-scroll-motion]"),
    ];
    let frame = 0;
    const update = () => {
      frame = 0;
      const h = window.innerHeight;
      moving.forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.bottom > 0 && r.top < h) {
          const p = Math.max(0, Math.min(1, (h - r.top) / (h + r.height)));
          n.style.setProperty("--progress", p.toFixed(4));
        }
      });
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const pointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const card = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-pointer]",
      );
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty(
          "--px",
          String((e.clientX - r.left) / r.width - 0.5),
        );
        card.style.setProperty(
          "--py",
          String((e.clientY - r.top) / r.height - 0.5),
        );
      }
    };
    const letters = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const glyph = (e.target as HTMLElement).closest<HTMLElement>(
        ".hero-heading .glyph-mask",
      );
      if (glyph && !glyph.contains(e.relatedTarget as Node)) {
        const inner = glyph.querySelector(".glyph");
        inner?.animate(
          [
            { transform: "translateY(0)" },
            { transform: "translateY(-110%)", offset: 0.35 },
            { transform: "translateY(0)" },
          ],
          { duration: 650, easing: "cubic-bezier(.22,1,.36,1)" },
        );
      }
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", scroll);
    document.addEventListener("pointermove", pointer, { passive: true });
    document.addEventListener("pointerover", letters, { passive: true });
    update();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", scroll);
      document.removeEventListener("pointermove", pointer);
      document.removeEventListener("pointerover", letters);
    };
  }, [key, reduced]);
}

export function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current;
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    el?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      el?.close();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? "dialog-wide" : ""}`}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        closeRef.current();
      }}
      onClick={(e) => {
        if (e.target === ref.current) closeRef.current();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button
            className="icon-button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
