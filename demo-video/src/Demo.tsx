import { Audio } from "@remotion/media";
import { TransitionSeries } from "@remotion/transitions";
import { Sequence, staticFile } from "remotion";
import vo from "./voiceover.json";
import { RedWipe } from "./theme";
import { Title } from "./scenes/Title";
import { Problem } from "./scenes/Problem";
import { Clean } from "./scenes/Clean";
import { Read } from "./scenes/Read";
import { Suggest } from "./scenes/Suggest";
import { Decide } from "./scenes/Decide";
import { Release } from "./scenes/Release";
import { End } from "./scenes/End";

type SceneId = keyof typeof vo.scenes;

// Narration starts half a second into each scene; a scene lasts at least its
// designed length and always long enough for its line plus a short breath.
const LEAD = 15;
export const sceneLength = (id: SceneId, base: number) => Math.max(base, vo.scenes[id].frames + LEAD + 20);

const Voice: React.FC<{ id: SceneId }> = ({ id }) => (
  <Sequence from={LEAD} layout="none" name={`Voice ${id}`}>
    <Audio src={staticFile(`voiceover/${id}.mp3`)} />
  </Sequence>
);

export const BASE = { Title: 150, Problem: 165, Clean: 270, Read: 300, Suggest: 330, Decide: 360, Release: 300, End: 180 } as const;
export const DEMO_LENGTH = (Object.keys(BASE) as SceneId[]).reduce((s, id) => s + sceneLength(id, BASE[id]), 0);

// 30 fps. Red sweeps sit on the cuts as overlays, so they add no length.
export const Demo: React.FC = () => (
  <TransitionSeries>
    <TransitionSeries.Sequence name="Title" durationInFrames={sceneLength("Title", 150)}>
      <Title />
      <Voice id="Title" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Problem" durationInFrames={sceneLength("Problem", 165)}>
      <Problem />
      <Voice id="Problem" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Clean" durationInFrames={sceneLength("Clean", 270)}>
      <Clean />
      <Voice id="Clean" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Read" durationInFrames={sceneLength("Read", 300)}>
      <Read />
      <Voice id="Read" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Suggest" durationInFrames={sceneLength("Suggest", 330)}>
      <Suggest />
      <Voice id="Suggest" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Decide" durationInFrames={sceneLength("Decide", 360)}>
      <Decide />
      <Voice id="Decide" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="Release" durationInFrames={sceneLength("Release", 300)}>
      <Release />
      <Voice id="Release" />
    </TransitionSeries.Sequence>
    <TransitionSeries.Overlay durationInFrames={24}>
      <RedWipe />
    </TransitionSeries.Overlay>
    <TransitionSeries.Sequence name="End" durationInFrames={sceneLength("End", 180)}>
      <End />
      <Voice id="End" />
    </TransitionSeries.Sequence>
  </TransitionSeries>
);
