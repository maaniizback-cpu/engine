import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { RuleStampConfig } from '../types';

interface RuleStampBadgeProps {
  config: RuleStampConfig;
}

export const RuleStampBadge: React.FC<RuleStampBadgeProps> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delayFrames = Math.round(((config.delay_ms ?? 300) / 1000) * fps);
  if (frame < delayFrames) return null;

  const localFrame = frame - delayFrames;
  const slam = spring({
    frame: localFrame,
    fps,
    config: SPRING_V31,
  });

  const scale = interpolate(slam, [0, 1], [0.88, 1.0]);
  const ty = interpolate(slam, [0, 1], [14, 0]);
  const opacity = interpolate(localFrame, [0, 5], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const pos = config.position ?? 'top_right';
  const posStyle: React.CSSProperties =
    pos === 'center'
      ? {
          left: '50%',
          top: '48%',
          transform: `translate(-50%, calc(-50% + ${ty.toFixed(1)}px)) rotate(-5deg) scale(${scale.toFixed(3)})`,
        }
      : pos === 'bottom_left'
        ? {
            left: 68,
            bottom: 130,
            transform: `translateY(${ty.toFixed(1)}px) rotate(-4deg) scale(${scale.toFixed(3)})`,
          }
        : {
            right: 68,
            top: 124,
            transform: `translateY(${ty.toFixed(1)}px) rotate(4deg) scale(${scale.toFixed(3)})`,
          };

  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 32,
        opacity,
        ...posStyle,
      }}
    >
      <div
        style={{
          backgroundColor: 'rgba(200, 50, 43, 0.93)',
          color: COLORS.parchment,
          padding: '14px 28px',
          borderRadius: 6,
          border: `4px solid ${COLORS.parchment}`,
          outline: `3px solid ${COLORS.crimson}`,
          boxShadow:
            '0 14px 36px rgba(0,0,0,0.52), inset 0 0 0 2px rgba(20,24,31,0.22)',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: 38,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            lineHeight: 1,
            textShadow: '0 2px 4px rgba(0,0,0,0.35)',
          }}
        >
          {config.text}
        </div>
        {config.subtext && (
          <div
            style={{
              marginTop: 6,
              fontFamily: FONTS.mono,
              fontSize: 16,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: '#FFEFE8',
              opacity: 0.92,
            }}
          >
            {config.subtext}
          </div>
        )}
      </div>
    </div>
  );
};
