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
  transitionKind: 'dip_to_dark' | 'cross_dissolve' | 'zoom_blur' | 'cut';
  prevTransitionKind: 'dip_to_dark' | 'cross_dissolve' | 'zoom_blur' | 'cut';
}

const dipToDarkPresentation = (): TransitionPresentation<
  Record<string, unknown>
> => {
  return {
    component: ({ children, presentationDirection, presentationProgress }) => {
      const isEntering = presentationDirection === 'entering';
      // 8-frame dip-to-dark: 4f exiting (0 -> 0.5), 4f entering (0.5 -> 1). Zero overlap bleed.
      const opacity = isEntering
        ? interpolate(presentationProgress, [0.5, 1], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        : interpolate(presentationProgress, [0, 0.5], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

      return (
        <AbsoluteFill style={{ backgroundColor: '#060D17' }}>
          <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>
        </AbsoluteFill>
      );
    },
    props: {},
  };
};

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
  curr: TimelineScene,
  next?: TimelineScene,
  _fps = 30
): {
  presentation: TransitionPresentation<Record<string, unknown>>;
  frames: number;
  kind: 'dip_to_dark' | 'cross_dissolve' | 'zoom_blur';
} | null {
  if (!next) return null;
  const requested: TransitionStyle = curr.transition ?? 'cross_dissolve';
  if (requested === 'cut') return null;

  const isRobToRob = sceneHasRob(curr) && sceneHasRob(next);
  if (isRobToRob || requested === 'dip_to_dark') {
    return {
      presentation: dipToDarkPresentation(),
      frames: 8, // 4f out + 4f in dip-to-dark
      kind: 'dip_to_dark',
    };
  }

  // Allow subtle cross-dissolve ONLY between consecutive map scenes without conflicting ribbons
  const bothMaps = curr.type === 'map' && next.type === 'map';
  if (bothMaps && requested === 'cross_dissolve') {
    return {
      presentation: fade() as unknown as TransitionPresentation<
        Record<string, unknown>
      >,
      frames: 10, // ~0.33s smooth map-to-map fade
      kind: 'cross_dissolve',
    };
  }

  // Allow zoom_blur only when entering/exiting reconstruction plates with explicit zoom_blur
  if (
    requested === 'zoom_blur' &&
    (curr.type === 'reconstruction' || next.type === 'reconstruction')
  ) {
    return {
      presentation: zoomBlurPresentation(),
      frames: 10,
      kind: 'zoom_blur',
    };
  }

  // ALL incompatible UI layout transitions (Map <-> ChapterAtlasBar, PinToMap <-> ChapterAtlasBar,
  // Map <-> ParchmentBoard, Map <-> SplitContrast, Map <-> RobHostOverlay, etc.) use clean 8f dip-to-dark
  return {
    presentation: dipToDarkPresentation(),
    frames: 8,
    kind: 'dip_to_dark',
  };
}

const SceneContent: React.FC<{
  span: SceneSpan;
  rmsData?: VoRmsData | null;
  speechEndMs?: number;
}> = ({ span, rmsData, speechEndMs }) => {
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
            speechEndMs={speechEndMs}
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
            speechEndMs={speechEndMs}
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
      const transition: TransitionStyle = scene.transition ?? 'cross_dissolve';
      const tObj = !isLast ? getTransition(scene, nextScene, fps) : null;
      const overlap =
        tObj && baseDuration > tObj.frames * 2 ? tObj.frames : 0;
      const prevOverlap = idx === 0 ? 0 : out[idx - 1].overlap;
      const transitionKind = overlap > 0 && tObj ? tObj.kind : 'cut';
      const prevTransitionKind = idx === 0 ? 'cut' : out[idx - 1].transitionKind;

      out.push({
        scene,
        startFrame,
        baseDuration,
        overlap,
        prevOverlap,
        transition,
        transitionKind,
        prevTransitionKind,
      });
    });
    return out;
  }, [timeline.scenes, fps]);

  // Switch activeIdx at exact dark midpoint on dip_to_dark transitions so HUD never bleeds
  const activeIdx = useMemo(() => {
    for (let i = spans.length - 1; i >= 0; i--) {
      const sp = spans[i];
      const switchAt =
        sp.prevTransitionKind === 'dip_to_dark'
          ? sp.startFrame + Math.floor(sp.prevOverlap / 2)
          : sp.startFrame;
      if (frame >= switchAt) return i;
    }
    return 0;
  }, [spans, frame]);

  const activeSpan = spans[activeIdx];
  const activeScene = activeSpan?.scene;

  // Match HUD opacity cleanly to dip_to_dark transitions when switching incompatible layouts
  const hudOpacity = useMemo(() => {
    if (!activeSpan) return 1;
    let op = 1;
    const prevSp = activeIdx > 0 ? spans[activeIdx - 1] : undefined;
    const nextSp = activeIdx < spans.length - 1 ? spans[activeIdx + 1] : undefined;
    if (activeSpan.prevTransitionKind === 'dip_to_dark' && activeSpan.prevOverlap > 0) {
      const mid = activeSpan.startFrame + Math.floor(activeSpan.prevOverlap / 2);
      const end = activeSpan.startFrame + activeSpan.prevOverlap;
      if (frame < end) {
        const diffChrome =
          (prevSp?.scene.year ?? '') !== (activeScene?.year ?? '') ||
          (prevSp?.scene.headline ?? '') !== (activeScene?.headline ?? '') ||
          prevSp?.scene.type === 'chapter_atlas_bar' ||
          prevSp?.scene.type === 'map_pin_anchor' ||
          activeScene?.type === 'chapter_atlas_bar' ||
          activeScene?.type === 'map_pin_anchor';
        if (diffChrome) {
          op = Math.min(
            op,
            interpolate(frame, [mid, end], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }
    if (activeSpan.transitionKind === 'dip_to_dark' && activeSpan.overlap > 0) {
      const nextStart = activeSpan.startFrame + activeSpan.baseDuration;
      const mid = nextStart + Math.floor(activeSpan.overlap / 2);
      if (frame >= nextStart) {
        const diffChrome =
          (nextSp?.scene.year ?? '') !== (activeScene?.year ?? '') ||
          (nextSp?.scene.headline ?? '') !== (activeScene?.headline ?? '') ||
          nextSp?.scene.type === 'chapter_atlas_bar' ||
          nextSp?.scene.type === 'map_pin_anchor' ||
          activeScene?.type === 'chapter_atlas_bar' ||
          activeScene?.type === 'map_pin_anchor';
        if (diffChrome) {
          op = Math.min(
            op,
            interpolate(frame, [nextStart, mid], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }
    return op;
  }, [activeSpan, activeIdx, activeScene, spans, frame]);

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
    <AbsoluteFill style={{ backgroundColor: '#060D17' }}>
      <TransitionSeries>
        {spans.map((span, idx) => {
          const isLast = idx === spans.length - 1;
          const nextScene = !isLast ? spans[idx + 1]?.scene : undefined;
          const tObj = !isLast ? getTransition(span.scene, nextScene, fps) : null;
          return (
            <React.Fragment key={span.scene.id}>
              <TransitionSeries.Sequence
                durationInFrames={span.baseDuration + span.overlap}
              >
                <SceneContent
                  span={span}
                  rmsData={rmsData}
                  speechEndMs={timeline.speech_end_ms}
                />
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
      <AbsoluteFill style={{ opacity: hudOpacity, pointerEvents: 'none', zIndex: 55 }}>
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
      </AbsoluteFill>

      {/* Global subtle 3% animated film/paper grain overlay */}
      <FilmGrainOverlay opacity={0.032} />
    </AbsoluteFill>
  );
};
