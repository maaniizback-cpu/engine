import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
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
import { COLORS, FONTS } from '../styles/theme';
import {
  LipSyncData,
  TimelineScene,
  TimelineSpec,
  TransitionStyle,
  VoRmsData,
} from '../types';

export type MainDocProps = {
  timeline: TimelineSpec;
  rmsData?: VoRmsData | null;
  lipSync?: LipSyncData | null;
  maxDurationInFrames?: number;
};

interface SceneSpan {
  scene: TimelineScene;
  startFrame: number;
  baseDuration: number;
  overlap: number;
  prevOverlap: number;
  transition: TransitionStyle;
  transitionKind: 'slide_left' | 'slide_right' | 'cross_dissolve' | 'blur_focus' | 'cut';
  prevTransitionKind: 'slide_left' | 'slide_right' | 'cross_dissolve' | 'blur_focus' | 'cut';
}

/**
 * V4 Fast Directional Slide Presentation (7 frames = 0.23s @ 30fps).
 * Zero dip-to-dark, zero fade-to-black, zero overlapping HUD bleed.
 */
const slideDirectionalPresentation = (
  direction: 'left' | 'right' = 'left'
): TransitionPresentation<Record<string, unknown>> => {
  const sign = direction === 'left' ? -1 : 1;
  return {
    component: ({ children, presentationDirection, presentationProgress }) => {
      const eased = Easing.out(Easing.cubic)(presentationProgress);
      const isEntering = presentationDirection === 'entering';
      const tx = isEntering
        ? interpolate(eased, [0, 1], [-sign * 100, 0])
        : interpolate(eased, [0, 1], [0, sign * 100]);

      return (
        <AbsoluteFill
          style={{
            transform: `translateX(${tx.toFixed(2)}%)`,
            overflow: 'hidden',
          }}
        >
          {children}
        </AbsoluteFill>
      );
    },
    props: {},
  };
};

/**
 * V4 Blur Focus Shift (9 frames = 0.30s @ 30fps) for planted-host background changes.
 * Strictly zero dark dip.
 */
