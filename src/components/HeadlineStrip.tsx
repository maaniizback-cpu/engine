import React from 'react';
import { Easing, interpolate } from 'remotion';
import { COLORS, FONTS } from '../styles/theme';

interface HeadlineStripProps {
  headline?: string;
  /** Frames elapsed since this headline first appeared (0.4s center-out horizontal unroll) */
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

  // V4 center-out horizontal ribbon unroll over 12 frames (0.40s @ 30fps) matching HS 00:01.6-00:02.0
  const unroll = interpolate(localFrame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const halfPct = ((1 - unroll) * 50).toFixed(2);
  const opacity = interpolate(localFrame, [0, 3], [0, 1], {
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
        clipPath: `inset(-12px ${halfPct}% -18px ${halfPct}%)`,
        pointerEvents: 'none',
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
          borderRight: `4px solid ${COLORS.crimson}`,
          borderTop: '1px solid rgba(110, 88, 57, 0.28)',
          borderBottom: '1px solid rgba(110, 88, 57, 0.34)',
          padding: compact ? '8px 24px 7px 24px' : '11px 32px 10px 32px',
          boxShadow:
            '0 10px 26px rgba(8, 12, 18, 0.38), 0 2px 6px rgba(0, 0, 0, 0.2)',
          maxWidth: 1120,
          overflow: 'hidden',
        }}
      >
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
