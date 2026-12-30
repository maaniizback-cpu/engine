import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { evolvePath } from '@remotion/paths';
import { AnimatedMapScene } from './AnimatedMapScene';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { MapPinAnchorConfig } from '../types';

interface MapPinAnchorProps {
  id: string;
  config: MapPinAnchorConfig;
  durationInFrames: number;
}

/**
 * "Pin to the Map" — crimson wax-pinned archival memory anchor card.
 * Uses textured aged parchment (#F7F0E2 -> #E5D6B7) + animated SVG crimson wax seal & brass pin.
 * Zero white SaaS cards, zero tag pills, all text >= 18px, bottom-right 220x100px clear.
 */
export const MapPinAnchor: React.FC<MapPinAnchorProps> = ({
  id,
  config,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const accent = config.accent_color ?? COLORS.crimson;

  // Slip slides slightly upward and settles cleanly
  const cardSpring = spring({
    frame,
    fps,
    config: SPRING_V31,
  });
  const cardY = interpolate(cardSpring, [0, 1], [14, 0]);
  const cardScale = interpolate(cardSpring, [0, 1], [0.88, 1.0]);
  const cardOp = interpolate(frame, [0, 7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitOp = interpolate(
    frame,
    [Math.max(12, durationInFrames - 8), Math.max(14, durationInFrames - 1)],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  // Crimson wax seal + brass map pin slam (synced to pin_pop.wav near +160ms / frame 5)
  const pinSpring = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 11, stiffness: 260, mass: 0.6 },
  });
  const pinScale = interpolate(pinSpring, [0, 0.6, 1], [1.9, 0.94, 1.0]);
  const pinOp = interpolate(frame, [4, 7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Hand-drawn crimson brush underline under thesis takeaway
  const underlinePath = 'M 6 12 C 130 4, 290 15, 470 8 C 520 6, 560 9, 594 8';
  const underlineProg = interpolate(frame, [10, 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const evolved = evolvePath(underlineProg, underlinePath);

  const callbackOp = interpolate(frame, [16, 28], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.oceanBase,
        opacity: exitOp,
        overflow: 'hidden',
      }}
    >
      {/* Blurred active atlas map backdrop */}
      {config.backdrop_map ? (
        <AbsoluteFill
          style={{
            filter: 'blur(13px) brightness(0.54)',
            transform: 'scale(1.07)',
          }}
        >
          <AnimatedMapScene
            id={`pin-bg-${id}`}
            config={config.backdrop_map}
            durationInFrames={durationInFrames}
            freezeProgress={0.5}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            backgroundImage:
              'radial-gradient(ellipse at 50% 45%, rgba(28, 75, 143, 0.44) 0%, rgba(13, 25, 43, 0.98) 70%)',
          }}
        />
      )}

      {/* Atmospheric vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(13, 25, 43, 0.14) 28%, rgba(6, 11, 18, 0.78) 100%)',
        }}
      />

      {/* Centered Aged Parchment Memory Anchor Slip */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 24,
        }}
      >
        <div
          style={{
            position: 'relative',
            width: 1080,
            maxWidth: '84vw',
            backgroundColor: COLORS.parchment,
            backgroundImage:
              'radial-gradient(ellipse at 32% 28%, #FBF5E8 0%, #F3E8D1 56%, #E2D1B0 100%)',
            padding: '74px 72px 58px 72px',
            borderRadius: 2,
            border: '1.5px solid rgba(110, 88, 57, 0.42)',
            boxShadow:
              '0 32px 76px rgba(0, 0, 0, 0.68), 0 6px 18px rgba(0, 0, 0, 0.34)',
            opacity: cardOp,
            transform: `translateY(${cardY.toFixed(1)}px) scale(${cardScale.toFixed(3)}) rotate(-0.8deg)`,
            textAlign: 'center',
          }}
        >
          {/* Inner antique brass hairline frame */}
          <div
            style={{
              position: 'absolute',
              inset: 12,
              border: '1px solid rgba(201, 154, 59, 0.56)',
              pointerEvents: 'none',
            }}
          />

          {/* Subtle archival paper fibers */}
          <svg
            viewBox="0 0 600 320"
            preserveAspectRatio="none"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              opacity: 0.1,
              pointerEvents: 'none',
            }}
          >
            <line x1="0" y1="54" x2="600" y2="54" stroke="#6E5839" strokeWidth="0.9" strokeDasharray="34 24" />
            <line x1="0" y1="142" x2="600" y2="142" stroke="#5A462B" strokeWidth="0.8" strokeDasharray="48 26" />
            <line x1="0" y1="234" x2="600" y2="234" stroke="#6E5839" strokeWidth="0.9" strokeDasharray="28 32" />
            <circle cx="88" cy="96" r="1.4" fill="#5A462B" />
            <circle cx="482" cy="186" r="1.3" fill="#6E5839" />
            <circle cx="240" cy="274" r="1.1" fill="#5A462B" />
          </svg>

          {/* Animated SVG Crimson Wax Seal + Brass Map Pin at top-center */}
          <div
            style={{
              position: 'absolute',
              top: -46,
              left: '50%',
              marginLeft: -52,
              width: 104,
              height: 104,
              opacity: pinOp,
              transform: `scale(${pinScale.toFixed(3)})`,
              transformOrigin: 'center center',
              filter: 'drop-shadow(0 12px 18px rgba(34, 16, 12, 0.52))',
            }}
          >
            <svg viewBox="0 0 104 104" width="104" height="104">
              {/* Scalloped crimson wax seal */}
              <path
                d="M 52 8 C 60 6, 67 12, 74 14 C 81 17, 89 23, 91 31 C 94 38, 97 45, 95 53 C 94 61, 91 69, 86 76 C 81 82, 74 88, 66 91 C 59 94, 51 96, 43 93 C 35 91, 27 87, 21 81 C 15 75, 10 67, 9 59 C 7 50, 10 42, 13 34 C 16 26, 22 19, 30 15 C 37 12, 44 10, 52 8 Z"
                fill={accent}
                stroke="#7E1B16"
                strokeWidth={2.8}
              />
              {/* Embossed inner wax rim */}
              <circle
                cx={52}
                cy={52}
                r={30}
                fill="none"
                stroke="rgba(255, 222, 200, 0.45)"
                strokeWidth={2}
              />
              {/* Small brass map pin head centered in wax seal */}
              <circle
                cx={52}
                cy={49}
                r={12}
                fill={COLORS.brass}
                stroke="#5A4014"
                strokeWidth={2.2}
              />
              <circle cx={48.5} cy={45.5} r={3.5} fill="rgba(255, 245, 215, 0.8)" />
              <line
                x1={52}
                y1={61}
                x2={52}
                y2={72}
                stroke={COLORS.stampCharcoal}
                strokeWidth={3.2}
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* Eyebrow */}
          <div
            style={{
              position: 'relative',
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: accent,
              marginBottom: 18,
            }}
          >
            {config.eyebrow ?? 'PIN TO THE MAP'}
            {config.year ? ` · ${config.year}` : ''}
          </div>

          {/* Bold Thesis Takeaway */}
          <div
            style={{
              position: 'relative',
              fontFamily: FONTS.display,
              fontWeight: 700,
              fontSize: 44,
              lineHeight: 1.18,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              color: COLORS.inkSepia,
            }}
          >
            {config.takeaway}
          </div>

          {/* Hand-drawn crimson brush underline */}
          <svg
            viewBox="0 0 600 20"
            style={{
              position: 'relative',
              width: 440,
              height: 18,
              margin: '16px auto 20px auto',
              display: 'block',
              overflow: 'visible',
            }}
          >
            <path
              d={underlinePath}
              fill="none"
              stroke={accent}
              strokeWidth={4.8}
              strokeLinecap="round"
              strokeDasharray={evolved.strokeDasharray}
              strokeDashoffset={evolved.strokeDashoffset}
            />
          </svg>

          {/* Optional concise memory callback line */}
          {config.callback && (
            <div
              style={{
                position: 'relative',
                opacity: callbackOp,
                fontFamily: FONTS.serif,
                fontSize: 26,
                lineHeight: 1.38,
                color: '#3A2E22',
                maxWidth: 840,
                margin: '0 auto',
              }}
            >
              {config.callback}
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
