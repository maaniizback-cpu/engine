import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  TransitionPresentation,
  TransitionSeries,
  linearTiming,
} from '@remotion/transitions';
import { fade } from '@remotion/transitions/fade';
import { AnimatedMapScene } from '../components/AnimatedMapScene';
import { ArchivalInset } from '../components/ArchivalInset';
import { ChapterAtlasBar } from '../components/ChapterAtlasBar';
import { DossierCard } from '../components/DossierCard';
import { FilmGrainOverlay } from '../components/FilmGrainOverlay';
import { HeadlineStrip } from '../components/HeadlineStrip';
import { MapPinAnchor } from '../components/MapPinAnchor';
import { ParallaxIllustration } from '../components/ParallaxIllustration';
import { ParchmentBoard } from '../components/ParchmentBoard';
import { RobHostOverlay } from '../components/RobHostOverlay';
import { RuleStampBadge } from '../components/RuleStampBadge';
import { SplitContrast } from '../components/SplitContrast';
import { YearBadge } from '../components/YearBadge';
import { COLORS } from '../styles/theme';
import {
  TimelineScene,
  TimelineSpec,
  TransitionStyle,
  VoRmsData,
} from '../types';

export type MainDocProps = {
  timeline: TimelineSpec;
  rmsData?: VoRmsData | null;
  maxDurationInFrames?: number;
};

interface SceneSpan {
  scene: TimelineScene;
  startFrame: number;
  baseDuration: number;
  overlap: number;
  prevOverlap: number;
  transition: TransitionStyle;
}

const zoomBlurPresentation = (): TransitionPresentation<
  Record<string, unknown>
> => {
  return {
    component: ({ children, presentationDirection, presentationProgress }) => {
      const isEntering = presentationDirection === 'entering';
      const opacity = isEntering
        ? presentationProgress
        : 1 - presentationProgress;
      const scale = isEntering
        ? interpolate(presentationProgress, [0, 1], [1.08, 1])
        : interpolate(presentationProgress, [0, 1], [1, 1.06]);
      const blur = isEntering
        ? interpolate(presentationProgress, [0, 1], [10, 0])
        : interpolate(presentationProgress, [0, 1], [0, 10]);

      return (
        <AbsoluteFill
          style={{
            opacity,
            transform: `scale(${scale.toFixed(4)})`,
            filter: blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : undefined,
          }}
        >
          {children}
        </AbsoluteFill>
      );
    },
    props: {},
  };
};

function sceneHasRob(scene?: TimelineScene): boolean {
  if (!scene) return false;
  if (scene.type === 'rob_cutaway') return true;
  if (scene.type === 'parchment_board') {
    return (scene.parchment_board?.rob_side ?? 'none') !== 'none';
  }
  return false;
}

function getTransition(
  kind: TransitionStyle,
  isRobToRob = false,
  _fps = 30
): {
  presentation: TransitionPresentation<Record<string, unknown>>;
  frames: number;
} | null {
  if (isRobToRob) {
    // Never overlap two Rob sprites in a cross-dissolve — hard cut with 0.12s internal exit fade
    return null;
  }
  switch (kind) {
    case 'cross_dissolve':
      return {
        presentation: fade() as unknown as TransitionPresentation<
          Record<string, unknown>
        >,
        frames: 14, // ~0.45s smooth cross-dissolve at 30fps
      };
    case 'zoom_blur':
      return {
        presentation: zoomBlurPresentation(),
        frames: 12, // 0.40s at 30fps
      };
    default:
      return null;
  }
}

