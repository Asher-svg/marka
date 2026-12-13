import { Img, staticFile } from "remotion";
import data from "../data.json";
import { C, Caption, Label, Panel, Tag, land, useT } from "../theme";

export const Clean: React.FC = () => {
  const enter = useT(0, 40);
  const swap = useT(100, 150);
  const t1 = useT(150, 172, land);
  const t2 = useT(172, 194, land);
  const t3 = useT(194, 216, land);
  const skew = data.photo.quality.skew;
  return (
    <Panel bg={C.page}>
      <Label n="01" word="clean." />
      <Caption>A phone photo goes in. A flat, straight, checked page comes out, and the original is always kept.</Caption>
      <div style={{ position: "absolute", right: 140, top: 96, width: 720, height: 860 }}>
        <Img
          name="Original photo"
          src={staticFile("photo-original.jpg")}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            borderRadius: 28,
            opacity: enter * (1 - swap),
            rotate: `${(1 - enter) * -4}deg`,
            scale: 0.96 + enter * 0.04,
          }}
        />
        <Img
          name="Cleaned page"
          src={staticFile("photo-clean.jpg")}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            backgroundColor: "#fff",
            borderRadius: 28,
            opacity: swap,
            scale: 1.06 - swap * 0.06,
            filter: `blur(${(1 - swap) * 12}px)`,
          }}
        />
      </div>
      <div style={{ position: "absolute", left: 120, top: 330, display: "grid", gap: 22, justifyItems: "start" }}>
        <Tag style={{ opacity: t1, scale: 0.8 + t1 * 0.2 }}>perspective flattened</Tag>
        <Tag style={{ opacity: t2, scale: 0.8 + t2 * 0.2 }}>skew corrected {skew.toFixed(1)}°</Tag>
        <Tag tone="green" style={{ opacity: t3, scale: 0.8 + t3 * 0.2 }}>
          quality check passed
        </Tag>
      </div>
    </Panel>
  );
};
