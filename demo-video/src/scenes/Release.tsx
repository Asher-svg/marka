import { interpolate, useCurrentFrame } from "remotion";
import data from "../data.json";
import { C, Caption, Label, Panel, Tag, expo, geist, land, mono, syne, useT } from "../theme";

const R = data.results;

const Stat: React.FC<{ label: string; value: string; suffix?: string; at: number }> = ({ label, value, suffix, at }) => {
  const t = useT(at, at + 30);
  return (
    <div style={{ flex: 1, padding: "30px 34px", borderRadius: 28, backgroundColor: "#fff", opacity: t, translate: `0 ${(1 - t) * 30}px` }}>
      <div style={{ fontFamily: geist, fontSize: 24, fontWeight: 500, letterSpacing: "0.06em", color: C.muted }}>{label}</div>
      <div style={{ fontFamily: syne, fontWeight: 500, fontSize: 84, color: C.ink, marginTop: 8, whiteSpace: "nowrap" }}>
        {value}
        {suffix && <span style={{ fontSize: 40, color: C.muted }}> {suffix}</span>}
      </div>
    </div>
  );
};

export const Release: React.FC = () => {
  const frame = useCurrentFrame();
  const avg = interpolate(frame, [20, 70], [0, R.stats.mean], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: expo });
  const checks = [useT(120, 140, land), useT(140, 160, land), useT(160, 180, land)];
  const press = interpolate(frame, [196, 202, 210], [1, 0.94, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const done = useT(212, 236, land);
  const maxBin = Math.max(...Object.values(R.distribution));
  return (
    <Panel bg={C.page}>
      <Label n="05" word="release." />
      <Caption>Grades come only from approved marks. Results open to students only when every answer is approved.</Caption>
      <div style={{ position: "absolute", left: 120, right: 120, top: 270, display: "flex", gap: 24 }}>
        <Stat at={10} label="CLASS AVERAGE" value={avg.toFixed(1)} suffix={`/ ${R.stats.max_total}`} />
        <Stat at={18} label="MEDIAN" value={`${R.stats.median}`} />
        <Stat at={26} label="RANGE" value={`${R.stats.min}–${R.stats.max}`} />
        <div style={{ flex: 1, padding: "30px 34px", borderRadius: 28, backgroundColor: "#fff", display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: geist, fontSize: 24, fontWeight: 500, letterSpacing: "0.06em", color: C.muted }}>GRADES</div>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 18, marginTop: 12 }}>
            {Object.entries(R.distribution).map(([g, n], i) => {
              const t = interpolate(frame, [40 + i * 8, 80 + i * 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: expo });
              return (
                <div key={g} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, height: "100%", justifyContent: "flex-end" }}>
                  <div style={{ width: "100%", height: `${(n / maxBin) * 70 * t}%`, backgroundColor: C.red, borderRadius: "10px 10px 0 0" }} />
                  <span style={{ fontFamily: geist, fontSize: 26, fontWeight: 600, color: C.ink }}>{g}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 560, display: "grid", gap: 18 }}>
        {["every answer approved", "flagged scans confirmed readable", "AI agreement recorded for the report"].map((text, i) => (
          <div key={text} style={{ display: "flex", alignItems: "center", gap: 18, opacity: checks[i], translate: `${(1 - checks[i]) * -20}px 0` }}>
            <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 44, height: 44, borderRadius: 999, backgroundColor: C.ink }}>
              <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12 4 4L19 6" />
              </svg>
            </span>
            <span style={{ fontFamily: geist, fontSize: 38, color: C.ink }}>{text}</span>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", right: 120, top: 590, display: "grid", justifyItems: "end", gap: 22 }}>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            height: 92,
            padding: "0 50px",
            borderRadius: 999,
            backgroundColor: C.red,
            fontFamily: geist,
            fontSize: 40,
            fontWeight: 500,
            color: C.ink,
            scale: press,
          }}
        >
          release results.
        </span>
        <div style={{ opacity: done, scale: 0.85 + done * 0.15, transformOrigin: "right" }}>
          <Tag tone="ink">access codes issued · CSV and PDF ready</Tag>
        </div>
        <div style={{ fontFamily: mono, fontSize: 24, letterSpacing: "0.06em", color: C.muted, opacity: done }}>SAMPLE DATA · CS-203 MIDTERM</div>
      </div>
    </Panel>
  );
};
