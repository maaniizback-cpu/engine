import React from 'react';
import { CalculateMetadataFunction, Composition, staticFile } from 'remotion';
import { MainDoc, MainDocProps } from './compositions/MainDoc';
import { RobRigSheet } from './components/RobRigSheet';
import { DEMO_TIMELINE } from './data/demoManifest';
import { VIDEO_SPECS, loadBrandFonts } from './styles/theme';
import { LipSyncData, TimelineSpec, VoRmsData } from './types';

async function fetchJson<T>(relativePath: string): Promise<T | null> {
  try {
    const res = await fetch(staticFile(relativePath));
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const calculateMetadata: CalculateMetadataFunction<MainDocProps> = async ({
  props,
}) => {
  await loadBrandFonts();

  const remoteTimeline = await fetchJson<TimelineSpec>('timeline.json');
  const timeline = remoteTimeline ?? props.timeline ?? DEMO_TIMELINE;

  const lipSyncPath = timeline.lip_sync_file ?? 'lip_sync.json';
  const lipSync = (await fetchJson<LipSyncData>(lipSyncPath)) ?? props.lipSync ?? null;

  const rmsPath = timeline.rms_file ?? 'episode/vo_rms.json';
  const rmsData = (await fetchJson<VoRmsData>(rmsPath)) ?? props.rmsData ?? null;

  const fps = timeline.fps ?? VIDEO_SPECS.fps;
  const width = timeline.width ?? VIDEO_SPECS.width;
  const height = timeline.height ?? VIDEO_SPECS.height;
  const lastScene = timeline.scenes[timeline.scenes.length - 1];
  const totalMs =
    timeline.total_duration_ms ?? (lastScene ? lastScene.end_ms : 9000);
  const fullDurationInFrames = Math.max(30, Math.round((totalMs / 1000) * fps));
  const durationInFrames =
    typeof props.maxDurationInFrames === 'number' &&
    props.maxDurationInFrames > 0
      ? Math.min(fullDurationInFrames, Math.round(props.maxDurationInFrames))
      : fullDurationInFrames;

  return {
    durationInFrames,
    fps,
    width,
    height,
    props: {
      timeline,
      rmsData,
      lipSync,
      maxDurationInFrames: props.maxDurationInFrames,
    },
  };
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="RobExplainsDoc"
        component={MainDoc}
        durationInFrames={Math.round((9000 / 1000) * VIDEO_SPECS.fps)}
        fps={VIDEO_SPECS.fps}
        width={VIDEO_SPECS.width}
        height={VIDEO_SPECS.height}
        defaultProps={{
          timeline: DEMO_TIMELINE,
          rmsData: null,
          lipSync: null,
        }}
        calculateMetadata={calculateMetadata}
      />
      <Composition
        id="RobRigSheet"
        component={RobRigSheet}
        durationInFrames={1}
        fps={VIDEO_SPECS.fps}
        width={VIDEO_SPECS.width}
        height={VIDEO_SPECS.height}
      />
    </>
  );
};