const SceneContent: React.FC<{
  span: SceneSpan;
  rmsData?: VoRmsData | null;
}> = ({ span, rmsData }) => {
  const { scene, startFrame, baseDuration, overlap } = span;
  const totalDur = baseDuration + overlap;

  const renderBase = () => {
    switch (scene.type) {
      case 'map':
        return scene.map ? (
          <AnimatedMapScene
            id={scene.id}
            config={scene.map}
            durationInFrames={totalDur}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }} />
        );
      case 'reconstruction':
        return scene.reconstruction ? (
          <ParallaxIllustration
            config={scene.reconstruction}
            durationInFrames={totalDur}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: '#120F0C' }} />
        );
      case 'rob_cutaway':
        return scene.rob_cutaway ? (
          <RobHostOverlay
            id={scene.id}
            config={scene.rob_cutaway}
            sceneStartFrame={startFrame}
            durationInFrames={totalDur}
            robEnterFrame={span.prevOverlap}
            robExitFrame={baseDuration}
            rmsData={rmsData}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.slateBg }} />
        );
      case 'parchment_board':
        return scene.parchment_board ? (
          <ParchmentBoard
            config={scene.parchment_board}
            sceneStartMs={scene.start_ms}
            sceneStartFrame={startFrame}
            durationInFrames={totalDur}
            robEnterFrame={span.prevOverlap}
            robExitFrame={baseDuration}
            rmsData={rmsData}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.parchment }} />
        );
      case 'split_contrast':
      case 'mini_skit':
        return scene.split_contrast ? (
          <SplitContrast config={scene.split_contrast} />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.slateBg }} />
        );
      case 'chapter_atlas_bar':
        return scene.chapter_atlas_bar ? (
          <ChapterAtlasBar
            config={scene.chapter_atlas_bar}
            durationInFrames={totalDur}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }} />
        );
      case 'map_pin_anchor':
        return scene.map_pin_anchor ? (
          <MapPinAnchor
            id={scene.id}
            config={scene.map_pin_anchor}
            durationInFrames={totalDur}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }} />
        );
      case 'dossier':
        return (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }}>
            {scene.map && (
              <AbsoluteFill
                style={{ filter: 'blur(12px)', transform: 'scale(1.06)' }}
              >
                <AnimatedMapScene
                  id={`dos-${scene.id}`}
                  config={scene.map}
                  durationInFrames={totalDur}
                  freezeProgress={0.5}
                />
              </AbsoluteFill>
            )}
            <AbsoluteFill style={{ backgroundColor: 'rgba(13,25,43,0.42)' }} />
            {scene.dossier && <DossierCard config={scene.dossier} standalone />}
          </AbsoluteFill>
        );
    }
  };

  return (
    <AbsoluteFill>
      {renderBase()}
      {scene.archival_inset && <ArchivalInset config={scene.archival_inset} />}
      {scene.type !== 'dossier' && scene.dossier && (
        <DossierCard config={scene.dossier} />
      )}
      {scene.rule_stamp && <RuleStampBadge config={scene.rule_stamp} />}
    </AbsoluteFill>
  );
};

/**
 * RobExplainsDoc — Strictly ZERO <Audio> tags.
 * All audio (VO + ducked BGM + micro-SFX) is mixed once externally by
 * scripts/mix_audio.py into audio/vo_bgm_mix.wav and muxed once in render_chapters.py.
 */
