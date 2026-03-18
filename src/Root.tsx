import React from "react";
import { Composition } from "remotion";
import { PodcastVideo, calculateMetadata, defaultProps } from "./PodcastVideo";

export const RemotionRoot: React.FC = () => (
  <Composition
    id="PodcastVideo"
    component={PodcastVideo}
    calculateMetadata={calculateMetadata}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaultProps}
  />
);
