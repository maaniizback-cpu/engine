import React from 'react';
import {
  Easing,
  interpolate,
  spring,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONTS } from '../styles/theme';

interface YearBadgeProps {
  year?: string;
  /** 'dark' for maps/cutaways/slate (bare floating numerals); 'light' for parchment boards (charcoal stamp tab) */
  theme?: 'dark' | 'light';
  /** Frames elapsed since this year value appeared */
  localFrame?: number;
}

export const YearBadge: React.FC<YearBadgeProps> = ({
  year,
  theme = 'dark',
  localFrame = 15,
}) => {
  const { fps } = useVideoConfig();

  if (!year) return null;

  const pop = spring({
    frame: Math.max(0, localFrame),
    fps,
    config: { damping: 16, stiffness: 190, mass: 0.65 },
  });
  const opacity = interpolate(localFrame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const scale = interpolate(pop, [0, 1], [0.9, 1]);

  if (theme === 'light') {
    // Sharp small weathered charcoal stamp tab (#2B2621) with cream numerals
    return (
      <div
        key={`${year}-light`}
        style={{
          position: 'absolute',
          left: 44,
          top: 28,
          zIndex: 55,
          opacity,
          transform: `scale(${scale.toFixed(3)})`,
          transformOrigin: 'left top',
        }}
      >
        <div
          style={{
            position: 'relative',
            backgroundColor: COLORS.stampCharcoal,
            padding: '10px 24px 9px 24px',
            borderRadius: 0,
            boxShadow:
              '0 8px 20px rgba(43, 38, 33, 0.28), 0 2px 4px rgba(0, 0, 0, 0.22)',
            borderBottom: `3px solid ${COLORS.crimson}`,
            overflow: 'hidden',
          }}
        >
          {/* Inner archival stamp hairline */}
          <div
            style={{
              position: 'absolute',
              inset: 4,
              border: '1px solid rgba(247, 240, 226, 0.22)',
              pointerEvents: 'none',
            }}
          />
          {/* Subtle horizontal weathered paper texture */}
          <svg
            viewBox="0 0 160 60"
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
            <line x1="0" y1="14" x2="160" y2="14" stroke="#F7F0E2" strokeWidth="0.8" strokeDasharray="16 12" />
            <line x1="0" y1="36" x2="160" y2="36" stroke="#F7F0E2" strokeWidth="0.7" strokeDasharray="28 18" />
            <circle cx="24" cy="22" r="1.2" fill="#F7F0E2" />
            <circle cx="132" cy="46" r="1.1" fill="#F7F0E2" />
          </svg>
          <div
            style={{
              position: 'relative',
              fontFamily: FONTS.display,
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: '0.14em',
              color: COLORS.parchment,
              lineHeight: 1,
            }}
          >
            {year}
          </div>
        </div>
      </div>
    );
  }

  // Dark maps/scenes: bare floating condensed display numerals with soft dark drop shadow (NO pill box)
  return (
    <div
      key={`${year}-dark`}
      style={{
        position: 'absolute',
        left: 46,
        top: 26,
        zIndex: 55,
        opacity,
        transform: `scale(${scale.toFixed(3)})`,
        transformOrigin: 'left top',
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          fontFamily: FONTS.display,
          fontSize: 46,
          fontWeight: 700,
          letterSpacing: '0.09em',
          color: COLORS.parchment,
          lineHeight: 1,
          textShadow:
            '0 4px 18px rgba(0, 0, 0, 0.85), 0 1px 3px rgba(0, 0, 0, 0.95)',
        }}
      >
        {year}
      </div>
      <div
        style={{
          marginTop: 5,
          width: 44,
          height: 3,
          backgroundColor: COLORS.crimson,
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.7)',
        }}
      />
    </div>
  );
};
