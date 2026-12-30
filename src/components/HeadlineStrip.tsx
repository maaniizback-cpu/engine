import React from 'react';
import { Easing, interpolate } from 'remotion';
import { COLORS, FONTS } from '../styles/theme';

interface HeadlineStripProps {
  headline?: string;
  /** Frames elapsed since this headline first appeared (horizontal clip-path unroll) */
  localFrame?: number;
  /** Compact chapter-context ribbon when ParchmentBoard renders its own large title */
  compact?: boolean;
}

export const HeadlineStrip: React.FC<HeadlineStripProps> = ({
  headline,
  localFrame = 15,
  compact = false,
}) => {
  if (!headline) return null;

  // Tactile horizontal ribbon unroll wipe (clip-path) over 11 frames (~0.37s @ 30fps)
  const unroll = interpolate(localFrame, [0, 11], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const unrollRightPct = (1 - unroll) * 100;
  const opacity = interpolate(localFrame, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      key={headline}
      style={{
        position: 'absolute',
        top: compact ? 28 : 26,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 55,
        opacity,
        clipPath: `inset(-12px ${unrollRightPct.toFixed(2)}% -18px -8px)`,
      }}
    >
      <div
        style={{
          position: 'relative',
          backgroundColor: COLORS.linenRibbon,
          backgroundImage:
            'linear-gradient(90deg, rgba(231, 217, 190, 0.96) 0%, rgba(244, 236, 218, 0.98) 18%, rgba(239, 230, 210, 0.97) 84%, rgba(224, 208, 178, 0.96) 100%)',
          borderRadius: 0,
          borderLeft: `4px solid ${COLORS.crimson}`,
          borderTop: '1px solid rgba(110, 88, 57, 0.28)',
          borderBottom: '1px solid rgba(110, 88, 57, 0.34)',
          borderRight: '1px solid rgba(110, 88, 57, 0.22)',
          padding: compact ? '8px 24px 7px 22px' : '11px 32px 10px 28px',
          boxShadow:
            '0 10px 26px rgba(8, 12, 18, 0.38), 0 2px 6px rgba(0, 0, 0, 0.2)',
          maxWidth: 1120,
          overflow: 'hidden',
        }}
      >
        {/* Subtle warm-linen paper fibers */}
        <svg
          viewBox="0 0 420 48"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0.14,
            pointerEvents: 'none',
          }}
        >
          <line x1="0" y1="11" x2="420" y2="11" stroke="#6E5839" strokeWidth="0.7" strokeDasharray="24 18" />
          <line x1="0" y1="27" x2="420" y2="27" stroke="#5A462B" strokeWidth="0.6" strokeDasharray="36 22" />
          <line x1="0" y1="39" x2="420" y2="39" stroke="#7A6241" strokeWidth="0.6" strokeDasharray="16 28" />
          <circle cx="62" cy="18" r="0.9" fill="#5A462B" />
          <circle cx="248" cy="32" r="0.9" fill="#6E5839" />
          <circle cx="372" cy="16" r="0.8" fill="#5A462B" />
        </svg>
        <div
          style={{
            position: 'relative',
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: compact ? 18 : 23,
            letterSpacing: '0.13em',
            textTransform: 'uppercase',
            color: COLORS.textNavy,
            lineHeight: 1.05,
            whiteSpace: 'nowrap',
          }}
        >
          {headline}
        </div>
      </div>
    </div>
  );
};
