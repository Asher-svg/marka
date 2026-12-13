import { Interactive } from "remotion";
import { C, Panel, Rise, geist, mono, useT } from "../theme";

export const End: React.FC = () => {
  const line = useT(30, 60);
  const credits = useT(56, 86);
  return (
    <Panel bg={C.ink} outer={C.ink}>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontFamily: geist, fontWeight: 500, fontSize: 300, letterSpacing: "-0.05em", color: "#fff", lineHeight: 1 }}>
          <Rise at={6}>
            marka<span style={{ color: C.red }}>.</span>
          </Rise>
        </div>
        <Interactive.Div
          name="Tagline"
          style={{ marginTop: 30, fontFamily: geist, fontSize: 60, color: "rgba(255,255,255,0.9)", opacity: line, translate: `0 ${(1 - line) * 20}px` }}
        >
          AI suggests. Teachers decide.
        </Interactive.Div>
      </div>
      <Interactive.Div
        name="Credits"
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 72,
          display: "flex",
          justifyContent: "space-between",
          borderTop: "1.5px solid rgba(255,255,255,0.25)",
          paddingTop: 24,
          fontFamily: mono,
          fontSize: 26,
          letterSpacing: "0.06em",
          color: "rgba(255,255,255,0.75)",
          opacity: credits,
        }}
      >
        <span>MUHAMMAD ASHER · ABDUL WAHAB</span>
        <span>SUPERVISOR DR. AMANULLAH YASIN</span>
        <span>BAHRIA UNIVERSITY ISLAMABAD</span>
      </Interactive.Div>
    </Panel>
  );
};
