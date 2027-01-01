import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { ArchivalInsetConfig } from '../types';

interface ArchivalInsetProps {
  config: ArchivalInsetConfig;
  durationInFrames?: number;
}

export const ArchivalInset: React.FC<ArchivalInsetProps> = ({
  config,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delayFrames = Math.round(((config.delay_ms ?? 250) / 1000) * fps);
  const localFrame = Math.max(0, frame - delayFrames);
  const enter = spring({
    frame: localFrame,
    fps,
    config: SPRING_V31,
  });

  const isLeft = config.side === 'left';
  const tilt = config.tilt_deg ?? (isLeft ? -1.4 : 1.4);
  const cardWidth = config.width ?? 460;
  const translateY = interpolate(enter, [0, 1], [14, 0]);
  const scale = interpolate(enter, [0, 1], [0.88, 1]);
  const opacity = interpolate(frame, [delayFrames, delayFrames + 6], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  if (frame < delayFrames) return null;

  const photoEnd = Math.max(delayFrames + 30, (durationInFrames ?? 300) - 1);
  const photoScale = interpolate(frame, [delayFrames, photoEnd], [1.0, 1.055], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        [isLeft ? 'left' : 'right']: 96,
        bottom: 124,
        width: cardWidth,
        opacity,
        transform: `translateY(${translateY.toFixed(1)}px) rotate(${tilt}deg) scale(${scale.toFixed(3)})`,
        transformOrigin: isLeft ? 'bottom left' : 'bottom right',
        zIndex: 24,
      }}
    >
      {/* Warm cream museum mat (#F6EFE0) with subtle archival bevel & drop shadow */}
      <div
        style={{
          position: 'relative',
          backgroundColor: COLORS.museumMat,
          backgroundImage:
            'radial-gradient(ellipse at 30% 25%, rgba(255,252,245,0.45) 0%, rgba(226,214,188,0.42) 100%)',
          padding: '16px 16px 20px 16px',
          borderRadius: 1,
          boxShadow:
            '0 24px 52px rgba(0, 0, 0, 0.62), 0 4px 12px rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(110, 88, 57, 0.32)',
          overflow: 'hidden',
        }}
      >
        {/* Subtle fine paper grain over museum mat */}
        <svg
          viewBox="0 0 240 180"
          preserveAspectRatio="none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: 0.09,
            pointerEvents: 'none',
          }}
        >
          <line x1="0" y1="30" x2="240" y2="30" stroke="#6E5839" strokeWidth="0.7" strokeDasharray="18 22" />
          <line x1="0" y1="95" x2="240" y2="95" stroke="#5A462B" strokeWidth="0.6" strokeDasharray="28 18" />
          <line x1="0" y1="150" x2="240" y2="150" stroke="#6E5839" strokeWidth="0.7" strokeDasharray="14 26" />
          <circle cx="44" cy="60" r="1" fill="#5A462B" />
          <circle cx="192" cy="126" r="1" fill="#6E5839" />
        </svg>

        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '4 / 3',
            overflow: 'hidden',
            backgroundColor: '#DED2B8',
            border: '1px solid rgba(110, 88, 57, 0.35)',
            boxShadow: 'inset 0 1px 4px rgba(42, 34, 27, 0.25)',
          }}
        >
          <Img
            src={staticFile(config.src)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: `50% ${config.focalY ?? 50}%`,
              display: 'block',
              transform: `scale(${photoScale.toFixed(4)})`,
              transformOrigin: 'center center',
              filter: 'sepia(0.12) contrast(1.04)',
            }}
          />
          {/* Subtle museum print inner vignette */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              boxShadow: 'inset 0 0 26px rgba(28, 22, 16, 0.26)',
              pointerEvents: 'none',
            }}
          />
        </div>
        <div
          style={{
            position: 'relative',
            marginTop: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div
            style={{
              width: 24,
              height: 2,
              backgroundColor: COLORS.crimson,
              flexShrink: 0,
            }}
          />
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              lineHeight: 1.25,
              color: COLORS.inkSepia,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              textAlign: 'right',
              flex: 1,
            }}
          >
            {config.source_caption}
          </div>
        </div>
      </div>
    </div>
  );
};