export const MainDoc: React.FC<MainDocProps> = ({ timeline, rmsData }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const spans = useMemo<SceneSpan[]>(() => {
    const out: SceneSpan[] = [];
    timeline.scenes.forEach((scene, idx) => {
      const startFrame = Math.round((scene.start_ms / 1000) * fps);
      const endFrame = Math.round((scene.end_ms / 1000) * fps);
      const baseDuration = Math.max(1, endFrame - startFrame);
      const isLast = idx === timeline.scenes.length - 1;
      const nextScene = !isLast ? timeline.scenes[idx + 1] : undefined;
      const isRobToRob = sceneHasRob(scene) && sceneHasRob(nextScene);
      const transition: TransitionStyle = scene.transition ?? 'cross_dissolve';
      const tObj = !isLast ? getTransition(transition, isRobToRob, fps) : null;
      const overlap =
        tObj && baseDuration > tObj.frames * 2 ? tObj.frames : 0;
      const prevOverlap = idx === 0 ? 0 : out[idx - 1].overlap;

      out.push({ scene, startFrame, baseDuration, overlap, prevOverlap, transition });
    });
    return out;
  }, [timeline.scenes, fps]);

  const activeIdx = useMemo(() => {
    for (let i = spans.length - 1; i >= 0; i--) {
      if (frame >= spans[i].startFrame) return i;
    }
    return 0;
  }, [spans, frame]);

  const activeScene = spans[activeIdx]?.scene;

  const yearTheme: 'light' | 'dark' =
    activeScene?.type === 'parchment_board' &&
    activeScene.parchment_board?.variant === 'parchment'
      ? 'light'
      : 'dark';

  const yearLocalFrame = useMemo(() => {
    if (!activeScene?.year) return 0;
    let startIdx = activeIdx;
    while (startIdx > 0) {
      const prev = spans[startIdx - 1]?.scene;
      const prevTheme =
        prev?.type === 'parchment_board' &&
        prev.parchment_board?.variant === 'parchment'
          ? 'light'
          : 'dark';
      if (
        (prev?.year ?? '') === (activeScene.year ?? '') &&
        prevTheme === yearTheme
      ) {
        startIdx -= 1;
      } else {
        break;
      }
    }
    return Math.max(0, frame - (spans[startIdx]?.startFrame ?? 0));
  }, [activeScene, activeIdx, spans, frame, yearTheme]);

  // Prevent duplicate headings across HeadlineStrip, YearBadge, ParchmentBoard, RobHostOverlay & full-card V3 beats
  const displayHeadline = useMemo(() => {
    if (
      activeScene?.type === 'chapter_atlas_bar' ||
      activeScene?.type === 'map_pin_anchor'
    ) {
      return undefined;
    }
    if (!activeScene?.headline) return undefined;
    const hl = activeScene.headline.trim();
    const hlNorm = hl.toLowerCase();
    if (activeScene.year && hlNorm === activeScene.year.trim().toLowerCase()) {
      return undefined;
    }
    if (activeScene.type === 'parchment_board' && activeScene.parchment_board?.title) {
      const tNorm = activeScene.parchment_board.title.trim().toLowerCase();
      if (hlNorm === tNorm || tNorm.includes(hlNorm) || hlNorm.includes(tNorm)) {
        return undefined;
      }
    }
    if (activeScene.type === 'rob_cutaway' && activeScene.rob_cutaway) {
      const rc = activeScene.rob_cutaway;
      if (rc.headline) {
        const rNorm = rc.headline.trim().toLowerCase();
        if (hlNorm === rNorm || rNorm.includes(hlNorm) || hlNorm.includes(rNorm)) {
          return undefined;
        }
      }
      if (rc.kinetic_lines?.some((k) => {
        const kNorm = k.text.trim().toLowerCase();
        return hlNorm === kNorm || kNorm.includes(hlNorm) || hlNorm.includes(kNorm);
      })) {
        return undefined;
      }
    }
    return hl;
  }, [activeScene]);

  // Compute earliest contiguous frame where the displayed headline started (for horizontal ribbon unroll)
  const headlineLocalFrame = useMemo(() => {
    if (!displayHeadline) return 0;
    let startIdx = activeIdx;
    while (startIdx > 0) {
      const prev = spans[startIdx - 1]?.scene;
      if ((prev?.headline ?? '').trim().toLowerCase() === displayHeadline.toLowerCase()) {
        startIdx -= 1;
      } else {
        break;
      }
    }
    return Math.max(0, frame - (spans[startIdx]?.startFrame ?? 0));
  }, [displayHeadline, activeIdx, spans, frame]);

  const isBoardCompact = activeScene?.type === 'parchment_board';

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }}>
      <TransitionSeries>
        {spans.map((span, idx) => {
          const isLast = idx === spans.length - 1;
          const nextScene = !isLast ? spans[idx + 1]?.scene : undefined;
          const isRobToRob = sceneHasRob(span.scene) && sceneHasRob(nextScene);
          const tObj = !isLast ? getTransition(span.transition, isRobToRob, fps) : null;
          return (
            <React.Fragment key={span.scene.id}>
              <TransitionSeries.Sequence
                durationInFrames={span.baseDuration + span.overlap}
              >
                <SceneContent span={span} rmsData={rmsData} />
              </TransitionSeries.Sequence>
              {tObj && span.overlap > 0 && (
                <TransitionSeries.Transition
                  presentation={tObj.presentation}
                  timing={linearTiming({ durationInFrames: span.overlap })}
                />
              )}
            </React.Fragment>
          );
        })}
      </TransitionSeries>

      {/* Persistent Editorial HUD Chrome mounted above scene transitions */}
      {activeScene?.type !== 'chapter_atlas_bar' &&
        activeScene?.type !== 'map_pin_anchor' && (
          <YearBadge
            year={activeScene?.year}
            theme={yearTheme}
            localFrame={yearLocalFrame}
          />
        )}
      <HeadlineStrip
        headline={displayHeadline}
        localFrame={headlineLocalFrame}
        compact={isBoardCompact}
      />

      {/* Global subtle 3% animated film/paper grain overlay */}
      <FilmGrainOverlay opacity={0.032} />
    </AbsoluteFill>
  );
};
