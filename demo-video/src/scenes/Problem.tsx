import { C, Panel, Rise, Sketch, geist, syne, useT } from "../theme";

export const Problem: React.FC = () => {
  const sub = useT(60, 90);
  return (
    <Panel bg={C.grey}>
      <Sketch at={0} />
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontFamily: syne, fontWeight: 500, fontSize: 112, lineHeight: 1.04, color: C.ink, letterSpacing: "-0.02em" }}>
          <Rise at={24}>Hundreds of handwritten scripts.</Rise>
          <Rise at={34}>One teacher. One rubric.</Rise>
        </div>
        <div style={{ marginTop: 48, fontFamily: geist, fontSize: 46, color: C.muted, opacity: sub, translate: `0 ${(1 - sub) * 20}px` }}>
          Marka does the first pass. You make the call.
        </div>
      </div>
    </Panel>
  );
};
