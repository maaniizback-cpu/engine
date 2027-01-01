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
import { RobRig } from './RobRig';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import {
  BoardFlag,
  BoardPropItem,
  LipSyncData,
  ParchmentBoardConfig,
  RobArmPose,
  RobPoseCue,
  RobPoseName,
  VoRmsData,
} from '../types';
import {
  getMouthStateAtFrame,
  normalizeRobArmPose,
} from '../utils/robPose';

interface ParchmentBoardProps {
  config: ParchmentBoardConfig;
  sceneStartMs: number;
  sceneStartFrame: number;
  durationInFrames: number;
  robEnterFrame?: number;
  robExitFrame?: number;
  rmsData?: VoRmsData | null;
  lipSync?: LipSyncData | null;
  speechEndMs?: number;
}

const resolveActiveArmPose = (
  basePose: RobPoseName | undefined,
  cues: RobPoseCue[] | undefined,
  robSide: 'left' | 'right' | 'none',
  sceneStartMs: number,
  localMs: number,
  fps: number,
  currentFrame: number
): { armPose: RobArmPose; prevArmPose: RobArmPose | null; framesSinceChange: number } => {
  const side: 'left' | 'right' = robSide === 'right' ? 'right' : 'left';
  const initial = normalizeRobArmPose(basePose, side);
  if (!cues || cues.length === 0) {
    return { armPose: initial, prevArmPose: null, framesSinceChange: 999 };
  }
  const normalized = cues
    .map((c) => {
      const triggerLocalMs =
        typeof c.at_ms === 'number'
          ? Math.max(0, c.at_ms - sceneStartMs)
          : Math.max(0, c.delay_ms ?? 0);
      return { arm: normalizeRobArmPose(c.pose, side), triggerLocalMs };
    })
    .sort((a, b) => a.triggerLocalMs - b.triggerLocalMs);

  let active: RobArmPose = initial;
  let prev: RobArmPose | null = null;
  let changeLocalMs = 0;
  for (const cue of normalized) {
    if (localMs >= cue.triggerLocalMs) {
      if (cue.arm !== active) {
        prev = active;
        changeLocalMs = cue.triggerLocalMs;
      }
      active = cue.arm;
    }
  }
  const changeFrame = Math.round((changeLocalMs / 1000) * fps);
  return {
    armPose: active,
    prevArmPose: prev,
    framesSinceChange: prev ? Math.max(0, currentFrame - changeFrame) : 999,
  };
};

const FlagMini: React.FC<{ flag: BoardFlag }> = ({ flag }) => {
  const isHoriz = flag.orientation === 'horizontal';
  const count = Math.max(1, flag.colors.length);
  return (
    <div
      style={{
        width: 112,
        height: 70,
        display: 'flex',
        flexDirection: isHoriz ? 'column' : 'row',
        border: '2px solid rgba(42, 34, 27, 0.72)',
        boxShadow: '0 8px 18px rgba(24, 18, 12, 0.22)',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {flag.colors.map((c, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            backgroundColor: c,
            [isHoriz ? 'height' : 'width']: `${100 / count}%`,
          }}
        />
      ))}
    </div>
  );
};

const BRUSH_UNDERLINE_PATHS = [
  'M 4 12 C 42 5, 118 15, 188 9 C 204 8, 214 10, 224 8',
  'M 4 10 C 56 15, 126 5, 192 11 C 206 12, 216 9, 224 10',
  'M 4 13 C 48 6, 134 14, 196 7 C 208 6, 216 8, 224 9',
  'M 4 9 C 52 14, 122 6, 190 12 C 204 13, 215 10, 224 8',
];

const HandDrawnUnderline: React.FC<{
  width: number;
  progress: number;
  color: string;
  variantIdx: number;
}> = ({ width, progress, color, variantIdx }) => {
  const d = BRUSH_UNDERLINE_PATHS[variantIdx % BRUSH_UNDERLINE_PATHS.length];
  const evolved = evolvePath(Math.max(0, Math.min(1, progress)), d);
  return (
    <svg
      viewBox="0 0 228 20"
      style={{
        width,
        height: 16,
        overflow: 'visible',
        display: 'block',
        margin: '4px auto 6px auto',
      }}
    >
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={4.2}
        strokeLinecap="round"
        strokeDasharray={evolved.strokeDasharray}
        strokeDashoffset={evolved.strokeDashoffset}
        opacity={0.92}
      />
    </svg>
  );
};

