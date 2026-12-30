import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { SplitContrastConfig, SplitContrastPanel } from '../types';

interface SplitContrastProps {
  config: SplitContrastConfig;
}

const PanelView: React.FC<{
  panel: SplitContrastPanel;
  side: 'left' | 'right';
  delayFrames: number;
}> = ({ panel, side, delayFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const resolvedDelay =
    typeof panel.panel_delay_ms === 'number'
      ? Math.round((panel.panel_delay_ms / 1000) * fps)
      : delayFrames;

  const enter = spring({
    frame: Math.max(0, frame - resolvedDelay),
    fps,
    config: SPRING_V31,
  });

  const accent =
    panel.accent ?? (side === 'left' ? COLORS.rivalB : COLORS.crimson);
  const ty = interpolate(enter, [0, 1], [14, 0]);
  const scale = interpolate(enter, [0, 1], [0.96, 1.0]);
  const op = interpolate(frame, [resolvedDelay, resolvedDelay + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        flex: 1,
        height: '100%',
        position: 'relative',
        backgroundColor: side === 'left' ? COLORS.darkSlate : '#1B161B',
        backgroundImage:
          side === 'left'
            ? 'radial-gradient(ellipse at 30% 45%, rgba(35,79,181,0.22) 0%, rgba(13,25,43,0.96) 75%)'
            : 'radial-gradient(ellipse at 70% 45%, rgba(200,50,43,0.22) 0%, rgba(18,27,40,0.96) 75%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '130px 76px 110px 76px',
        boxSizing: 'border-box',
        opacity: op,
        transform: `translateY(${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`,
      }}
    >
      <div
        style={{
          fontFamily: FONTS.mono,
          fontSize: 18,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: accent,
          marginBottom: 14,
        }}
      >
        {panel.subheader ?? (side === 'left' ? 'EXPECTED' : 'REALITY')}
      </div>
      <div
        style={{
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: 52,
          lineHeight: 1.08,
          color: COLORS.textLight,
          marginBottom: 24,
          textTransform: 'uppercase',
        }}
      >
        {panel.header}
      </div>
      <div
        style={{
          width: 96,
          height: 4,
          backgroundColor: accent,
          marginBottom: 26,
        }}
      />

      {panel.image && (
        <div
          style={{
            width: '100%',
            height: 300,
            borderRadius: 4,
            overflow: 'hidden',
            border: `2px solid ${COLORS.brass}`,
            marginBottom: 26,
            boxShadow: '0 16px 38px rgba(0,0,0,0.45)',
          }}
        >
          <Img
            src={staticFile(panel.image)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        </div>
      )}

      {panel.body && (
        <div
          style={{
            fontFamily: FONTS.serif,
            fontSize: 28,
            lineHeight: 1.45,
            color: '#E7DAC1',
          }}
        >
          {panel.body}
        </div>
      )}

      {panel.bullets && panel.bullets.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {panel.bullets.map((b, i) => {
            const customMs = panel.bullet_delays_ms?.[i];
            const bulletDelay =
              typeof customMs === 'number'
                ? Math.round((customMs / 1000) * fps)
                : resolvedDelay + 12 + i * 18;
            const bEnter = spring({
              frame: Math.max(0, frame - bulletDelay),
              fps,
              config: SPRING_V31,
            });
            const bOp = interpolate(frame, [bulletDelay, bulletDelay + 8], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const bTy = interpolate(bEnter, [0, 1], [14, 0]);
            const bScale = interpolate(bEnter, [0, 1], [0.88, 1.0]);
            return (
              <div
                key={i}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 14,
                  fontFamily: FONTS.ui,
                  fontSize: 24,
                  color: COLORS.white,
                  lineHeight: 1.35,
                  opacity: bOp,
                  transform: `translateY(${bTy.toFixed(1)}px) scale(${bScale.toFixed(3)})`,
                  transformOrigin: 'left center',
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 999,
                    backgroundColor: accent,
                    marginTop: 11,
                    flexShrink: 0,
                  }}
                />
                <span>{b}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const SplitContrast: React.FC<SplitContrastProps> = ({ config }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const divScale = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  return (
    <AbsoluteFill style={{ flexDirection: 'row', display: 'flex', overflow: 'hidden' }}>
      <PanelView panel={config.left} side="left" delayFrames={0} />
      <PanelView panel={config.right} side="right" delayFrames={8} />

      {/* Animated brass vertical divider */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 0,
          bottom: 0,
          width: 4,
          marginLeft: -2,
          backgroundColor: COLORS.brass,
          transform: `scaleY(${interpolate(divScale, [0, 1], [0, 1]).toFixed(3)})`,
          boxShadow: '0 0 18px rgba(201,154,59,0.55)',
          zIndex: 10,
        }}
      />

      {/* VS badge */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%, -50%) scale(${interpolate(divScale, [0, 1], [0.4, 1]).toFixed(3)})`,
          zIndex: 12,
          backgroundColor: COLORS.darkSlate,
          border: `2.5px solid ${COLORS.brass}`,
          color: COLORS.parchment,
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: 24,
          letterSpacing: '0.08em',
          width: 72,
          height: 72,
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 10px 30px rgba(0,0,0,0.55)',
        }}
      >
        {config.vs_label ?? 'VS'}
      </div>
    </AbsoluteFill>
  );
};
