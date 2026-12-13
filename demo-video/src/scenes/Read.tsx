import { Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import data from "../data.json";
import { C, Caption, Label, Panel, Tag, expo, mono, useT } from "../theme";

// Page image is shown 880px tall; OCR boxes are scaled from page pixels.
const H = 880;
const S = H / data.page.h;
const W = data.page.w * S;
const lines = data.page.lines.filter((l) => !l.text.startsWith("CS-203"));

export const Read: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = useT(0, 36);
  const region = useT(180, 230);
  const tag = useT(220, 246);
  const [x0, y0, x1, y1] = data.page.region;
  return (
    <Panel bg={C.page}>
      <Label n="02" word="read." />
      <Caption>OCR finds each line and the “Question 1” heading, so every answer is cropped and marked on its own.</Caption>
      <div
        style={{
          position: "absolute",
          right: 160,
          top: 76,
          width: W,
          height: H,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: "#fff",
          opacity: enter,
          translate: `0 ${(1 - enter) * 40}px`,
        }}
      >
        <Img name="Answer page" src={staticFile("page-021-q1.jpg")} style={{ width: "100%", height: "100%" }} />
        {lines.map((l, i) => {
          const t = interpolate(frame, [40 + i * 14, 58 + i * 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: expo,
          });
          return (
            <div
              key={l.text}
              style={{
                position: "absolute",
                left: l.box[0] * S - 6,
                top: l.box[1] * S - 4,
                width: (l.box[2] - l.box[0]) * S + 12,
                height: (l.box[3] - l.box[1]) * S + 8,
                border: `2.5px solid ${C.red}`,
                backgroundColor: "rgba(255,32,80,0.1)",
                borderRadius: 6,
                opacity: t,
                scale: 0.9 + t * 0.1,
              }}
            />
          );
        })}
        <div
          style={{
            position: "absolute",
            left: x0 * S + 8,
            top: y0 * S - 6,
            width: (x1 - x0) * S - 16,
            height: (y1 - y0) * S - 10,
            border: `3px dashed ${C.ink}`,
            borderRadius: 14,
            opacity: region,
            clipPath: `inset(0 ${(1 - region) * 100}% 0 0)`,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: 120, top: 300, display: "grid", gap: 16, width: 860 }}>
        {lines.map((l, i) => {
          const t = interpolate(frame, [52 + i * 14, 72 + i * 14], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: expo,
          });
          return (
            <div key={l.text} style={{ fontFamily: mono, fontSize: 34, color: C.ink, opacity: t, translate: `${(1 - t) * -24}px 0` }}>
              {l.text}
            </div>
          );
        })}
        <div style={{ marginTop: 18, opacity: tag, scale: 0.85 + tag * 0.15, transformOrigin: "left" }}>
          <Tag tone="ink">Question 1 · answer region found</Tag>
        </div>
      </div>
    </Panel>
  );
};
