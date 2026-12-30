import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { evolvePath } from '@remotion/paths';
import { AnimatedMapScene } from './AnimatedMapScene';
import { COLORS, FONTS } from '../styles/theme';
import {
  KineticLine,
  RobCutawayConfig,
  RobPoseCue,
  RobPoseName,
  VoRmsData,
} from '../types';
import {
  isDualMouthPose,
  isMouthOpenAtFrame,
  resolveRobPoseFile,
} from '../utils/robPose';

interface RobHostOverlayProps {
  id: string;
  config: RobCutawayConfig;
  sceneStartFrame: number;
  durationInFrames: number;
  /** Frames of incoming TransitionSeries overlap — Rob stays hidden until this finishes */
  robEnterFrame?: number;
  /** Frame when outgoing TransitionSeries overlap begins — Rob finishes 0.12s clean exit BEFORE this */
  robExitFrame?: number;
  rmsData?: VoRmsData | null;
}

const resolveCutawayPose = (
  basePose: RobPoseName,
  cues: RobPoseCue[] | undefined,
  sceneStartFrame: number,
  frame: number,
  fps: number
): RobPoseName => {
  if (!cues || cues.length === 0) return basePose;
  const sceneStartMs = (sceneStartFrame / Math.max(1, fps)) * 1000;
  const localMs = (frame / Math.max(1, fps)) * 1000;
  let active = basePose;
  const sorted = [...cues]
    .map((c) => ({
      pose: c.pose,
      local:
        typeof c.at_ms === 'number'
          ? Math.max(0, c.at_ms - sceneStartMs)
          : Math.max(0, c.delay_ms ?? 0),
    }))
    .sort((a, b) => a.local - b.local);
  for (const cue of sorted) {
    if (localMs >= cue.local) active = cue.pose;
  }
  return active;
};