/**
 * ParchmentBoard V4 — Warm HS-matched #EFDDBC canvas with grounded RobRig.
 * - ZERO blank 02/03 ghost placeholder circles! Items reveal cleanly as spoken.
 * - ZERO dark slate void boards! Warm parchment with #BEB096 corner vignette (~0.76 ratio).
 * - ZERO Rob floating, breathing scale, pose bounce, or slide pop-in/out!
 */
export const ParchmentBoard: React.FC<ParchmentBoardProps> = ({
  config,
  sceneStartMs,
  sceneStartFrame,
  durationInFrames,
  rmsData,
  lipSync,
  speechEndMs,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // V4 style lock: warm parchment canvas (#EFDDBC -> #BEB096 corners) eliminating empty dark voids
  const fg = COLORS.inkSepia;
  const subFg = '#241C14';
  const inkLineColor = 'rgba(66, 49, 32, 0.48)';
  const accentDefault = COLORS.crimson;

  const robSide = config.rob_side ?? 'none';
  const hasRob = robSide !== 'none';
  const globalFrame = sceneStartFrame + frame;
  const localMs = (frame / Math.max(1, fps)) * 1000;
  const mouthState = getMouthStateAtFrame(
    lipSync,
    rmsData,
    globalFrame,
    fps,
    speechEndMs
  );
  const { armPose, prevArmPose, framesSinceChange } = resolveActiveArmPose(
    config.rob_pose,
    config.rob_pose_cues,
    robSide,
    sceneStartMs,
    localMs,
    fps,
    frame
  );

  const items: BoardPropItem[] = useMemo(() => {
    if (config.items && config.items.length > 0) return config.items;
    const legacyPropMap: Record<string, string> = {
      shield: 'props/crossed_swords.png',
      gear: 'props/steam_train.png',
      scales: 'props/brass_scales.png',
      scroll: 'props/treaty_scroll.png',
      swords: 'props/crossed_swords.png',
      ship: 'props/gunboat.png',
      map: 'props/antique_globe.png',
      crown: 'props/money_pouch.png',
    };
    return (config.rows ?? []).map((r, i) => ({
      prop: legacyPropMap[r.icon ?? 'scroll'] ?? 'props/treaty_scroll.png',
      portrait: r.portrait,
      title: r.heading,
      subtitle: r.detail,
      trigger_ms: r.trigger_ms,
      delay_ms: r.delay_ms ?? 250 + i * 500,
      flourish: i < (config.rows?.length ?? 0) - 1 ? 'arrow_next' : 'underline',
    }));
  }, [config.items, config.rows]);

  const titleUnderlinePath =
    'M 6 12 C 110 4, 240 16, 368 8 C 402 6, 424 10, 444 7';
  const titleUnderlineProg = interpolate(frame, [4, 22], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const titleUnderlineEvolved = evolvePath(titleUnderlineProg, titleUnderlinePath);

  const isFourGrid = items.length === 4;
  const contentLeft = hasRob && robSide === 'left' ? 540 : 72;
  const contentRight = hasRob && robSide === 'right' ? 560 : 72;

  const itemTriggerFrames = items.map((item, idx) => {
    const localDelayMs =
      typeof item.trigger_ms === 'number'
        ? Math.max(0, item.trigger_ms - sceneStartMs)
        : item.delay_ms ?? 260 + idx * 550;
    return Math.round((localDelayMs / 1000) * fps);
  });

  // Subtle continuous canvas scale drift (1.00 -> 1.025) while keeping grounded RobRig strictly locked at 0px drift
  const canvasScale = interpolate(
    frame,
    [0, Math.max(2, durationInFrames - 1)],
    [1.0, 1.025],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Active-card emphasis: highlight the latest spoken item
  let activeItemIdx = -1;
  for (let i = 0; i < itemTriggerFrames.length; i++) {
    if (frame >= itemTriggerFrames[i]) activeItemIdx = i;
  }

  const isDynamicRow = !isFourGrid && (items.length === 2 || items.length === 3);
  const dynamicXPcts =
    items.length === 2
      ? [28, 72]
      : items.length === 3
        ? [17, 50, 83]
        : items.map((_, i) => ((i + 0.5) / Math.max(1, items.length)) * 100);

  const connectorArcs = isFourGrid
    ? [
        { d: 'M 470 148 Q 600 96 715 148', tip: [715, 148], angle: 24, toIdx: 1 },
        { d: 'M 735 280 Q 590 320 450 374', tip: [450, 374], angle: 160, toIdx: 2 },
        { d: 'M 470 492 Q 600 540 715 492', tip: [715, 492], angle: -24, toIdx: 3 },
      ]
    : items.length === 3
      ? [0, 1].map((i) => {
          const xA = (dynamicXPcts[i] / 100) * 1200 + 132;
          const xB = (dynamicXPcts[i + 1] / 100) * 1200 - 132;
          const mx = (xA + xB) / 2;
          return {
            d: `M ${xA.toFixed(1)} 238 Q ${mx.toFixed(1)} 188 ${xB.toFixed(1)} 238`,
            tip: [xB, 238],
            angle: 26,
            toIdx: i + 1,
          };
        })
      : items.length === 2
        ? (() => {
            const xA = (dynamicXPcts[0] / 100) * 1200 + 152;
            const xB = (dynamicXPcts[1] / 100) * 1200 - 152;
            const mx = (xA + xB) / 2;
            return [
              {
                d: `M ${xA.toFixed(1)} 248 Q ${mx.toFixed(1)} 188 ${xB.toFixed(1)} 248`,
                tip: [xB, 248],
                angle: 24,
                toIdx: 1,
              },
            ];
          })()
        : [];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#EFDDBC',
        backgroundImage:
          'radial-gradient(ellipse at 46% 45%, #F7ECDA 0%, #EFDDBC 58%, #BEB096 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Smoothly drifting parchment canvas wrapper (RobRig sits OUTSIDE so feet stay 0px locked) */}
      <AbsoluteFill
        style={{
          transform: `scale(${canvasScale.toFixed(4)})`,
          transformOrigin: 'center center',
        }}
      >
      {/* Subtle tactile paper grain */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.08,
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern id="v4-paper-grain" width="180" height="180" patternUnits="userSpaceOnUse">
            <line x1="0" y1="22" x2="180" y2="22" stroke="#6E5839" strokeWidth="0.8" strokeDasharray="20 26" />
            <line x1="0" y1="68" x2="180" y2="68" stroke="#5E4A2F" strokeWidth="0.7" strokeDasharray="36 20" />
            <line x1="0" y1="114" x2="180" y2="114" stroke="#7A6241" strokeWidth="0.8" strokeDasharray="14 30" />
            <line x1="0" y1="158" x2="180" y2="158" stroke="#5A462B" strokeWidth="0.6" strokeDasharray="28 22" />
            <circle cx="34" cy="44" r="1.3" fill="#6E5839" />
            <circle cx="128" cy="86" r="1.0" fill="#5A462B" />
          </pattern>
        </defs>
        <rect width="1920" height="1080" fill="url(#v4-paper-grain)" />
      </svg>

      {/* Faint antique compass rose opposite Rob */}
      {(config.show_watermark ?? true) && (
        <svg
          viewBox="0 0 700 700"
          style={{
            position: 'absolute',
            [robSide === 'left' ? 'right' : 'left']: -120,
            bottom: -150,
            width: 640,
            height: 640,
            opacity: 0.09,
            pointerEvents: 'none',
          }}
        >
          <circle cx={350} cy={350} r={320} fill="none" stroke="#3C2F21" strokeWidth={1.6} strokeDasharray="10 10" />
          <circle cx={350} cy={350} r={255} fill="none" stroke="#3C2F21" strokeWidth={1.2} />
          <polygon points="350,150 374,326 350,350 326,326" fill="#3C2F21" />
          <polygon points="350,550 374,374 350,350 326,374" fill="none" stroke="#3C2F21" strokeWidth={2.5} />
          <polygon points="150,350 326,326 350,350 326,374" fill="none" stroke="#3C2F21" strokeWidth={2.5} />
          <polygon points="550,350 374,326 350,350 374,374" fill="#3C2F21" opacity={0.45} />
        </svg>
      )}

      {/* Soft warm vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          boxShadow: 'inset 0 0 150px rgba(84, 62, 34, 0.24)',
        }}
      />

      {/* Open Storybook Canvas (ZERO boxes, ZERO cards, ZERO ghost circles) */}
      <div
        style={{
          position: 'absolute',
          top: 84,
          bottom: 52,
          left: contentLeft,
          right: contentRight,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          zIndex: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            opacity: interpolate(frame, [0, 8], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <div
            style={{
              fontFamily: FONTS.display,
              fontWeight: 700,
              fontSize: 54,
              color: fg,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              lineHeight: 1.06,
              textShadow: '0 2px 0 rgba(255, 250, 240, 0.6)',
            }}
          >
            {config.title}
          </div>
          {config.subtitle && (
            <div
              style={{
                marginTop: 8,
                fontFamily: FONTS.mono,
                fontSize: 20,
                letterSpacing: '0.13em',
                color: subFg,
                textTransform: 'uppercase',
              }}
            >
              {config.subtitle}
            </div>
          )}
          <svg
            viewBox="0 0 450 20"
            style={{
              width: 390,
              height: 18,
              marginTop: 6,
              display: 'block',
              overflow: 'visible',
            }}
          >
            <path
              d={titleUnderlinePath}
              fill="none"
              stroke={accentDefault}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={titleUnderlineEvolved.strokeDasharray}
              strokeDashoffset={titleUnderlineEvolved.strokeDashoffset}
            />
          </svg>
        </div>

        <div
          style={{
            position: 'relative',
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 14,
          }}
        >
          {/* Animated Ink Connectors appear smoothly ONLY when target item arrives */}
          {connectorArcs.length > 0 && (
            <svg
              viewBox="0 0 1200 660"
              preserveAspectRatio="none"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            >
              {connectorArcs.map((arc, i) => {
                const startF = Math.max(0, itemTriggerFrames[arc.toIdx] - 10);
                const prog = interpolate(frame, [startF, startF + 16], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.out(Easing.cubic),
                });
                if (prog <= 0.01) return null;
                const ev = evolvePath(prog, arc.d);
                return (
                  <g key={`conn-${i}`} opacity={0.85}>
                    <path
                      d={arc.d}
                      fill="none"
                      stroke={inkLineColor}
                      strokeWidth={3.2}
                      strokeLinecap="round"
                      strokeDasharray={ev.strokeDasharray}
                      strokeDashoffset={ev.strokeDashoffset}
                    />
                    {prog > 0.78 && (
                      <polygon
                        points="-12,-7 6,0 -12,7"
                        fill={inkLineColor}
                        transform={`translate(${arc.tip[0]}, ${arc.tip[1]}) rotate(${arc.angle})`}
                        opacity={interpolate(prog, [0.78, 1], [0, 1])}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          )}

          {/* Open Floating Props Layout (STRICTLY ZERO ghost placeholder circles) */}
          <div
            style={{
              position: 'relative',
              zIndex: 2,
              width: '100%',
              height: isDynamicRow ? 540 : undefined,
              display: isDynamicRow ? 'block' : isFourGrid ? 'grid' : 'flex',
              gridTemplateColumns: isFourGrid ? '1fr 1fr' : undefined,
              columnGap: isFourGrid ? 58 : 48,
              rowGap: isFourGrid ? 28 : 24,
              justifyContent: isFourGrid ? 'center' : 'space-around',
              alignItems: isFourGrid ? 'start' : 'center',
              padding: isDynamicRow ? 0 : '0 10px',
            }}
          >
            {items.map((item, idx) => {
              const dFrame = itemTriggerFrames[idx];
              if (frame < dFrame) return null;
              const pop = spring({
                frame: Math.max(0, frame - dFrame),
                fps,
                config: SPRING_V31,
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const scale = interpolate(pop, [0, 1], [0.9, 1]);
              const ty = interpolate(pop, [0, 1], [12, 0]);
              const propSize = Math.max(
                190,
                Math.min(220, item.size ?? (isFourGrid ? 196 : 208))
              );
              const underlineProg = interpolate(
                frame,
                [dFrame + 8, dFrame + 22],
                [0, 1],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.out(Easing.cubic),
                }
              );
              const accent = item.accent_color ?? accentDefault;
              const isActive = idx === activeItemIdx && activeItemIdx >= 0;
              const focusLift = isActive ? 1.028 : 1.0;

              return (
                <div
                  key={idx}
                  style={{
                    ...(isDynamicRow
                      ? {
                          position: 'absolute' as const,
                          left: `${dynamicXPcts[idx].toFixed(2)}%`,
                          top: '50%',
                          width: items.length === 3 ? 372 : 420,
                          transform: `translate(-50%, calc(-50% + ${ty.toFixed(1)}px)) scale(${(scale * focusLift).toFixed(3)})`,
                        }
                      : {
                          transform: `translateY(${ty.toFixed(1)}px) scale(${(scale * focusLift).toFixed(3)})`,
                        }),
                    opacity: isActive ? op : op * 0.88,
                    transformOrigin: 'center center',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                    borderRadius: 10,
                    padding: '12px 14px',
                    border: isActive
                      ? '1.5px solid rgba(201, 154, 59, 0.55)'
                      : '1.5px solid transparent',
                    backgroundColor: isActive
                      ? 'rgba(255, 250, 238, 0.42)'
                      : 'transparent',
                    boxShadow: isActive
                      ? '0 10px 28px rgba(140, 102, 34, 0.16)'
                      : 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      height: propSize,
                      minWidth: propSize,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 14,
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        left: '50%',
                        width: propSize * 0.68,
                        height: 18,
                        transform: 'translateX(-50%)',
                        background:
                          'radial-gradient(ellipse, rgba(46,34,20,0.22) 0%, transparent 72%)',
                        pointerEvents: 'none',
                      }}
                    />

                    {item.prop && (
                      <Img
                        src={staticFile(item.prop)}
                        style={{
                          width: propSize,
                          height: propSize,
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 14px 20px rgba(34, 24, 14, 0.25))',
                        }}
                      />
                    )}

                    {item.flag && <FlagMini flag={item.flag} />}

                    {item.portrait && (
                      <div
                        style={{
                          backgroundColor: COLORS.museumMat,
                          padding: 8,
                          border: '1px solid rgba(110, 88, 57, 0.35)',
                          boxShadow: '0 14px 26px rgba(0,0,0,0.26)',
                          transform: `rotate(${idx % 2 === 0 ? -2 : 2}deg)`,
                        }}
                      >
                        <Img
                          src={staticFile(item.portrait)}
                          style={{
                            width: 118,
                            height: 118,
                            objectFit: 'cover',
                            display: 'block',
                          }}
                        />
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginTop: 4,
                      fontFamily: FONTS.display,
                      fontWeight: 700,
                      fontSize: isFourGrid ? 28 : items.length === 3 ? 27 : 30,
                      letterSpacing: items.length === 3 ? '0.055em' : '0.07em',
                      color: fg,
                      textTransform: 'uppercase',
                      lineHeight: 1.12,
                      whiteSpace: item.title.length <= 18 ? 'nowrap' : undefined,
                    }}
                  >
                    {item.title}
                  </div>

                  {item.flourish !== 'none' && (
                    <HandDrawnUnderline
                      width={isFourGrid ? 196 : 212}
                      progress={underlineProg}
                      color={accent}
                      variantIdx={idx}
                    />
                  )}

                  {item.subtitle && (
                    <div
                      style={{
                        maxWidth: isFourGrid ? 400 : 370,
                        fontFamily: FONTS.ui,
                        fontWeight: 600,
                        fontSize: isFourGrid ? 30 : 32,
                        color: subFg,
                        lineHeight: 1.24,
                      }}
                    >
                      {item.subtitle}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      </AbsoluteFill>

      {/* Planted Grounded RobRig — EXACT baseline, 0 px vertical drift */}
      {hasRob && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            ...(robSide === 'left' ? { left: 56 } : { right: 132 }),
            zIndex: 22,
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
            height={610}
            shadowTheme="light"
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