const blurFocusPresentation = (): TransitionPresentation<Record<string, unknown>> => {
  return {
    component: ({ children, presentationDirection, presentationProgress }) => {
      const isEntering = presentationDirection === 'entering';
      const opacity = isEntering
        ? interpolate(presentationProgress, [0, 1], [0, 1])
        : interpolate(presentationProgress, [0, 1], [1, 0]);
      const blur = isEntering
        ? interpolate(presentationProgress, [0, 1], [8, 0])
        : interpolate(presentationProgress, [0, 1], [0, 8]);
      return (
        <AbsoluteFill
          style={{
            opacity,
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

function hasIncompatibleChrome(curr: TimelineScene, next: TimelineScene): boolean {
  const specialTypes = new Set(['chapter_atlas_bar', 'map_pin_anchor', 'parchment_board', 'split_contrast', 'mini_skit', 'rob_cutaway', 'dossier']);
  if (specialTypes.has(curr.type) || specialTypes.has(next.type)) {
    return curr.type !== next.type;
  }
  return false;
}

/**
 * V4 Transition Grammar — STRICT BAN on dip_to_dark / fade-to-black.
 * Only: cut (0f), slide_left/slide_right (7f = 0.23s), cross_dissolve (8f = 0.27s,
 * ONLY between compatible map/reconstruction views with zero incompatible banner bleed),
 * and blur_focus (9f = 0.30s).
 */
function getTransition(
  curr: TimelineScene,
  next?: TimelineScene
): {
  presentation: TransitionPresentation<Record<string, unknown>>;
  frames: number;
  kind: 'slide_left' | 'slide_right' | 'cross_dissolve' | 'blur_focus';
} | null {
  if (!next) return null;
  const requested: TransitionStyle = curr.transition ?? 'cross_dissolve';
  if (requested === 'cut') return null;

  const bothMaps = curr.type === 'map' && next.type === 'map';
  const mapRecon =
    (curr.type === 'map' && next.type === 'reconstruction') ||
    (curr.type === 'reconstruction' && next.type === 'map');

  if (requested === 'blur_focus') {
    return {
      presentation: blurFocusPresentation(),
      frames: 9,
      kind: 'blur_focus',
    };
  }

  if (requested === 'slide_right') {
    return {
      presentation: slideDirectionalPresentation('right'),
      frames: 7,
      kind: 'slide_right',
    };
  }

  if (requested === 'slide_left' || requested === 'dip_to_dark') {
    // Auto-replace any legacy dip_to_dark with crisp directional slide (zero fade-to-black!)
    return {
      presentation: slideDirectionalPresentation('left'),
      frames: 7,
      kind: 'slide_left',
    };
  }

  // Allow cross_dissolve ONLY between compatible maps or map<->reconstruction (never bleed incompatible cards/banners)
  if ((bothMaps || mapRecon) && !hasIncompatibleChrome(curr, next)) {
    return {
      presentation: fade() as unknown as TransitionPresentation<Record<string, unknown>>,
      frames: 8,
      kind: 'cross_dissolve',
    };
  }

  // All other incompatible layout switches use crisp fast directional slide (zero dip-to-dark, zero banner bleed)
  return {
    presentation: slideDirectionalPresentation('left'),
    frames: 7,
    kind: 'slide_left',
  };
}

const SceneContent: React.FC<{
  span: SceneSpan;
  rmsData?: VoRmsData | null;
  lipSync?: LipSyncData | null;
  speechEndMs?: number;
}> = ({ span, rmsData, lipSync, speechEndMs }) => {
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
            hideRegionLabel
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
            lipSync={lipSync}
            speechEndMs={speechEndMs}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }} />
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
            lipSync={lipSync}
            speechEndMs={speechEndMs}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: '#EFDDBC' }} />
        );
      case 'split_contrast':
      case 'mini_skit':
        return scene.split_contrast ? (
          <SplitContrast
            config={scene.split_contrast}
            durationInFrames={totalDur}
          />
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
              <AbsoluteFill style={{ filter: 'blur(12px)', transform: 'scale(1.06)' }}>
                <AnimatedMapScene
                  id={`dos-${scene.id}`}
                  config={scene.map}
                  durationInFrames={totalDur}
                  freezeProgress={0.5}
                  hideRegionLabel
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
      {scene.archival_inset && (
        <ArchivalInset
          config={scene.archival_inset}
          durationInFrames={totalDur}
        />
      )}
      {scene.type !== 'dossier' && scene.dossier && (
        <DossierCard config={scene.dossier} />
      )}
      {scene.rule_stamp && <RuleStampBadge config={scene.rule_stamp} />}
    </AbsoluteFill>
  );
};

function resolveSceneYearAtTime(scene: TimelineScene | undefined, globalMs: number): {
  year?: string;
  prevYear?: string;
  changedAtMs: number;
} {
  if (!scene) return { changedAtMs: 0 };
  const baseYear = scene.year;
  const cues = scene.year_cues;
  if (!cues || cues.length === 0) {
    return { year: baseYear, prevYear: undefined, changedAtMs: scene.start_ms };
  }
  const sorted = [...cues].sort((a, b) => a.at_ms - b.at_ms);
  let cur = baseYear;
  let prev: string | undefined;
  let changedAt = scene.start_ms;
  for (const c of sorted) {
    if (globalMs >= c.at_ms) {
      if (c.year !== cur) {
        prev = cur;
        changedAt = c.at_ms;
      }
      cur = c.year;
    }
  }
  return { year: cur, prevYear: prev, changedAtMs: changedAt };
}

/**
 * RobExplainsDoc V4 — Strictly ZERO <Audio> tags.
 * Zero dip-to-dark transitions. Dynamic year_cues with 0.4s smooth crossfade.
 */
export const MainDoc: React.FC<MainDocProps> = ({ timeline, rmsData, lipSync }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalMs = (frame / Math.max(1, fps)) * 1000;

  const spans = useMemo<SceneSpan[]>(() => {
    const out: SceneSpan[] = [];
    timeline.scenes.forEach((scene, idx) => {
      const startFrame = Math.round((scene.start_ms / 1000) * fps);
      const endFrame = Math.round((scene.end_ms / 1000) * fps);
      const baseDuration = Math.max(1, endFrame - startFrame);
      const isLast = idx === timeline.scenes.length - 1;
      const nextScene = !isLast ? timeline.scenes[idx + 1] : undefined;
      const transition: TransitionStyle = scene.transition ?? 'cross_dissolve';
      const tObj = !isLast ? getTransition(scene, nextScene) : null;
      const overlap = tObj && baseDuration > tObj.frames * 2 ? tObj.frames : 0;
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

  // Switch activeIdx crisply at midpoint of slide/blur transition so two incompatible banners NEVER overlap
  const activeIdx = useMemo(() => {
    for (let i = spans.length - 1; i >= 0; i--) {
      const sp = spans[i];
      const switchAt =
        sp.prevOverlap > 0
          ? sp.startFrame + Math.floor(sp.prevOverlap / 2)
          : sp.startFrame;
      if (frame >= switchAt) return i;
    }
    return 0;
  }, [spans, frame]);

  const activeSpan = spans[activeIdx];
  const activeScene = activeSpan?.scene;
  const prevScene = activeIdx > 0 ? spans[activeIdx - 1]?.scene : undefined;

  // V4 warm parchment boards always use light theme charcoal stamp tab
  const yearTheme: 'light' | 'dark' =
    activeScene?.type === 'parchment_board' ? 'light' : 'dark';

  const yearInfo = useMemo(
    () => resolveSceneYearAtTime(activeScene, globalMs),
    [activeScene, globalMs]
  );

  const prevSceneYear = useMemo(() => {
    if (yearInfo.prevYear) return yearInfo.prevYear;
    if (!prevScene) return undefined;
    return resolveSceneYearAtTime(prevScene, prevScene.end_ms - 50).year;
  }, [yearInfo.prevYear, prevScene]);

  const yearLocalFrame = useMemo(() => {
    if (!yearInfo.year) return 15;
    // Mid-scene year cue change
    if (yearInfo.changedAtMs > (activeScene?.start_ms ?? 0)) {
      return Math.max(0, Math.round(((globalMs - yearInfo.changedAtMs) / 1000) * fps));
    }
    let startIdx = activeIdx;
    while (startIdx > 0) {
      const p = spans[startIdx - 1]?.scene;
      const pYear = resolveSceneYearAtTime(p, (p?.end_ms ?? 0) - 50).year;
      const pTheme = p?.type === 'parchment_board' ? 'light' : 'dark';
      if ((pYear ?? '') === yearInfo.year && pTheme === yearTheme) {
        startIdx -= 1;
      } else {
        break;
      }
    }
    return Math.max(0, frame - (spans[startIdx]?.startFrame ?? 0));
  }, [yearInfo, activeScene, activeIdx, spans, frame, fps, globalMs, yearTheme]);

  // Prevent duplicate headings across HeadlineStrip, YearBadge, ParchmentBoard, RobHostOverlay & full-card beats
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
    if (yearInfo.year && hlNorm === yearInfo.year.trim().toLowerCase()) {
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
      if (
        rc.kinetic_lines?.some((k) => {
          const kNorm = k.text.trim().toLowerCase();
          return hlNorm === kNorm || kNorm.includes(hlNorm) || hlNorm.includes(kNorm);
        })
      ) {
        return undefined;
      }
    }
    return hl;
  }, [activeScene, yearInfo.year]);

  const headlineLocalFrame = useMemo(() => {
    if (!displayHeadline) return 15;
    let startIdx = activeIdx;
    while (startIdx > 0) {
      const prev = spans[startIdx - 1]?.scene;
      if ((prev?.headline ?? '').trim().toLowerCase() === displayHeadline.toLowerCase()) {
        startIdx -= 1;
      } else {
        break;
      }
    }
    const sp = spans[startIdx];
    const enterStart =
      sp && sp.prevOverlap > 0
        ? sp.startFrame + Math.floor(sp.prevOverlap / 2)
        : (sp?.startFrame ?? 0);
    return Math.max(0, frame - enterStart);
  }, [displayHeadline, activeIdx, spans, frame]);

  // Prevent top-ribbon overlap on cross_dissolve / slide / blur_focus:
  // fade outgoing HeadlineStrip 1->0 in first half, fade incoming 0->1 in second half.
  const headlineOpacity = useMemo(() => {
    if (!displayHeadline || !activeSpan) return 1;
    let op = 1;
    const curHl = displayHeadline.toLowerCase();
    const prevSp = activeIdx > 0 ? spans[activeIdx - 1] : undefined;
    const nextSp = activeIdx < spans.length - 1 ? spans[activeIdx + 1] : undefined;

    if (activeSpan.prevOverlap > 0) {
      const prevHl = (prevSp?.scene.headline ?? '').trim().toLowerCase();
      if (prevHl !== curHl) {
        const mid = activeSpan.startFrame + Math.floor(activeSpan.prevOverlap / 2);
        const end = activeSpan.startFrame + activeSpan.prevOverlap;
        if (frame < end) {
          op = Math.min(
            op,
            interpolate(frame, [mid, Math.max(mid + 1, end)], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }

    if (activeSpan.overlap > 0) {
      const nextHl = (nextSp?.scene.headline ?? '').trim().toLowerCase();
      if (nextHl !== curHl) {
        const outStart = activeSpan.startFrame + activeSpan.baseDuration;
        const mid = outStart + Math.floor(activeSpan.overlap / 2);
        if (frame >= outStart) {
          op = Math.min(
            op,
            interpolate(frame, [outStart, Math.max(outStart + 1, mid)], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }

    return op;
  }, [displayHeadline, activeSpan, activeIdx, spans, frame]);

  const displayRegionLabel = useMemo(() => {
    if (activeScene?.type !== 'map') return undefined;
    const rl = activeScene.map?.region_label?.trim();
    return rl || undefined;
  }, [activeScene]);

  const regionLabelOpacity = useMemo(() => {
    if (!displayRegionLabel || !activeSpan) return 1;
    let op = 1;
    const curRl = displayRegionLabel.toLowerCase();
    const prevSp = activeIdx > 0 ? spans[activeIdx - 1] : undefined;
    const nextSp = activeIdx < spans.length - 1 ? spans[activeIdx + 1] : undefined;

    if (activeSpan.prevOverlap > 0) {
      const prevRl =
        prevSp?.scene.type === 'map'
          ? (prevSp.scene.map?.region_label ?? '').trim().toLowerCase()
          : '';
      if (prevRl !== curRl) {
        const mid = activeSpan.startFrame + Math.floor(activeSpan.prevOverlap / 2);
        const end = activeSpan.startFrame + activeSpan.prevOverlap;
        if (frame < end) {
          op = Math.min(
            op,
            interpolate(frame, [mid, Math.max(mid + 1, end)], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }

    if (activeSpan.overlap > 0) {
      const nextRl =
        nextSp?.scene.type === 'map'
          ? (nextSp.scene.map?.region_label ?? '').trim().toLowerCase()
          : '';
      if (nextRl !== curRl) {
        const outStart = activeSpan.startFrame + activeSpan.baseDuration;
        const mid = outStart + Math.floor(activeSpan.overlap / 2);
        if (frame >= outStart) {
          op = Math.min(
            op,
            interpolate(frame, [outStart, Math.max(outStart + 1, mid)], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            })
          );
        }
      }
    }

    return op;
  }, [displayRegionLabel, activeSpan, activeIdx, spans, frame]);

  const isBoardCompact = activeScene?.type === 'parchment_board';

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }}>
      <TransitionSeries>
        {spans.map((span, idx) => {
          const isLast = idx === spans.length - 1;
          const nextScene = !isLast ? spans[idx + 1]?.scene : undefined;
          const tObj = !isLast ? getTransition(span.scene, nextScene) : null;
          return (
            <React.Fragment key={span.scene.id}>
              <TransitionSeries.Sequence durationInFrames={span.baseDuration + span.overlap}>
                <SceneContent
                  span={span}
                  rmsData={rmsData}
                  lipSync={lipSync}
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

      {/* Persistent Editorial HUD Chrome (single active banner, smooth 0.4s year crossfade) */}
      <AbsoluteFill style={{ pointerEvents: 'none', zIndex: 55 }}>
        {activeScene?.type !== 'chapter_atlas_bar' &&
          activeScene?.type !== 'map_pin_anchor' && (
            <YearBadge
              year={yearInfo.year}
              prevYear={prevSceneYear}
              theme={yearTheme}
              localFrame={yearLocalFrame}
            />
          )}
        <div style={{ opacity: headlineOpacity }}>
          <HeadlineStrip
            headline={displayHeadline}
            localFrame={headlineLocalFrame}
            compact={isBoardCompact}
          />
        </div>
        {displayRegionLabel && (
          <div
            style={{
              position: 'absolute',
              left: 96,
              bottom: 58,
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              opacity: regionLabelOpacity,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: 3,
                height: 20,
                backgroundColor: COLORS.brass,
                boxShadow: '0 2px 6px rgba(0,0,0,0.75)',
              }}
            />
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 17,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'rgba(247, 240, 226, 0.9)',
                textShadow:
                  '0 2px 10px rgba(0, 0, 0, 0.9), 0 1px 3px rgba(0, 0, 0, 0.95)',
              }}
            >
              {displayRegionLabel}
            </div>
          </div>
        )}
      </AbsoluteFill>

      <FilmGrainOverlay opacity={0.028} />
    </AbsoluteFill>
  );
};
