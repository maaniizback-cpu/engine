import React from 'react';
import { Easing, interpolate } from 'remotion';
import { RobArmPose } from '../types';

export interface RobRigProps {
  globalFrame: number;
  fps?: number;
  armPose: RobArmPose;
  prevArmPose?: RobArmPose | null;
  framesSincePoseChange?: number;
  mouthState: 0 | 1 | 2;
  /** Optional deterministic blink override for proof sheet */
  forceBlink?: boolean;
  /** Rendered height in px (keeps exact aspect ratio 340 x 470) */
  height?: number;
  /** Shadow color variant for light parchment vs dark blurred map */
  shadowTheme?: 'light' | 'dark';
}

interface Vec2 {
  x: number;
  y: number;
}

interface PoseGeometry {
  lElbow: Vec2;
  lHand: Vec2;
  rElbow: Vec2;
  rHand: Vec2;
  showPointer: 'none' | 'left' | 'right';
  pointerAngleDeg: number;
  showScroll: 'none' | 'left' | 'right';
  scrollAngleDeg: number;
  browLiftL: number;
  browLiftR: number;
  browTiltL: number;
  browTiltR: number;
}

// Coordinate system: viewBox="0 0 360 480"
// Head center: (184, 134), r=64
// Bandana knot STRICTLY on viewer's left: (~118, 128)
// Tunic shoulders: L(152, 208), R(216, 208)
// Feet planted EXACTLY at y=448 (0 px vertical drift!)
const L_SHOULDER: Vec2 = { x: 149, y: 214 };
const R_SHOULDER: Vec2 = { x: 219, y: 214 };

