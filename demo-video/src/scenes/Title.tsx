import { Interactive } from "remotion";
import { C, Panel, Rise, geist, mono, syne, useT } from "../theme";

export const Title: React.FC = () => {
  const meta = useT(40, 70);
  return (
    <Panel bg={C.red}>
      <Interactive.Div
        name="Wordmark"
        style={{ position: "absolute", left: 96, top: 80, fontFamily: geist, fontWeight: 500, fontSize: 72, letterSpacing: "-0.045em", color: C.ink }}
      >
        marka.
      </Interactive.Div>
      <div style={{ position: "absolute", left: 96, top: 300, fontFamily: syne, fontWeight: 500, fontSize: 230, lineHeight: 0.92, textTransform: "uppercase", color: "#fff", letterSpacing: "-0.012em" }}>
        <Rise at={10}>Mark what</Rise>
        <Rise at={18}>matters.</Rise>
      </div>
      <Interactive.Div
        name="Subtitle"
        style={{ position: "absolute", left: 100, top: 790, fontFamily: geist, fontSize: 48, color: C.ink, opacity: meta, translate: `0 ${(1 - meta) * 20}px` }}
      >
        AI-assisted examination grading, with the teacher in charge.
      </Interactive.Div>
      <Interactive.Div
        name="Meta row"
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 72,
          display: "flex",
          justifyContent: "space-between",
          borderTop: "1.5px solid rgba(22,29,37,0.35)",
          paddingTop: 24,
          fontFamily: mono,
          fontSize: 26,
          letterSpacing: "0.06em",
          color: C.ink,
          opacity: meta,
        }}
      >
        <span>MARKA / FINAL-YEAR PROJECT</span>
        <span>BAHRIA UNIVERSITY ISLAMABAD</span>
      </Interactive.Div>
    </Panel>
  );
};
