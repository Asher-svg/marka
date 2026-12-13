import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "../data.json";
import { C, Caption, Label, Panel, Tag, geist, land, syne, useT } from "../theme";

// Window onto the gate diagram: page x 120..880, y 860..1240 (page pixels).
const WIN_W = 900;
const K = WIN_W / 760;
const OUT = { x: (475 - 120) * K, y: (1015 - 860) * K }; // where the bubble should be

export const Decide: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = useT(0, 36);
  const ring = useT(50, 90);
  const note = useT(84, 108);
  // Teacher steps the gate diagram down from the AI's 3 to 1 (four half-mark taps).
  const gate = 3 - [0, 1, 2, 3].reduce(
    (s, i) => s + 0.5 * interpolate(frame, [130 + i * 12, 138 + i * 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    0,
  );
  const total = 3 + 4 + gate;
  const press = interpolate(frame, [214, 220, 228], [1, 0.94, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stampIn = useT(226, 250, land);
  const stampOut = useT(300, 330);
  const check = useT(236, 262);
  const changed = useT(130, 150);
  const scores = data.eval.scores;
  return (
    <Panel bg={C.page}>
      <Label n="04" word="you decide." />
      <Caption>The AI missed the missing bubble. You catch it, change one criterion and approve. Only your mark counts.</Caption>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 290,
          width: WIN_W,
          height: 450,
          borderRadius: 28,
          overflow: "hidden",
          backgroundColor: "#fff",
          opacity: enter,
          translate: `0 ${(1 - enter) * 30}px`,
        }}
      >
        <Img
          name="Gate diagram"
          src={staticFile("page-021-q1.jpg")}
          style={{ position: "absolute", width: data.page.w * K, left: -120 * K, top: -860 * K, maxWidth: "none" }}
        />
        <svg width={WIN_W} height={450} style={{ position: "absolute", inset: 0 }}>
          <circle
            cx={OUT.x + 10}
            cy={OUT.y}
            r={62}
            fill="none"
            stroke={C.red}
            strokeWidth={5}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - ring}
            strokeLinecap="round"
          />
        </svg>
        <div style={{ position: "absolute", left: OUT.x + 90, top: OUT.y + 54, fontFamily: geist, fontStyle: "italic", fontSize: 36, color: C.redText, opacity: note, rotate: "-4deg" }}>
          no inversion bubble
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          right: 120,
          top: 96,
          width: 700,
          padding: 44,
          borderRadius: 32,
          backgroundColor: "#fff",
          display: "grid",
          gap: 22,
          opacity: enter,
          translate: `0 ${(1 - enter) * 40}px`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontFamily: geist, fontSize: 26, fontWeight: 500, letterSpacing: "0.06em", color: C.muted }}>CANDIDATE 021 · Q1</span>
          <Tag tone="orange">needs review</Tag>
        </div>
        <div style={{ fontFamily: syne, fontWeight: 500, fontSize: 120, lineHeight: 1, color: C.ink }}>
          {total % 1 ? total.toFixed(1) : total}
          <span style={{ fontSize: 56, color: C.muted }}> / 10</span>
        </div>
        {data.question.criteria.map((c, i) => {
          const value = i === 2 ? gate : scores[i].score;
          return (
            <div key={c.label} style={{ borderTop: `1.5px solid ${C.line}`, paddingTop: 18, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: geist, fontSize: 36, fontWeight: 600, color: C.ink }}>{c.label}</span>
              <span style={{ display: "flex", alignItems: "center", gap: 16 }}>
                {i === 2 && (
                  <Tag style={{ height: 46, fontSize: 22, padding: "0 18px", opacity: changed, background: "rgba(0,110,255,0.1)", color: "#0058c4" }}>AI 3</Tag>
                )}
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    minWidth: 150,
                    height: 64,
                    borderRadius: 999,
                    backgroundColor: i === 2 ? "rgba(255,32,80,0.12)" : C.grey,
                    fontFamily: geist,
                    fontSize: 32,
                    fontWeight: 600,
                    color: C.ink,
                  }}
                >
                  {value % 1 ? value.toFixed(1) : value} / {c.max}
                </span>
              </span>
            </div>
          );
        })}
        <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: 8 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: 84,
              padding: "0 44px",
              borderRadius: 999,
              backgroundColor: C.red,
              fontFamily: geist,
              fontSize: 36,
              fontWeight: 500,
              color: C.ink,
              scale: press,
            }}
          >
            approve {total % 1 ? total.toFixed(1) : total}
          </span>
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: stampIn * (1 - stampOut),
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              display: "grid",
              justifyItems: "center",
              gap: 14,
              padding: "40px 56px",
              borderRadius: 36,
              backgroundColor: C.red,
              color: C.ink,
              fontFamily: syne,
              fontWeight: 500,
              fontSize: 56,
              textTransform: "uppercase",
              scale: 0.6 + stampIn * 0.4,
              rotate: `${(1 - stampIn) * -8}deg`,
              translate: `0 ${stampOut * -20}px`,
              boxShadow: "0 30px 80px rgba(22,29,37,0.25)",
            }}
          >
            <svg width={84} height={84} viewBox="0 0 24 24" fill="none" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 4 4L19 6" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - check} />
            </svg>
            approved
          </div>
        </div>
      </div>
    </Panel>
  );
};

