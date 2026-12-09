import React from "react";
import { Composition } from "remotion";
import { CentraliaShort, CENTRALIA_FRAMES } from "./videos/centralia/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="CentraliaShort" component={CentraliaShort} durationInFrames={CENTRALIA_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
