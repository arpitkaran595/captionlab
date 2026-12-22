import React from 'react';
import { Composition } from 'remotion';
import { CaptionComposition } from './CaptionComposition';

export const RemotionRoot = () => {
  return (
    <Composition
      id="Captions"
      component={CaptionComposition}
      durationInFrames={150}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        captions: [],
        styleSettings: {},
        showBaseVideo: false,
        videoUrl: null
      }}
      calculateMetadata={({ props }) => {
        return {
          durationInFrames: props.durationInFrames || 150,
          fps: props.fps || 30,
          width: props.videoWidth || 1920,
          height: props.videoHeight || 1080
        };
      }}
    />
  );
};