const ARM_POSES: Record<RobArmPose, PoseGeometry> = {
  rest: {
    lElbow: { x: 132, y: 266 },
    lHand: { x: 134, y: 318 },
    rElbow: { x: 236, y: 266 },
    rHand: { x: 234, y: 318 },
    showPointer: 'none',
    pointerAngleDeg: 0,
    showScroll: 'right',
    scrollAngleDeg: 20,
    browLiftL: 0,
    browLiftR: 0,
    browTiltL: -2,
    browTiltR: 2,
  },
  point_left: {
    lElbow: { x: 96, y: 232 },
    lHand: { x: 46, y: 218 },
    rElbow: { x: 236, y: 266 },
    rHand: { x: 230, y: 314 },
    showPointer: 'left',
    pointerAngleDeg: -162,
    showScroll: 'right',
    scrollAngleDeg: 22,
    browLiftL: -2,
    browLiftR: -1,
    browTiltL: -4,
    browTiltR: 2,
  },
  point_right: {
    lElbow: { x: 132, y: 266 },
    lHand: { x: 138, y: 314 },
    rElbow: { x: 272, y: 232 },
    rHand: { x: 322, y: 216 },
    showPointer: 'right',
    pointerAngleDeg: -18,
    showScroll: 'left',
    scrollAngleDeg: -22,
    browLiftL: -1,
    browLiftR: -2,
    browTiltL: -2,
    browTiltR: 4,
  },
  present: {
    lElbow: { x: 112, y: 254 },
    lHand: { x: 76, y: 228 },
    rElbow: { x: 256, y: 254 },
    rHand: { x: 292, y: 228 },
    showPointer: 'none',
    pointerAngleDeg: 0,
    showScroll: 'none',
    scrollAngleDeg: 0,
    browLiftL: -3,
    browLiftR: -3,
    browTiltL: -4,
    browTiltR: 4,
  },
  thinking: {
    lElbow: { x: 132, y: 266 },
    lHand: { x: 142, y: 308 },
    rElbow: { x: 232, y: 252 },
    rHand: { x: 196, y: 198 },
    showPointer: 'none',
    pointerAngleDeg: 0,
    showScroll: 'left',
    scrollAngleDeg: -28,
    browLiftL: -3,
    browLiftR: 2,
    browTiltL: -6,
    browTiltR: 9,
  },
  holding_scroll: {
    lElbow: { x: 122, y: 262 },
    lHand: { x: 144, y: 246 },
    rElbow: { x: 256, y: 258 },
    rHand: { x: 244, y: 238 },
    showPointer: 'none',
    pointerAngleDeg: 0,
    showScroll: 'right',
    scrollAngleDeg: -14,
    browLiftL: -1,
    browLiftR: -1,
    browTiltL: -3,
    browTiltR: 3,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/**
 * Deterministic natural eye blink matching HS/ZH 12fps audit (~130 ms = 4f @ 30fps every ~4.4s).
 */
function isBlinkingAtFrame(globalFrame: number, fps: number): boolean {
  const period = Math.round(fps * 4.4);
  const blinkLen = Math.max(3, Math.round(fps * 0.133)); // ~4f @ 30fps
  const offset = 38;
  const phase = ((globalFrame + offset) % period + period) % period;
  return phase >= 0 && phase < blinkLen;
}

export const ROB_BRAND = {
  skin: '#F5DCB8',
  skinShade: '#E6C496',
  bandana: '#C8322B',
  bandanaHighlight: '#DE4840',
  bandanaShade: '#99201B',
  tunic: '#D8BC92',
  tunicShade: '#C4A578',
  belt: '#4B3426',
  ink: '#14181F',
  pointerWood: '#7C5332',
  scrollCream: '#F7F0E2',
  tongue: '#9E3B36',
} as const;

/**
 * RobRig V4 — Grounded, calm, articulated 2D stick-figure documentary host.
 * - ZERO vertical float, breathing scale, or bounce loops (0 px foot drift).
 * - Bandana knot strictly on viewer's left matching assets/brand/rob_banner_ref.png.
 * - Smooth damped 0.25 s (8f @ 30fps) arm sweeps between calm analytical poses.
 * - 3-state audio-synced SVG mouth (0=closed, 1=half_open, 2=wide_open).
 * - Natural 130 ms eye blinks.
 */
export const RobRig: React.FC<RobRigProps> = ({
  globalFrame,
  fps = 30,
  armPose,
  prevArmPose = null,
  framesSincePoseChange = 999,
  mouthState,
  forceBlink = false,
  height = 610,
  shadowTheme = 'light',
}) => {
  const width = Math.round(height * (360 / 480));
  const target = ARM_POSES[armPose] ?? ARM_POSES.rest;
  const prev = prevArmPose ? (ARM_POSES[prevArmPose] ?? target) : target;

  // Smooth damped 0.25 s (8 frames @ 30fps) ease-out sweep matching HS 12fps audit
  const sweepFrames = Math.max(4, Math.round(fps * 0.26));
  const t =
    prevArmPose && prevArmPose !== armPose && framesSincePoseChange < sweepFrames
      ? interpolate(framesSincePoseChange, [0, sweepFrames], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 1;

  const lElbow = lerpVec(prev.lElbow, target.lElbow, t);
  const lHand = lerpVec(prev.lHand, target.lHand, t);
  const rElbow = lerpVec(prev.rElbow, target.rElbow, t);
  const rHand = lerpVec(prev.rHand, target.rHand, t);
  const browLiftL = lerp(prev.browLiftL, target.browLiftL, t);
  const browLiftR = lerp(prev.browLiftR, target.browLiftR, t);
  const browTiltL = lerp(prev.browTiltL, target.browTiltL, t);
  const browTiltR = lerp(prev.browTiltR, target.browTiltR, t);

  const blinking = forceBlink || isBlinkingAtFrame(globalFrame, fps);
  const shadowColor =
    shadowTheme === 'dark' ? 'rgba(0, 0, 0, 0.56)' : 'rgba(44, 32, 18, 0.30)';

  const renderPointer = (hand: Vec2, angleDeg: number) => (
    <g transform={`translate(${hand.x.toFixed(1)}, ${hand.y.toFixed(1)}) rotate(${angleDeg})`}>
      <line
        x1={-4}
        y1={0}
        x2={72}
        y2={0}
        stroke={ROB_BRAND.ink}
        strokeWidth={9}
        strokeLinecap="round"
      />
      <line
        x1={-4}
        y1={0}
        x2={72}
        y2={0}
        stroke={ROB_BRAND.pointerWood}
        strokeWidth={4.5}
        strokeLinecap="round"
      />
      <circle cx={72} cy={0} r={3} fill={ROB_BRAND.skin} stroke={ROB_BRAND.ink} strokeWidth={1.6} />
    </g>
  );

  const renderScroll = (hand: Vec2, angleDeg: number) => (
    <g transform={`translate(${hand.x.toFixed(1)}, ${hand.y.toFixed(1)}) rotate(${angleDeg})`}>
      <rect
        x={-11}
        y={-28}
        width={22}
        height={56}
        rx={9}
        fill={ROB_BRAND.scrollCream}
        stroke={ROB_BRAND.ink}
        strokeWidth={3.8}
      />
      <ellipse
        cx={0}
        cy={-24}
        rx={10.5}
        ry={4.5}
        fill="#E5D8BC"
        stroke={ROB_BRAND.ink}
        strokeWidth={2.8}
      />
      <path
        d="M -4 -24 C -2 -26, 4 -26, 4 -23 C 4 -22, 0 -21, -2 -22"
        fill="none"
        stroke={ROB_BRAND.ink}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      {/* Crimson ribbon tie */}
      <rect
        x={-11.5}
        y={-2}
        width={23}
        height={5.5}
        fill={ROB_BRAND.bandana}
        stroke={ROB_BRAND.ink}
        strokeWidth={2.0}
      />
    </g>
  );

  // Subtle rim halo keeps dark outlines crisp over blurred maps without affecting geometry
  const rimFilter =
    shadowTheme === 'dark'
      ? 'drop-shadow(0 0 2px rgba(247, 240, 226, 0.42)) drop-shadow(0 16px 28px rgba(0, 0, 0, 0.52))'
      : 'drop-shadow(0 10px 18px rgba(38, 28, 16, 0.22))';

  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 360 480"
      style={{
        display: 'block',
        overflow: 'visible',
        filter: rimFilter,
      }}
    >
      <defs>
        <clipPath id="rob-wide-mouth-clip">
          <ellipse cx={184} cy={160} rx={11.5} ry={13} />
        </clipPath>
        <clipPath id="rob-head-clip">
          <circle cx={184} cy={134} r={63} />
        </clipPath>
      </defs>

      {/* Static Grounded Contact Shadow directly under planted feet (0 px drift!) */}
      <ellipse cx={184} cy={450} rx={76} ry={11} fill={shadowColor} />

      {/* Grounded Stick Legs & Planted Feet (EXACT baseline y = 448) */}
      <g stroke={ROB_BRAND.ink} strokeWidth={10.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M 164 344 L 158 444 L 136 447" />
        <path d="M 204 344 L 210 444 L 232 447" />
      </g>

      {/* Back-layer Left Arm (when resting or holding behind) */}
      <g stroke={ROB_BRAND.ink} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M ${L_SHOULDER.x} ${L_SHOULDER.y} L ${lElbow.x.toFixed(1)} ${lElbow.y.toFixed(1)} L ${lHand.x.toFixed(1)} ${lHand.y.toFixed(1)}`} />
      </g>
      {target.showScroll === 'left' && renderScroll(lHand, target.scrollAngleDeg)}
      {target.showPointer === 'left' && renderPointer(lHand, target.pointerAngleDeg)}
      <circle cx={lHand.x} cy={lHand.y} r={7.5} fill={ROB_BRAND.ink} />

      {/* Sand-Tan Sleeveless Tunic (#D8BC92) + Espresso Belt (#4B3426) */}
      <g>
        <path
          d="M 150 202 L 218 202 L 230 348 L 138 348 Z"
          fill={ROB_BRAND.tunic}
          stroke={ROB_BRAND.ink}
          strokeWidth={5.5}
          strokeLinejoin="round"
        />
        {/* Subtle fold shadow on right edge of tunic */}
        <path
          d="M 202 204 L 215 204 L 226 345 L 208 345 Z"
          fill={ROB_BRAND.tunicShade}
          opacity={0.72}
        />
        {/* Clean vertical fabric fold crease */}
        <path
          d="M 168 302 L 166 342"
          stroke={ROB_BRAND.ink}
          strokeWidth={2.8}
          strokeLinecap="round"
          opacity={0.35}
        />
        {/* V-Neck Collar showing cream-peach neck */}
        <polygon
          points="166,202 202,202 184,235"
          fill={ROB_BRAND.skin}
          stroke={ROB_BRAND.ink}
          strokeWidth={4.5}
          strokeLinejoin="round"
        />
        {/* Dark Espresso Belt */}
        <rect
          x={142}
          y={284}
          width={84}
          height={18}
          rx={2}
          fill={ROB_BRAND.belt}
          stroke={ROB_BRAND.ink}
          strokeWidth={4.5}
        />
        <rect
          x={175}
          y={283}
          width={18}
          height={20}
          rx={2}
          fill="#6E4E39"
          stroke={ROB_BRAND.ink}
          strokeWidth={3.2}
        />
      </g>

      {/* Neck stub */}
      <rect x={176} y={191} width={16} height={15} fill={ROB_BRAND.skin} stroke={ROB_BRAND.ink} strokeWidth={4} />

      {/* Head (#F5DCB8, NO glasses, thick #14181F outline) */}
      <g>
        {/* Bandana Knot & Tails STRICTLY ON VIEWER'S LEFT (behind/beside left crown edge) */}
        <g>
          {/* Upper flowing tail */}
          <path
            d="M 122 126 C 102 114, 86 118, 78 128 C 90 130, 106 132, 120 132 Z"
            fill={ROB_BRAND.bandana}
            stroke={ROB_BRAND.ink}
            strokeWidth={4.6}
            strokeLinejoin="round"
          />
          {/* Lower flowing tail */}
          <path
            d="M 121 131 C 102 135, 92 146, 86 158 C 98 153, 110 144, 122 136 Z"
            fill={ROB_BRAND.bandanaShade}
            stroke={ROB_BRAND.ink}
            strokeWidth={4.6}
            strokeLinejoin="round"
          />
          {/* Knot bulb */}
          <ellipse
            cx={120}
            cy={129}
            rx={9}
            ry={8}
            fill={ROB_BRAND.bandana}
            stroke={ROB_BRAND.ink}
            strokeWidth={4.4}
          />
        </g>

        {/* Cream-peach round face */}
        <circle
          cx={184}
          cy={134}
          r={64}
          fill={ROB_BRAND.skin}
          stroke={ROB_BRAND.ink}
          strokeWidth={5.8}
        />

        {/* Subtle warm lower-right shading inside head */}
        <g clipPath="url(#rob-head-clip)">
          <circle cx={198} cy={146} r={62} fill="none" stroke={ROB_BRAND.skinShade} strokeWidth={18} opacity={0.52} />

          {/* Solid Crimson Full-Crown Bandana (#C8322B) */}
          <path
            d="M 114 119 C 142 98, 224 98, 254 119 L 254 62 L 114 62 Z"
            fill={ROB_BRAND.bandana}
            stroke={ROB_BRAND.ink}
            strokeWidth={5.2}
            strokeLinejoin="round"
          />
          {/* Subtle upper highlight arc */}
          <path
            d="M 142 96 C 166 78, 204 78, 226 93"
            fill="none"
            stroke={ROB_BRAND.bandanaHighlight}
            strokeWidth={7}
            strokeLinecap="round"
            opacity={0.7}
          />
          {/* Subtle rim shade along forehead edge */}
          <path
            d="M 122 114 C 150 96, 218 96, 246 114"
            fill="none"
            stroke={ROB_BRAND.bandanaShade}
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.65}
          />
        </g>

        {/* Outer head stroke re-pass so bandana never overlaps crisp border */}
        <circle
          cx={184}
          cy={134}
          r={64}
          fill="none"
          stroke={ROB_BRAND.ink}
          strokeWidth={5.8}
        />

        {/* Calm Analytical Eyebrows */}
        <g
          stroke={ROB_BRAND.ink}
          strokeWidth={4.2}
          strokeLinecap="round"
          fill="none"
        >
          <path
            transform={`translate(162, ${(118 + browLiftL).toFixed(1)}) rotate(${browTiltL.toFixed(1)})`}
            d="M -11 0 Q 0 -3 11 0"
          />
          <path
            transform={`translate(206, ${(118 + browLiftR).toFixed(1)}) rotate(${browTiltR.toFixed(1)})`}
            d="M -11 0 Q 0 -3 11 0"
          />
        </g>

        {/* Eyes (Normal crisp ovals vs natural 130 ms blink) */}
        {blinking ? (
          <g stroke={ROB_BRAND.ink} strokeWidth={4.4} strokeLinecap="round" fill="none">
            <path d="M 154 136 Q 162 140 170 136" />
            <path d="M 198 136 Q 206 140 214 136" />
          </g>
        ) : (
          <g>
            <ellipse cx={162} cy={135} rx={6.4} ry={8.2} fill={ROB_BRAND.ink} />
            <ellipse cx={206} cy={135} rx={6.4} ry={8.2} fill={ROB_BRAND.ink} />
            {/* Tiny calm catchlights */}
            <circle cx={160} cy={132} r={1.8} fill="#FFFFFF" opacity={0.85} />
            <circle cx={204} cy={132} r={1.8} fill="#FFFFFF" opacity={0.85} />
          </g>
        )}

        {/* 3-State Audio-Synced Mouth (0=closed, 1=half_open, 2=wide_open) */}
        {mouthState === 0 && (
          <path
            d="M 173 161 Q 184 165 195 161"
            fill="none"
            stroke={ROB_BRAND.ink}
            strokeWidth={4.2}
            strokeLinecap="round"
          />
        )}
        {mouthState === 1 && (
          <ellipse
            cx={184}
            cy={161}
            rx={8.2}
            ry={6.4}
            fill={ROB_BRAND.ink}
          />
        )}
        {mouthState === 2 && (
          <g>
            <ellipse
              cx={184}
              cy={161}
              rx={11.5}
              ry={13}
              fill={ROB_BRAND.ink}
            />
            <ellipse
              cx={184}
              cy={171}
              rx={8.5}
              ry={5.8}
              fill={ROB_BRAND.tongue}
              clipPath="url(#rob-wide-mouth-clip)"
            />
          </g>
        )}
      </g>

      {/* Foreground Right Arm (drawn over head/chin nicely for 'thinking' & crisp gestures) */}
      <g stroke={ROB_BRAND.ink} strokeWidth={9.5} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M ${R_SHOULDER.x} ${R_SHOULDER.y} L ${rElbow.x.toFixed(1)} ${rElbow.y.toFixed(1)} L ${rHand.x.toFixed(1)} ${rHand.y.toFixed(1)}`} />
      </g>
      {target.showScroll === 'right' && renderScroll(rHand, target.scrollAngleDeg)}
      {target.showPointer === 'right' && renderPointer(rHand, target.pointerAngleDeg)}
      <circle cx={rHand.x} cy={rHand.y} r={7.5} fill={ROB_BRAND.ink} />
    </svg>
  );
};
