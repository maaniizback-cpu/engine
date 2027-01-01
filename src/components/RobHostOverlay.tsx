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
import { RobRig } from './RobRig';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import {
  KineticLine,
  LipSyncData,
  RobArmPose,
  RobCutawayConfig,
  RobPoseCue,
  RobPoseName,
  VoRmsData,
} from '../types';
import {
  getMouthStateAtFrame,
  normalizeRobArmPose,
} from '../utils/robPose';

interface RobHostOverlayProps {
  id: string;
  config: RobCutawayConfig;
  sceneStartFrame: number;
  durationInFrames: number;
  robEnterFrame?: number;
  robExitFrame?: number;
  rmsData?: VoRmsData | null;
  lipSync?: LipSyncData | null;
  speechEndMs?: number;
}

const resolveArmPose = (
  basePose: RobPoseName | undefined,
  cues: RobPoseCue[] | undefined,
  side: 'left' | 'right' | 'center',
  sceneStartFrame: number,
  frame: number,
  fps: number
): { armPose: RobArmPose; prevArmPose: RobArmPose | null; framesSinceChange: number } => {
  const initial = normalizeRobArmPose(basePose, side);
  if (!cues || cues.length === 0) {
    return { armPose: initial, prevArmPose: null, framesSinceChange: 999 };
  }
  const sceneStartMs = (sceneStartFrame / Math.max(1, fps)) * 1000;
  const localMs = (frame / Math.max(1, fps)) * 1000;
  let active: RobArmPose = initial;
  let prev: RobArmPose | null = null;
  let changeLocalMs = 0;
  const sorted = [...cues]
    .map((c) => ({
      arm: normalizeRobArmPose(c.pose, side),
      local:
        typeof c.at_ms === 'number'
          ? Math.max(0, c.at_ms - sceneStartMs)
          : Math.max(0, c.delay_ms ?? 0),
    }))
    .sort((a, b) => a.local - b.local);
  for (const cue of sorted) {
    if (localMs >= cue.local) {
      if (cue.arm !== active) {
        prev = active;
        changeLocalMs = cue.local;
      }
      active = cue.arm;
    }
  }
  const changeFrame = Math.round((changeLocalMs / 1000) * fps);
  return {
    armPose: active,
    prevArmPose: prev,
    framesSinceChange: prev ? Math.max(0, frame - changeFrame) : 999,
  };
};

/**
 * RobHostOverlay V4 — Grounded, planted RobRig documentary explainer.
 * - ZERO vertical drift, breathing oscillation, speech bounce, or pop-in slide loops.
 * - Feet anchored strictly at bottom baseline for the full concept beat.
 * - Smooth damped 0.25s articulated arm sweeps aligned to emphasis word cues.
 * - 3-state mouth driven by compact 30fps `lip_sync.json` (closes immediately on silence/post-VO).
 */
