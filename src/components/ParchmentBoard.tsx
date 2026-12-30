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
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import {
  BoardFlag,
  BoardPropItem,
  ParchmentBoardConfig,
  RobPoseCue,
  RobPoseName,
  VoRmsData,
} from '../types';
import {
  isDualMouthPose,
  isMouthOpenAtFrame,
  resolveRobPoseFile,
} from '../utils/robPose';

interface ParchmentBoardProps {
  config: ParchmentBoardConfig;
  sceneStartMs: number;
  sceneStartFrame: number;
  durationInFrames: number;
  /** Frames of incoming TransitionSeries overlap — Rob stays hidden until this finishes */
  robEnterFrame?: number;
  /** Frame when outgoing TransitionSeries overlap begins — Rob finishes 0.15s clean exit BEFORE this */
  robExitFrame?: number;
  rmsData?: VoRmsData | null;
  speechEndMs?: number;
}

const resolveActivePose = (
  basePose: RobPoseName,
  cues: RobPoseCue[] | undefined,
  sceneStartMs: number,
  localMs: number,
  fps: number,
  currentFrame: number
): { pose: RobPoseName; prevPose: RobPoseName | null; framesSinceChange: number } => {
  if (!cues || cues.length === 0) {
    return { pose: basePose, prevPose: null, framesSinceChange: 999 };
  }
  const normalized = cues
    .map((c) => {
      const triggerLocalMs =
        typeof c.at_ms === 'number'
          ? Math.max(0, c.at_ms - sceneStartMs)
          : Math.max(0, c.delay_ms ?? 0);
      return { pose: c.pose, triggerLocalMs };
    })
    .sort((a, b) => a.triggerLocalMs - b.triggerLocalMs);

  let activePose = basePose;
  let prevPose: RobPoseName | null = null;
  let changeLocalMs = 0;
  for (const cue of normalized) {
    if (localMs >= cue.triggerLocalMs) {
      if (cue.pose !== activePose) {
        prevPose = activePose;
        changeLocalMs = cue.triggerLocalMs;
      }
      activePose = cue.pose;
    }
  }
  const changeFrame = Math.round((changeLocalMs / 1000) * fps);
  return {
    pose: activePose,
    prevPose,
    framesSinceChange: prevPose ? Math.max(0, currentFrame - changeFrame) : 999,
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
        boxShadow: '0 8px 18px rgba(24, 18, 12, 0.25)',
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

// Organic hand-drawn brush underline SVG path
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

export const ParchmentBoard: React.FC<ParchmentBoardProps> = ({
  config,
  sceneStartMs,
  sceneStartFrame,
  durationInFrames,
  robEnterFrame,
  robExitFrame,
  rmsData,
  speechEndMs,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enterStart = Math.max(0, robEnterFrame ?? 0);

  const isDark = config.variant === 'slate' || config.variant === 'dark_slate';
  const fg = isDark ? COLORS.parchment : COLORS.inkSepia;
  const subFg = isDark ? '#F6EFE0' : '#241C14';
  const inkLineColor = isDark ? 'rgba(240, 192, 90, 0.58)' : 'rgba(66, 49, 32, 0.45)';
  const accentDefault = isDark ? COLORS.highlightGold : COLORS.crimson;

  const robSide = config.rob_side ?? 'none';
  const hasRob = robSide !== 'none';
  const globalFrame = sceneStartFrame + frame;
  const localMs = (frame / Math.max(1, fps)) * 1000;
  const mouthOpen = isMouthOpenAtFrame(rmsData, globalFrame, fps, speechEndMs);
  const basePose =
    config.rob_pose ?? (robSide === 'left' ? 'pointing_right' : 'pointing_left');
  const { pose: robPose, prevPose: prevRobPose, framesSinceChange } = resolveActivePose(
    basePose,
    config.rob_pose_cues,
    sceneStartMs,
    localMs,
    fps,
    frame
  );
  const poseFile = resolveRobPoseFile(robPose, mouthOpen);
  const prevPoseFile = prevRobPose ? resolveRobPoseFile(prevRobPose, mouthOpen) : null;
  const isCrossfading = Boolean(prevPoseFile && prevRobPose !== robPose && framesSinceChange < 6);
  const poseFadeT = isCrossfading
    ? interpolate(framesSinceChange, [0, 6], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      })
    : 1;
  const poseBounceY =
    prevRobPose && framesSinceChange < 6
      ? interpolate(framesSinceChange, [0, 6], [4, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 0;
  const breath = 1 + Math.sin((frame / fps) * Math.PI * 1.15) * 0.015;
  const speechBounce = !isDualMouthPose(robPose) && mouthOpen ? 1.008 : 1.0;

  // Standardized V3.1 slide-in spring for Rob
  const robSlide = spring({
    frame: Math.max(0, frame - enterStart),
    fps,
    config: SPRING_V31,
  });
  const robSlideX = interpolate(
    robSlide,
    [0, 1],
    [robSide === 'left' ? -220 : 220, 0]
  );

  // Convert legacy rows into open floating items if items[] not specified (strictly zero cards!)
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

  // Title crimson brush draw-in
  const titleUnderlinePath =
    'M 6 12 C 110 4, 240 16, 368 8 C 402 6, 424 10, 444 7';
  const titleUnderlineProg = interpolate(frame, [4, 24], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const titleUnderlineEvolved = evolvePath(titleUnderlineProg, titleUnderlinePath);

  const isFourGrid = items.length === 4;
  const contentLeft = hasRob && robSide === 'left' ? 610 : 72;
  const contentRight = hasRob && robSide === 'right' ? 660 : 72;
  const exitEnd = Math.min(durationInFrames, robExitFrame ?? durationInFrames);
  const enterOp = interpolate(frame, [enterStart, enterStart + 5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Synchronized 0.15s (5f) exit fade for both Rob and board content
  const exitOp = interpolate(
    frame,
    [Math.max(enterStart + 5, exitEnd - 5), Math.max(enterStart + 6, exitEnd)],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );
  const robOpacity = enterOp * exitOp;

  // Compute trigger frames per item for connector ink strokes & dynamic center-alignment
  const itemTriggerFrames = items.map((item, idx) => {
    const localDelayMs =
      typeof item.trigger_ms === 'number'
        ? Math.max(0, item.trigger_ms - sceneStartMs)
        : item.delay_ms ?? 260 + idx * 550;
    return Math.round((localDelayMs / 1000) * fps);
  });

  // Balanced fixed horizontal slot positions (%) for 2- and 3-item rows so upcoming slots
  // show subtle antique-brass placeholder medallions instead of an awkward empty void
  const isDynamicRow = !isFourGrid && (items.length === 2 || items.length === 3);
  const dynamicXPcts =
    items.length === 2
      ? [28, 72]
      : items.length === 3
        ? [17, 50, 83]
        : items.map((_, i) => ((i + 0.5) / Math.max(1, items.length)) * 100);

  // Hand-drawn connector arcs for 2x2 grid or balanced 2/3-item horizontal rows
  const connectorArcs = isFourGrid
    ? [
        { d: 'M 470 148 Q 600 96 715 148', tip: [715, 148], angle: 24, fromIdx: 0, toIdx: 1 },
        { d: 'M 735 280 Q 590 320 450 374', tip: [450, 374], angle: 160, fromIdx: 1, toIdx: 2 },
        { d: 'M 470 492 Q 600 540 715 492', tip: [715, 492], angle: -24, fromIdx: 2, toIdx: 3 },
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
            fromIdx: i,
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
                fromIdx: 0,
                toIdx: 1,
              },
            ];
          })()
        : [];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isDark ? COLORS.slateBg : COLORS.parchment,
        backgroundImage: isDark
          ? 'radial-gradient(ellipse at 44% 48%, rgba(226, 202, 160, 0.12) 0%, rgba(44, 39, 34, 0.42) 38%, rgba(20, 19, 17, 0.98) 78%)'
          : 'radial-gradient(ellipse at 46% 45%, #FBF5E8 0%, #F3E8D1 52%, #E1D1B0 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Tactile watercolor teal & amber edge washes (parchment variant only) */}
      {!isDark && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <div
            style={{
              position: 'absolute',
              left: -140,
              top: -120,
              width: 780,
              height: 580,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(44, 128, 132, 0.18) 0%, rgba(44, 128, 132, 0.06) 48%, transparent 74%)',
              filter: 'blur(34px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: -160,
              bottom: -140,
              width: 820,
              height: 520,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(58, 138, 126, 0.15) 0%, rgba(58, 138, 126, 0.04) 52%, transparent 76%)',
              filter: 'blur(38px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: -120,
              top: -100,
              width: 860,
              height: 620,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(214, 148, 52, 0.21) 0%, rgba(201, 134, 48, 0.07) 48%, transparent 76%)',
              filter: 'blur(36px)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: -140,
              bottom: -140,
              width: 760,
              height: 540,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse, rgba(196, 122, 46, 0.18) 0%, rgba(196, 122, 46, 0.05) 52%, transparent 76%)',
              filter: 'blur(34px)',
            }}
          />
        </AbsoluteFill>
      )}

      {/* Subtle paper-fiber / chalk grain */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: isDark ? 0.05 : 0.09,
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern
            id="v2-paper-grain"
            width="180"
            height="180"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="22" x2="180" y2="22" stroke={isDark ? '#E8DCC6' : '#6E5839'} strokeWidth="0.8" strokeDasharray="20 26" />
            <line x1="0" y1="68" x2="180" y2="68" stroke={isDark ? '#D6C4A2' : '#5E4A2F'} strokeWidth="0.7" strokeDasharray="36 20" />
            <line x1="0" y1="114" x2="180" y2="114" stroke={isDark ? '#E8DCC6' : '#7A6241'} strokeWidth="0.8" strokeDasharray="14 30" />
            <line x1="0" y1="158" x2="180" y2="158" stroke={isDark ? '#C9B590' : '#5A462B'} strokeWidth="0.6" strokeDasharray="28 22" />
            <circle cx="34" cy="44" r="1.3" fill={isDark ? '#E8DCC6' : '#6E5839'} />
            <circle cx="128" cy="86" r="1.0" fill={isDark ? '#D6C4A2' : '#5A462B'} />
            <circle cx="72" cy="140" r="1.2" fill={isDark ? '#E8DCC6' : '#7A6241'} />
            <circle cx="154" cy="30" r="0.9" fill={isDark ? '#C9B590' : '#5A462B'} />
          </pattern>
        </defs>
        <rect width="1920" height="1080" fill="url(#v2-paper-grain)" />
      </svg>

      {/* Faint antique compass rose & sweeping meridian arcs in the corner opposite Rob */}
      {(config.show_watermark ?? true) && (
        <svg
          viewBox="0 0 700 700"
          style={{
            position: 'absolute',
            [robSide === 'left' ? 'right' : 'left']: -120,
            bottom: -150,
            width: 680,
            height: 680,
            opacity: isDark ? 0.085 : 0.13,
            pointerEvents: 'none',
          }}
        >
          {/* Sweeping meridian & parallel arcs */}
          <circle cx={350} cy={350} r={320} fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.6} strokeDasharray="10 10" />
          <circle cx={350} cy={350} r={255} fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.2} />
          <ellipse cx={350} cy={350} rx={170} ry={320} fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.2} strokeDasharray="6 8" />
          <ellipse cx={350} cy={350} rx={320} ry={130} fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.1} strokeDasharray="6 8" />
          <line x1={30} y1={350} x2={670} y2={350} stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.2} />
          <line x1={350} y1={30} x2={350} y2={670} stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={1.2} />
          {/* 8-point antique compass rose */}
          <polygon points="350,150 374,326 350,350 326,326" fill={isDark ? COLORS.brass : '#3C2F21'} />
          <polygon points="350,550 374,374 350,350 326,374" fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={2.5} />
          <polygon points="150,350 326,326 350,350 326,374" fill="none" stroke={isDark ? COLORS.brass : '#3C2F21'} strokeWidth={2.5} />
          <polygon points="550,350 374,326 350,350 374,374" fill={isDark ? COLORS.brass : '#3C2F21'} opacity={0.45} />
          <polygon points="220,220 338,334 350,350 334,338" fill={isDark ? COLORS.brass : '#3C2F21'} opacity={0.5} />
          <polygon points="480,220 366,338 350,350 362,334" fill={isDark ? COLORS.brass : '#3C2F21'} opacity={0.5} />
          <text x={350} y={132} textAnchor="middle" fill={isDark ? COLORS.brass : '#3C2F21'} fontFamily={FONTS.display} fontSize={28} fontWeight={700}>
            N
          </text>
          <text x={350} y={588} textAnchor="middle" fill={isDark ? COLORS.brass : '#3C2F21'} fontFamily={FONTS.display} fontSize={24} fontWeight={700}>
            S
          </text>
          <text x={118} y={358} textAnchor="middle" fill={isDark ? COLORS.brass : '#3C2F21'} fontFamily={FONTS.display} fontSize={24} fontWeight={700}>
            W
          </text>
          <text x={582} y={358} textAnchor="middle" fill={isDark ? COLORS.brass : '#3C2F21'} fontFamily={FONTS.display} fontSize={24} fontWeight={700}>
            E
          </text>
        </svg>
      )}

      {/* Soft tactile vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          boxShadow: isDark
            ? 'inset 0 0 210px rgba(0, 0, 0, 0.72)'
            : 'inset 0 0 180px rgba(84, 62, 34, 0.30)',
        }}
      />

      {/* Open Storybook Canvas Area (ZERO boxes, ZERO cards, ZERO pills) */}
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
          opacity: exitOp,
          zIndex: 14,
        }}
      >
        {/* Editorial Title Header + Hand-Drawn Crimson Brush Stroke (centered inside open canvas) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            opacity: interpolate(frame, [0, 10], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
            transform: `translateY(${interpolate(frame, [0, 12], [-10, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }).toFixed(1)}px)`,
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
              textShadow: isDark
                ? '0 6px 24px rgba(0, 0, 0, 0.65)'
                : '0 2px 0 rgba(255, 250, 240, 0.6)',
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

        {/* Open Floating Props Grid / Row with Animated Hand-Drawn Ink Connectors */}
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
          {/* SVG Ink Connector Layer for 2x2 grids and 2/3-item rows */}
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
                const startF = Math.max(0, itemTriggerFrames[arc.toIdx] - 12);
                const prog = interpolate(frame, [startF, startF + 18], [0, 1], {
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

          {/* Open Items Layout */}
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
              const placeholderOp =
                isDynamicRow && frame < dFrame + 6
                  ? interpolate(frame, [dFrame - 2, dFrame + 6], [isDark ? 0.24 : 0.30, 0], {
                      extrapolateLeft: 'clamp',
                      extrapolateRight: 'clamp',
                    })
                  : 0;
              const pop = spring({
                frame: Math.max(0, frame - dFrame),
                fps,
                config: SPRING_V31,
              });
              const op = interpolate(frame, [dFrame, dFrame + 7], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              const scale = interpolate(pop, [0, 1], [0.88, 1]);
              const ty = interpolate(pop, [0, 1], [14, 0]);
              const propSize = Math.max(
                190,
                Math.min(220, item.size ?? (isFourGrid ? 196 : 208))
              );
              const idleBob =
                Math.sin((frame / fps) * Math.PI * 0.9 + idx * 1.4) * 3.5;
              const underlineProg = interpolate(
                frame,
                [dFrame + 8, dFrame + 24],
                [0, 1],
                {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.out(Easing.cubic),
                }
              );
              const accent = item.accent_color ?? accentDefault;

              return (
                <React.Fragment key={idx}>
                  {/* Subtle antique-brass dashed placeholder medallion until slot reveals (zero empty void) */}
                  {placeholderOp > 0.01 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: `${dynamicXPcts[idx].toFixed(2)}%`,
                        top: '50%',
                        width: 240,
                        transform: 'translate(-50%, -50%)',
                        opacity: placeholderOp,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        pointerEvents: 'none',
                      }}
                    >
                      <svg width={156} height={156} viewBox="0 0 156 156">
                        <circle
                          cx={78}
                          cy={78}
                          r={68}
                          fill="none"
                          stroke={isDark ? COLORS.brass : '#6E5839'}
                          strokeWidth={2}
                          strokeDasharray="8 10"
                        />
                        <circle
                          cx={78}
                          cy={78}
                          r={52}
                          fill="none"
                          stroke={isDark ? 'rgba(247,240,226,0.35)' : 'rgba(60,47,33,0.28)'}
                          strokeWidth={1.2}
                        />
                        <text
                          x={78}
                          y={87}
                          textAnchor="middle"
                          fill={isDark ? COLORS.parchment : COLORS.inkSepia}
                          fontFamily={FONTS.mono}
                          fontSize={28}
                          fontWeight={700}
                          letterSpacing="0.12em"
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </text>
                      </svg>
                      <div
                        style={{
                          marginTop: 28,
                          width: 140,
                          height: 2,
                          backgroundColor: isDark ? COLORS.brass : '#6E5839',
                          opacity: 0.7,
                        }}
                      />
                    </div>
                  )}

                  <div
                    style={{
                      ...(isDynamicRow
                        ? {
                            position: 'absolute' as const,
                            left: `${dynamicXPcts[idx].toFixed(2)}%`,
                            top: '50%',
                            width: items.length === 3 ? 372 : 420,
                            transform: `translate(-50%, calc(-50% + ${(ty + idleBob).toFixed(1)}px)) scale(${scale.toFixed(3)})`,
                          }
                        : {
                            transform: `translateY(${(ty + idleBob).toFixed(1)}px) scale(${scale.toFixed(3)})`,
                          }),
                      opacity: op,
                      transformOrigin: 'center center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                    }}
                  >
                  {/* Openly Floating Visual (Prop PNG / Country Flag / Framed Portrait) */}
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
                    {/* Soft grounded shadow directly below prop */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        left: '50%',
                        width: propSize * 0.68,
                        height: 18,
                        transform: 'translateX(-50%)',
                        background: isDark
                          ? 'radial-gradient(ellipse, rgba(0,0,0,0.45) 0%, transparent 72%)'
                          : 'radial-gradient(ellipse, rgba(46,34,20,0.24) 0%, transparent 72%)',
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
                          filter: isDark
                            ? 'drop-shadow(0 16px 26px rgba(0, 0, 0, 0.58))'
                            : 'drop-shadow(0 14px 20px rgba(34, 24, 14, 0.28))',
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
                          boxShadow: '0 14px 26px rgba(0,0,0,0.3)',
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

                  {/* Editorial Uppercase Title directly under prop */}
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
                      textShadow: isDark
                        ? '0 4px 14px rgba(0,0,0,0.65)'
                        : undefined,
                    }}
                  >
                    {item.title}
                  </div>

                  {/* Hand-drawn crimson/ink brush underline */}
                  {item.flourish !== 'none' && (
                    <HandDrawnUnderline
                      width={isFourGrid ? 196 : 212}
                      progress={underlineProg}
                      color={accent}
                      variantIdx={idx}
                    />
                  )}

                  {/* Concise 3-5 word subtitle (mobile-optimized +25% size, semi-bold, high contrast) */}
                  {item.subtitle && (
                    <div
                      style={{
                        maxWidth: isFourGrid ? 400 : 370,
                        fontFamily: FONTS.ui,
                        fontWeight: 600,
                        fontSize: isFourGrid ? 30 : 32,
                        color: subFg,
                        lineHeight: 1.24,
                        textShadow: isDark
                          ? '0 3px 12px rgba(0, 0, 0, 0.72)'
                          : undefined,
                      }}
                    >
                      {item.subtitle}
                    </div>
                  )}
                </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-body Rob (~56% visible frame height, clear of props & bottom-right 220x100px YT corner) */}
      {hasRob && (
        <div
          style={{
            position: 'absolute',
            bottom: 18,
            ...(robSide === 'left' ? { left: 16 } : { right: 110 }),
            width: 660,
            height: 660,
            opacity: robOpacity,
            transform: `translate(${robSlideX.toFixed(1)}px, ${poseBounceY.toFixed(1)}px) scale(${(
              breath * speechBounce
            ).toFixed(4)})`,
            transformOrigin: 'bottom center',
            zIndex: 22,
          }}
        >
          {/* Grounded elliptical floor shadow beneath Rob's feet */}
          <div
            style={{
              position: 'absolute',
              bottom: 34,
              left: '48%',
              width: 240,
              height: 28,
              transform: 'translateX(-50%)',
              background: isDark
                ? 'radial-gradient(ellipse, rgba(0, 0, 0, 0.55) 0%, transparent 72%)'
                : 'radial-gradient(ellipse, rgba(44, 32, 18, 0.28) 0%, transparent 72%)',
              pointerEvents: 'none',
            }}
          />
          {isCrossfading && prevPoseFile && (
            <Img
              src={staticFile(prevPoseFile)}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                display: 'block',
                opacity: 1 - poseFadeT,
                filter: isDark
                  ? 'drop-shadow(0 0 2px rgba(247, 240, 226, 0.45)) drop-shadow(0 18px 34px rgba(0, 0, 0, 0.62))'
                  : 'drop-shadow(0 14px 24px rgba(34, 24, 14, 0.26))',
              }}
            />
          )}
          <Img
            src={staticFile(poseFile)}
            style={{
              position: isCrossfading ? 'absolute' : 'relative',
              inset: isCrossfading ? 0 : undefined,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              display: 'block',
              opacity: isCrossfading ? poseFadeT : 1,
              filter: isDark
                ? 'drop-shadow(0 0 2px rgba(247, 240, 226, 0.45)) drop-shadow(0 18px 34px rgba(0, 0, 0, 0.62))'
                : 'drop-shadow(0 14px 24px rgba(34, 24, 14, 0.26))',
            }}
          />
        </div>
      )}
    </AbsoluteFill>
  );
};
