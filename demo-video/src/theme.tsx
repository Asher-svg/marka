// Shared look for the Marka demo: the same tokens as the website
// (Awake design language): red, ink, grey, Syne 500 uppercase, Geist body,
// expo-out motion, a springy "land" for things that arrive.
import { loadFont as loadSyne } from "@remotion/google-fonts/Syne";
import { loadFont as loadGeist } from "@remotion/google-fonts/Geist";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import React from "react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export const syne = loadSyne("normal", { weights: ["500"], subsets: ["latin"] }).fontFamily;
export const geist = loadGeist("normal", { weights: ["400", "500", "600"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;

export const C = {
  red: "#FF2050",
  redText: "#D90033",
  ink: "#161D25",
  grey: "#F1F1F3",
  page: "#F0F0EF",
  card: "#E8E9EB",
  muted: "#5D646B",
  line: "rgba(22, 29, 37, 0.14)",
  orange: "#B35F00",
  green: "#157A3A",
};

export const expo = Easing.bezier(0.16, 1, 0.3, 1);
export const inOut = Easing.bezier(0.87, 0, 0.13, 1);
export const land = Easing.bezier(0.34, 1.56, 0.64, 1);

/** 0→1 over [start, end] frames with expo-out, clamped. */
export const useT = (start: number, end: number, ease = expo) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });
};

/** A line of text rising from behind a mask, as on the site's hero. */
export const Rise: React.FC<{
  children: React.ReactNode;
  at: number;
  style?: React.CSSProperties;
}> = ({ children, at, style }) => {
  const t = useT(at, at + 24);
  return (
    <div style={{ overflow: "hidden", paddingBottom: "0.06em" }}>
      <div style={{ translate: `0 ${(1 - t) * 110}%`, ...style }}>{children}</div>
    </div>
  );
};

/** Scene label: red step number + lowercase word with a full stop. */
export const Label: React.FC<{ n: string; word: string; dark?: boolean }> = ({ n, word, dark }) => {
  const t = useT(4, 30);
  return (
    <Interactive.Div
      name="Scene label"
      style={{
        position: "absolute",
        left: 120,
        top: 96,
        display: "flex",
        alignItems: "baseline",
        gap: 28,
        opacity: t,
        translate: `0 ${(1 - t) * 30}px`,
      }}
    >
      <span style={{ fontFamily: geist, fontSize: 30, fontWeight: 500, color: dark ? C.red : C.redText }}>{n}</span>
      <span style={{ fontFamily: syne, fontSize: 96, fontWeight: 500, textTransform: "uppercase", color: dark ? "#fff" : C.ink, lineHeight: 1 }}>
        {word}
      </span>
    </Interactive.Div>
  );
};

/** One-line caption at the bottom, the narration of the scene. */
export const Caption: React.FC<{ children: React.ReactNode; at?: number; dark?: boolean; width?: number }> = ({ children, at = 12, dark, width = 820 }) => {
  const t = useT(at, at + 26);
  return (
    <Interactive.Div
      name="Caption"
      style={{
        position: "absolute",
        left: 120,
        bottom: 96,
        maxWidth: width,
        fontFamily: geist,
        fontSize: 40,
        lineHeight: 1.3,
        color: dark ? "rgba(255,255,255,0.86)" : C.ink,
        opacity: t,
        translate: `0 ${(1 - t) * 24}px`,
      }}
    >
      {children}
    </Interactive.Div>
  );
};

/** Rounded panel framed by a 24px gutter, like the website's sections. */
export const Panel: React.FC<{ bg: string; children: React.ReactNode; outer?: string }> = ({ bg, children, outer = C.ink }) => (
  <AbsoluteFill style={{ backgroundColor: outer, padding: 24 }}>
    <div style={{ position: "relative", flex: 1, borderRadius: 40, backgroundColor: bg, overflow: "hidden" }}>{children}</div>
  </AbsoluteFill>
);

/** Small pill tag. */
export const Tag: React.FC<{ children: React.ReactNode; tone?: "grey" | "orange" | "green" | "ink" | "red"; style?: React.CSSProperties }> = ({
  children,
  tone = "grey",
  style,
}) => {
  const tones = {
    grey: { background: "#fff", color: C.ink },
    orange: { background: "rgba(255,149,0,0.16)", color: C.orange },
    green: { background: "rgba(21,160,80,0.14)", color: C.green },
    ink: { background: C.ink, color: "#fff" },
    red: { background: C.red, color: C.ink },
  }[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 68,
        padding: "0 30px",
        borderRadius: 999,
        fontFamily: geist,
        fontSize: 32,
        fontWeight: 500,
        whiteSpace: "nowrap",
        ...tones,
        ...style,
      }}
    >
      {children}
    </span>
  );
};

/** Red sweep between scenes: a panel rises from the bottom, covers, leaves
 *  through the top. Used as a TransitionSeries overlay. */
export const RedWipe: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const inP = interpolate(frame, [0, durationInFrames / 2], [100, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: inOut,
  });
  const outP = interpolate(frame, [durationInFrames / 2, durationInFrames], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: inOut,
  });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.red,
        clipPath: `inset(${outP}% 0 ${inP}% 0)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <span style={{ fontFamily: geist, fontWeight: 500, fontSize: 120, letterSpacing: "-0.045em", color: C.ink }}>marka.</span>
    </AbsoluteFill>
  );
};

/** Construction drawing: grid, circle and block with bezier anchors that
 *  draw themselves between frames `at` and `at + 50`. */
export const Sketch: React.FC<{ at?: number; opacity?: number }> = ({ at = 0, opacity = 1 }) => {
  const g = useT(at, at + 30);
  const l = useT(at + 12, at + 52);
  const f = useT(at + 34, at + 60);
  const h = useT(at + 40, at + 62, land);
  const dash = (t: number) => ({ strokeDasharray: 1, strokeDashoffset: 1 - t });
  return (
    <svg viewBox="0 0 1872 1032" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity }}>
      <g stroke="rgba(22,29,37,0.12)" strokeWidth={1.5} fill="none">
        <path pathLength={1} d="M200 0V1032" style={dash(g)} />
        <path pathLength={1} d="M700 0V1032" style={dash(g)} />
        <path pathLength={1} d="M1010 0V1032" style={dash(g)} />
        <path pathLength={1} d="M0 210H1872" style={dash(g)} />
        <path pathLength={1} d="M0 840H1872" style={dash(g)} />
      </g>
      <circle cx={700} cy={500} r={300} fill="rgba(22,29,37,0.05)" opacity={f} />
      <path d="M200 480H700V840H200Z" fill="rgba(22,29,37,0.05)" opacity={f} />
      <g stroke="rgba(22,29,37,0.32)" strokeWidth={1.5} fill="none">
        <path pathLength={1} d="M400 500A300 300 0 0 1 1000 500A300 300 0 0 1 400 500" style={dash(l)} />
        <path pathLength={1} d="M200 480H560M200 480V840H700V760" style={dash(l)} />
      </g>
      <g stroke="rgba(22,29,37,0.4)" strokeWidth={1.5} fill={C.grey} opacity={h}>
        <path d="M560 200H840M402 340V500" fill="none" />
        <rect x={690} y={190} width={20} height={20} />
        <rect x={190} y={470} width={20} height={20} />
        <rect x={190} y={830} width={20} height={20} />
        <rect x={690} y={830} width={20} height={20} />
        <circle cx={560} cy={200} r={8} />
        <circle cx={840} cy={200} r={8} />
        <circle cx={402} cy={340} r={8} />
      </g>
    </svg>
  );
};
