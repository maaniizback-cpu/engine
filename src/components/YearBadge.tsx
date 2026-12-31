import React from 'react';
import { Easing, interpolate } from 'remotion';
import { COLORS, FONTS } from '../styles/theme';

interface YearBadgeProps {
  year?: string;
  prevYear?: string;
  /** 'dark' for maps/cutaways/slate (bare floating numerals); 'light' for parchment boards (charcoal stamp tab) */
  theme?: 'dark' | 'light';
  /** Frames elapsed since this year value appeared (0.4s / 12f crossfade matching HS 07:48) */
  localFrame?: number;
}

export const YearBadge: React.FC<YearBadgeProps> = ({
  year,
  prevYear,
  theme = 'dark',
  localFrame = 15,
}) => {
  if (!year) return null;

  // Smooth 12-frame (0.4s @ 30fps) crossfade matching HS reference audit — zero scale bounce
  const fadeT = interpolate(localFrame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const showPrev = Boolean(prevYear && prevYear !== year && localFrame < 12);

  if (theme === 'light') {
    return (
      <div
        style={{
          position: 'absolute',
          left: 44,
          top: 28,
          zIndex: 55,
          pointerEvents: 'none',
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
          <div
            style={{
              position: 'absolute',
              inset: 4,
              border: '1px solid rgba(247, 240, 226, 0.22)',
              pointerEvents: 'none',
            }}
          />
          <div style={{ position: 'relative', display: 'grid' }}>
            {showPrev && (
              <div
                style={{
                  gridArea: '1 / 1',
                  fontFamily: FONTS.display,
                  fontSize: 30,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  color: COLORS.parchment,
                  lineHeight: 1,
                  opacity: 1 - fadeT,
                }}
              >
                {prevYear}
              </div>
            )}
            <div
              style={{
                gridArea: '1 / 1',
                fontFamily: FONTS.display,
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: COLORS.parchment,
                lineHeight: 1,
                opacity: fadeT,
              }}
            >
              {year}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Dark maps/scenes: bare floating display numerals with soft drop shadow (NO pill box)
  return (
    <div
      style={{
        position: 'absolute',
        left: 46,
        top: 26,
        zIndex: 55,
        pointerEvents: 'none',
      }}
    >
      <div style={{ position: 'relative', display: 'grid' }}>
        {showPrev && (
          <div
            style={{
              gridArea: '1 / 1',
              fontFamily: FONTS.display,
              fontSize: 46,
              fontWeight: 700,
              letterSpacing: '0.09em',
              color: COLORS.parchment,
              lineHeight: 1,
              opacity: 1 - fadeT,
              textShadow:
                '0 4px 18px rgba(0, 0, 0, 0.85), 0 1px 3px rgba(0, 0, 0, 0.95)',
            }}
          >
            {prevYear}
          </div>
        )}
        <div
          style={{
            gridArea: '1 / 1',
            fontFamily: FONTS.display,
            fontSize: 46,
            fontWeight: 700,
            letterSpacing: '0.09em',
            color: COLORS.parchment,
            lineHeight: 1,
            opacity: fadeT,
            textShadow:
              '0 4px 18px rgba(0, 0, 0, 0.85), 0 1px 3px rgba(0, 0, 0, 0.95)',
          }}
        >
          {year}
        </div>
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