export const RobHostOverlay: React.FC<RobHostOverlayProps> = ({
  id,
  config,
  sceneStartFrame,
  durationInFrames,
  robEnterFrame,
  robExitFrame,
  rmsData,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterStart = Math.max(0, robEnterFrame ?? 0);
  const exitEnd = Math.min(durationInFrames, robExitFrame ?? durationInFrames);

  const globalFrame = sceneStartFrame + frame;
  const mouthOpen = isMouthOpenAtFrame(rmsData, globalFrame, fps);
  const basePose =
    config.pose ?? (config.side === 'right' ? 'pointing_left' : 'pointing_right');
  const activePose = resolveCutawayPose(
    basePose,
    config.pose_cues,
    sceneStartFrame,
    frame,
    fps
  );
  const poseFile = resolveRobPoseFile(activePose, mouthOpen);
  const dualMouth = isDualMouthPose(activePose);

  // 0.35s slide-in overshoot spring starting cleanly after incoming transition completes
  const slideSpring = spring({
    frame: Math.max(0, frame - enterStart),
    fps,
    config: { damping: 14, stiffness: 170, mass: 0.7 },
  });
  const enterOp = interpolate(frame, [enterStart, enterStart + 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOp = interpolate(
    frame,
    [Math.max(enterStart + 4, exitEnd - 4), Math.max(enterStart + 5, exitEnd)],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const robOpacity = enterOp * exitOp;
  const isLeft = config.side === 'left';
  const isCenter = config.side === 'center';
  const robSlideX = isCenter
    ? 0
    : interpolate(slideSpring, [0, 1], [isLeft ? -320 : 320, 0]);
  const robSlideY = isCenter ? interpolate(slideSpring, [0, 1], [160, 0]) : 0;

  // 1.5% idle breathing pulse + gentle speech bounce for single-sprite poses
  const breath = 1 + Math.sin((frame / fps) * Math.PI * 1.15) * 0.015;
  const speechBounce = !dualMouth && mouthOpen ? 1.008 : 1.0;

  // Build 3-tier kinetic lines (map legacy headline/punchline if kinetic_lines absent)
  const kineticLines: KineticLine[] = useMemo(() => {
    if (config.kinetic_lines && config.kinetic_lines.length > 0) {
      return config.kinetic_lines;
    }
    const lines: KineticLine[] = [];
    if (config.headline) {
      lines.push({
        text: config.headline,
        tier: 'setup',
        delay_ms: 200,
        word_stagger_ms: 100,
      });
    }
    if (config.punchline) {
      lines.push({
        text: config.punchline,
        tier: 'punchline',
        delay_ms: 1000,
        word_stagger_ms: 120,
      });
    }
    return lines;
  }, [config.kinetic_lines, config.headline, config.punchline]);

  const punchLineDelayMs =
    kineticLines.find((l) => l.tier === 'punchline')?.delay_ms ?? 1400;
  const punchUnderlinePath =
    'M 4 12 C 120 4, 290 16, 460 8 C 500 6, 530 10, 560 7';
  const punchUnderlineStartF = Math.max(
    enterStart,
    Math.round(((punchLineDelayMs + 260) / 1000) * fps)
  );
  const punchUnderlineProg = interpolate(
    frame,
    [punchUnderlineStartF, punchUnderlineStartF + 16],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    }
  );
  const punchUnderlineEvolved = evolvePath(punchUnderlineProg, punchUnderlinePath);

  const hasProps = Boolean(config.props && config.props.length > 0);
  const hasPortrait = Boolean(config.portrait);

  return (
    <AbsoluteFill
      style={{ backgroundColor: COLORS.oceanBase, overflow: 'hidden' }}
    >
      {/* Active Map OR Sepia Reconstruction behind blur(14px) brightness(0.58) */}
      <AbsoluteFill
        style={{
          filter: 'blur(14px) brightness(0.58)',
          transform: 'scale(1.07)',
        }}
      >
        {config.backdrop_type === 'image' && config.backdrop_image ? (
          <Img
            src={staticFile(config.backdrop_image)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : config.backdrop_map ? (
          <AnimatedMapScene
            id={`blur-${id}`}
            config={config.backdrop_map}
            durationInFrames={durationInFrames}
            freezeProgress={0.55}
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.slateBg }} />
        )}
      </AbsoluteFill>

      {/* Soft atmospheric vignette over blurred backdrop */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(13, 25, 43, 0.08) 32%, rgba(6, 11, 18, 0.74) 100%)',
        }}
      />

      {/* Opposite Explainer Area (ZERO pill badges, ZERO dark boxes, ZERO button rectangles) */}
      <div
        style={{
          position: 'absolute',
          top: isCenter ? 105 : 120,
          bottom: isCenter ? 460 : 88,
          left: isCenter ? 140 : isLeft ? 650 : 96,
          right: isCenter ? 140 : isLeft ? 96 : 660,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: isCenter ? 'center' : 'flex-start',
          textAlign: isCenter ? 'center' : 'left',
          zIndex: 15,
        }}
      >
        {/* Floating Illustrated Prop PNGs OR Warm Cream-Matted Historical Portrait */}
        {(hasProps || hasPortrait) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 40,
              marginBottom: 28,
              flexWrap: 'wrap',
              justifyContent: isCenter ? 'center' : 'flex-start',
            }}
          >
            {config.props?.map((prop, idx) => {
              const dFrame = Math.max(
                enterStart,
                Math.round(((prop.delay_ms ?? 180 + idx * 320) / 1000) * fps)
              );
              const pop = spring({
                frame: Math.max(0, frame - dFrame),
                fps,
                config: { damping: 12, stiffness: 195, mass: 0.7 },
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const sz = Math.max(180, prop.size ?? 195);
              const bob =
                Math.sin((frame / fps) * Math.PI * 1.1 + idx * 1.6) * 4.5;
              const tilt = prop.tilt_deg ?? (idx % 2 === 0 ? -3 : 3);
              return (
                <div
                  key={`cprop-${idx}`}
                  style={{
                    opacity: op,
                    transform: `translateY(${(
                      interpolate(pop, [0, 1], [26, 0]) + bob
                    ).toFixed(1)}px) rotate(${tilt}deg) scale(${interpolate(
                      pop,
                      [0, 1],
                      [0.62, 1]
                    ).toFixed(3)})`,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <Img
                    src={staticFile(prop.src)}
                    style={{
                      width: sz,
                      height: sz,
                      objectFit: 'contain',
                      filter:
                        'drop-shadow(0 18px 30px rgba(0, 0, 0, 0.62)) drop-shadow(0 2px 6px rgba(247, 240, 226, 0.16))',
                    }}
                  />
                </div>
              );
            })}

            {config.portrait && (() => {
              const p = config.portrait;
              const dFrame = Math.max(
                enterStart,
                Math.round(((p.delay_ms ?? 260) / 1000) * fps)
              );
              const pop = spring({
                frame: Math.max(0, frame - dFrame),
                fps,
                config: { damping: 14, stiffness: 175, mass: 0.7 },
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              return (
                <div
                  style={{
                    opacity: op,
                    transform: `rotate(${p.tilt_deg ?? -1.8}deg) scale(${interpolate(
                      pop,
                      [0, 1],
                      [0.78, 1]
                    ).toFixed(3)})`,
                    backgroundColor: COLORS.museumMat,
                    padding: '12px 12px 16px 12px',
                    border: '1px solid rgba(110, 88, 57, 0.35)',
                    boxShadow: '0 22px 46px rgba(0, 0, 0, 0.65)',
                    width: p.width ?? 230,
                  }}
                >
                  <Img
                    src={staticFile(p.src)}
                    style={{
                      width: '100%',
                      aspectRatio: '1 / 1',
                      objectFit: 'cover',
                      display: 'block',
                      filter: 'sepia(0.14) contrast(1.04)',
                    }}
                  />
                  {p.caption && (
                    <div
                      style={{
                        marginTop: 8,
                        fontFamily: FONTS.mono,
                        fontSize: 15,
                        letterSpacing: '0.07em',
                        color: COLORS.inkSepia,
                        textTransform: 'uppercase',
                        textAlign: 'center',
                      }}
                    >
                      {p.caption}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* 3-Tier Word-by-Word Kinetic Typography Stack (white setup -> gold/mint highlight -> crimson #E04B43 punchline) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            alignItems: isCenter ? 'center' : 'flex-start',
          }}
        >
          {kineticLines.map((line, lIdx) => {
            const words = line.text.trim().split(/\s+/);
            const baseDelayMs = line.delay_ms ?? lIdx * 620;
            const staggerMs = line.word_stagger_ms ?? 100;
            const isPunch = line.tier === 'punchline';
            const isHighlight = line.tier === 'highlight';
            const color = isPunch
              ? COLORS.punchCrimson
              : isHighlight
                ? line.highlight_color === 'mint'
                  ? COLORS.highlightMint
                  : COLORS.highlightGold
                : COLORS.white;
            const fontSize = isPunch ? 72 : isHighlight ? 58 : 54;

            return (
              <div
                key={`kline-${lIdx}`}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: isCenter ? 'center' : 'flex-start',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0 16px',
                    justifyContent: isCenter ? 'center' : 'flex-start',
                  }}
                >
                  {words.map((word, wIdx) => {
                    const wf = Math.max(
                      enterStart,
                      Math.round(((baseDelayMs + wIdx * staggerMs) / 1000) * fps)
                    );
                    const wSpring = spring({
                      frame: Math.max(0, frame - wf),
                      fps,
                      config: { damping: 14, stiffness: 220, mass: 0.6 },
                    });
                    const wOp = interpolate(frame, [wf, wf + 5], [0, 1], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    });
                    const wY = interpolate(wSpring, [0, 1], [22, 0]);
                    const wScale = interpolate(wSpring, [0, 1], [0.9, 1]);

                    return (
                      <span
                        key={`w-${lIdx}-${wIdx}`}
                        style={{
                          display: 'inline-block',
                          opacity: wOp,
                          transform: `translateY(${wY.toFixed(1)}px) scale(${wScale.toFixed(3)})`,
                          fontFamily: FONTS.display,
                          fontWeight: 700,
                          fontSize,
                          lineHeight: 1.08,
                          letterSpacing: isPunch ? '0.06em' : '0.05em',
                          textTransform: 'uppercase',
                          color,
                          textShadow: isPunch
                            ? '0 8px 28px rgba(0, 0, 0, 0.85), 0 0 24px rgba(224, 75, 67, 0.28)'
                            : isHighlight
                              ? '0 7px 24px rgba(0, 0, 0, 0.8), 0 0 18px rgba(240, 192, 90, 0.22)'
                              : '0 8px 26px rgba(0, 0, 0, 0.78)',
                        }}
                      >
                        {word}
                      </span>
                    );
                  })}
                </div>

                {/* Hand-drawn crimson brush accent underline beneath bare punchline (ZERO box!) */}
                {isPunch && (
                  <svg
                    viewBox="0 0 564 20"
                    style={{
                      width: 520,
                      maxWidth: '100%',
                      height: 18,
                      marginTop: 6,
                      overflow: 'visible',
                      display: 'block',
                    }}
                  >
                    <path
                      d={punchUnderlinePath}
                      fill="none"
                      stroke={COLORS.punchCrimson}
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      strokeDasharray={punchUnderlineEvolved.strokeDasharray}
                      strokeDashoffset={punchUnderlineEvolved.strokeDashoffset}
                    />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Full-body Rob Cutout Host PNG (~56% frame height, clear of bottom-right 220x100px YT corner) */}
      <div
        style={{
          position: 'absolute',
          bottom: 18,
          ...(isCenter
            ? { left: '50%', marginLeft: -365 }
            : isLeft
              ? { left: 16 }
              : { right: 110 }),
          width: 730,
          height: 730,
          opacity: robOpacity,
          transform: `translate(${robSlideX.toFixed(1)}px, ${robSlideY.toFixed(1)}px) scale(${(
            breath * speechBounce
          ).toFixed(4)})`,
          transformOrigin: 'bottom center',
          zIndex: 20,
        }}
      >
        {/* Soft floor shadow */}
        <div
          style={{
            position: 'absolute',
            bottom: 34,
            left: '48%',
            width: 240,
            height: 28,
            transform: 'translateX(-50%)',
            background:
              'radial-gradient(ellipse, rgba(0, 0, 0, 0.52) 0%, transparent 72%)',
            pointerEvents: 'none',
          }}
        />
        <Img
          src={staticFile(poseFile)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            // Subtle warm-ivory rim keeps dark stick-figure ink crisp over blurred map
            filter:
              'drop-shadow(0 0 2px rgba(247, 240, 226, 0.5)) drop-shadow(0 18px 34px rgba(0, 0, 0, 0.62))',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
