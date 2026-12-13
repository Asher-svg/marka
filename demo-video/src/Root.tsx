import { Composition, Folder } from "remotion";
import { BASE, DEMO_LENGTH, Demo, sceneLength } from "./Demo";
import { Title } from "./scenes/Title";
import { Problem } from "./scenes/Problem";
import { Clean } from "./scenes/Clean";
import { Read } from "./scenes/Read";
import { Suggest } from "./scenes/Suggest";
import { Decide } from "./scenes/Decide";
import { Release } from "./scenes/Release";
import { End } from "./scenes/End";

const size = { width: 1920, height: 1080, fps: 30 };

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="MarkaDemo" component={Demo} durationInFrames={DEMO_LENGTH} {...size} />
    <Folder name="MarkaDemo-Scenes">
      <Composition id="Title" component={Title} durationInFrames={sceneLength("Title", BASE.Title)} {...size} />
      <Composition id="Problem" component={Problem} durationInFrames={sceneLength("Problem", BASE.Problem)} {...size} />
      <Composition id="Clean" component={Clean} durationInFrames={sceneLength("Clean", BASE.Clean)} {...size} />
      <Composition id="Read" component={Read} durationInFrames={sceneLength("Read", BASE.Read)} {...size} />
      <Composition id="Suggest" component={Suggest} durationInFrames={sceneLength("Suggest", BASE.Suggest)} {...size} />
      <Composition id="Decide" component={Decide} durationInFrames={sceneLength("Decide", BASE.Decide)} {...size} />
      <Composition id="Release" component={Release} durationInFrames={sceneLength("Release", BASE.Release)} {...size} />
      <Composition id="End" component={End} durationInFrames={sceneLength("End", BASE.End)} {...size} />
    </Folder>
  </>
);
