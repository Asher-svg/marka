import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "../data.json";
import { C, Caption, Label, Panel, Tag, expo, geist, syne, useT } from "../theme";

// The model's real reasons, shortened to one line each for the screen.
const short = [
  "States Y = (A.B)', the complement of AND.",
  "All four input rows with correct outputs.",
  "AND shape with an inversion bubble at the output.",
];

export const Suggest: React.FC = () => {
  const frame = useCurrentFrame();
  const card = useT(10, 44);
  const conf = useT(190, 230);
  const routed = useT(228, 250);
  const source = useT(150, 176);
  const scores = data.eval.scores;
  const total = scores.reduce((s, c, i) => {
    const t = interpolate(frame, [70 + i * 36, 100 + i * 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: expo });
    return s + c.score * t;
  }, 0);
  return (
    <Panel bg={C.page}>
      <Label n="03" word="suggest." />
      <Caption width={560}>It reads the image, your rubric and course notes. Every mark gets a reason.</Caption>
      <div style={{ position: "absolute", left: 120, top: 270, width: 540, height: 300, borderRadius: 24, overflow: "hidden", backgroundColor: "#fff", opacity: card }}>
        <Img name="Answer crop" src={staticFile("page-021-q1.jpg")} style={{ width: "100%", translate: "0 -8%" }} />
      </div>
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 596,
          opacity: source,
          translate: `0 ${(1 - source) * 16}px`,
        }}
      >
        <Tag>grounded in {data.eval.sources[0]}</Tag>
      </div>
      <div
        style={{
          position: "absolute",
          right: 120,
          top: 96,
          width: 1040,
          padding: 48,
          borderRadius: 32,
          backgroundColor: "#fff",
          opacity: card,
          translate: `0 ${(1 - card) * 40}px`,
          display: "grid",
          gap: 26,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span style={{ fontFamily: geist, fontSize: 28, fontWeight: 500, letterSpacing: "0.06em", color: C.muted }}>
            AI SUGGESTION · {data.eval.model}
          </span>
          <span style={{ fontFamily: syne, fontSize: 88, fontWeight: 500, color: C.ink }}>
            {total.toFixed(total % 1 ? 1 : 0)}
            <span style={{ fontSize: 44, color: C.muted }}> / 10</span>
          </span>
        </div>
        {data.question.criteria.map((c, i) => {
          const t = interpolate(frame, [70 + i * 36, 100 + i * 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: expo });
          return (
            <div key={c.label} style={{ borderTop: `1.5px solid ${C.line}`, paddingTop: 22, opacity: 0.25 + t * 0.75 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontFamily: geist, fontSize: 40, fontWeight: 600, color: C.ink }}>
                <span>{c.label}</span>
                <span>
                  {(scores[i].score * t).toFixed(0)} / {c.max}
                </span>
              </div>
              <div style={{ fontFamily: geist, fontSize: 30, color: C.muted, marginTop: 8, opacity: t }}>{short[i]}</div>
            </div>
          );
        })}
        <div style={{ borderTop: `1.5px solid ${C.line}`, paddingTop: 26, display: "grid", gap: 16 }}>
          <div style={{ height: 14, borderRadius: 7, backgroundColor: "rgba(22,29,37,0.08)", overflow: "hidden" }}>
            <div style={{ width: `${data.eval.confidence * 100 * conf}%`, height: "100%", backgroundColor: C.orange, borderRadius: 7 }} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: geist, fontSize: 32, fontWeight: 600, color: C.orange }}>
              {Math.round(data.eval.confidence * 100 * conf)}% confidence
            </span>
            <Tag tone="orange" style={{ opacity: routed, scale: 0.85 + routed * 0.15 }}>
              below 75%: sent to your review
            </Tag>
          </div>
        </div>
      </div>
    </Panel>
  );
};