export const RobHostOverlay: React.FC<RobHostOverlayProps> = ({
  id,
  config,
  sceneStartFrame,
  durationInFrames,
  robEnterFrame,
  rmsData,
  lipSync,
  speechEndMs,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterStart = Math.max(0, robEnterFrame ?? 0);

  const globalFrame = sceneStartFrame + frame;
  const mouthState = getMouthStateAtFrame(
    lipSync,
    rmsData,
    globalFrame,
    fps,
    speechEndMs
  );
  const { armPose, prevArmPose, framesSinceChange } = resolveArmPose(
    config.pose,
    config.pose_cues,
    config.side,
    sceneStartFrame,
    frame,
    fps
  );

  const isLeft = config.side === 'left';
  const isCenter = config.side === 'center';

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
    Math.round(((punchLineDelayMs + 220) / 1000) * fps)
  );
  const punchUnderlineProg = interpolate(
    frame,
    [punchUnderlineStartF, punchUnderlineStartF + 14],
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

  // Subtle continuous background drift beneath blur while keeping RobRig strictly 0px locked
  const bgScale = interpolate(
    frame,
    [0, Math.max(2, durationInFrames - 1)],
    [1.07, 1.115],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const bgTx = interpolate(
    frame,
    [0, Math.max(2, durationInFrames - 1)],
    [0, -14],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill
      style={{ backgroundColor: COLORS.oceanBase, overflow: 'hidden' }}
    >
      {/* Blurred Map or Sepia Reconstruction Backdrop */}
      <AbsoluteFill
        style={{
          filter: 'blur(14px) brightness(0.56)',
          transform: `scale(${bgScale.toFixed(4)}) translateX(${bgTx.toFixed(1)}px)`,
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
            hideRegionLabel
          />
        ) : (
          <AbsoluteFill style={{ backgroundColor: COLORS.oceanBase }} />
        )}
      </AbsoluteFill>

      {/* Soft atmospheric vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(13, 25, 43, 0.08) 32%, rgba(6, 11, 18, 0.72) 100%)',
        }}
      />

      {/* Explainer Content Area (ZERO pills, ZERO boxes, ZERO ghost circles) */}
      <div
        style={{
          position: 'absolute',
          top: isCenter ? 105 : 120,
          bottom: isCenter ? 460 : 88,
          left: isCenter ? 140 : isLeft ? 610 : 96,
          right: isCenter ? 140 : isLeft ? 96 : 620,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: isCenter ? 'center' : 'flex-start',
          textAlign: isCenter ? 'center' : 'left',
          zIndex: 15,
        }}
      >
        {(hasProps || hasPortrait) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 38,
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
                config: SPRING_V31,
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const sz = Math.max(180, prop.size ?? 195);
              const tilt = prop.tilt_deg ?? (idx % 2 === 0 ? -2.5 : 2.5);
              return (
                <div
                  key={`cprop-${idx}`}
                  style={{
                    opacity: op,
                    transform: `translateY(${interpolate(pop, [0, 1], [12, 0]).toFixed(1)}px) rotate(${tilt}deg) scale(${interpolate(
                      pop,
                      [0, 1],
                      [0.9, 1]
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
                        'drop-shadow(0 18px 28px rgba(0, 0, 0, 0.58))',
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
                config: SPRING_V31,
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              return (
                <div
                  style={{
                    opacity: op,
                    transform: `translateY(${interpolate(pop, [0, 1], [12, 0]).toFixed(1)}px) rotate(${p.tilt_deg ?? -1.6}deg) scale(${interpolate(
                      pop,
                      [0, 1],
                      [0.9, 1]
                    ).toFixed(3)})`,
                    backgroundColor: COLORS.museumMat,
                    padding: '12px 12px 16px 12px',
                    border: '1px solid rgba(110, 88, 57, 0.35)',
                    boxShadow: '0 22px 44px rgba(0, 0, 0, 0.62)',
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

        {/* 3-Tier Word-by-Word Kinetic Typography Stack */}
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
            const staggerMs = line.word_stagger_ms ?? 95;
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
                      config: SPRING_V31,
                    });
                    const wOp = interpolate(frame, [wf, wf + 5], [0, 1], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    });
                    const wY = interpolate(wSpring, [0, 1], [12, 0]);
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

      {/* Planted Grounded RobRig — EXACT baseline, 0 px vertical drift, ZERO pop-in/out */}
      <div
        style={{
          position: 'absolute',
          bottom: 24,
          ...(isCenter
            ? { left: '50%', transform: 'translateX(-50%)' }
            : isLeft
              ? { left: 78 }
              : { right: 170 }),
          zIndex: 20,
          pointerEvents: 'none',
        }}
      >
        <RobRig
          globalFrame={globalFrame}
          fps={fps}
          armPose={armPose}
          prevArmPose={prevArmPose}
          framesSincePoseChange={framesSinceChange}
          mouthState={mouthState}
          height={640}
          shadowTheme="dark"
        />
      </div>
    </AbsoluteFill>
  );
};
