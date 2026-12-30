import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { DossierCardConfig } from '../types';

interface DossierCardProps {
  config: DossierCardConfig;
  standalone?: boolean;
}

export const DossierCard: React.FC<DossierCardProps> = ({
  config,
  standalone = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const delayFrames = Math.round(((config.delay_ms ?? 150) / 1000) * fps);
  if (frame < delayFrames) return null;

  const enter = spring({
    frame: Math.max(0, frame - delayFrames),
    fps,
    config: SPRING_V31,
  });

  const translateY = interpolate(enter, [0, 1], [14, 0]);
  const scale = interpolate(enter, [0, 1], [0.88, 1.0]);
  const opacity = interpolate(frame, [delayFrames, delayFrames + 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const side = config.side ?? 'center';
  const positionStyle: React.CSSProperties =
    side === 'left'
      ? { left: 72, top: '52%', transform: `translateY(calc(-50% + ${translateY.toFixed(1)}px)) scale(${scale.toFixed(3)})` }
      : side === 'right'
        ? { right: 72, top: '52%', transform: `translateY(calc(-50% + ${translateY.toFixed(1)}px)) scale(${scale.toFixed(3)})` }
        : {
            left: '50%',
            top: '52%',
            transform: `translate(-50%, calc(-50% + ${translateY.toFixed(1)}px)) scale(${scale.toFixed(3)})`,
          };

  const cardWidth = config.columns ? 1080 : standalone ? 920 : 620;

  return (
    <div
      style={{
        position: 'absolute',
        zIndex: 26,
        width: cardWidth,
        maxWidth: '88vw',
        opacity,
        ...positionStyle,
      }}
    >
      <div
        style={{
          backgroundColor: COLORS.parchment,
          backgroundImage:
            'radial-gradient(ellipse at center, rgba(255,255,255,0.28) 0%, rgba(198,179,144,0.34) 100%)',
          border: `2px solid ${COLORS.brass}`,
          borderRadius: 4,
          boxShadow: '0 26px 64px rgba(0,0,0,0.62)',
          padding: '32px 38px 34px 38px',
          position: 'relative',
        }}
      >
        {/* Inner archival double frame */}
        <div
          style={{
            position: 'absolute',
            inset: 8,
            border: '1px solid rgba(201,154,59,0.45)',
            pointerEvents: 'none',
          }}
        />

        {/* Header */}
        <div
          style={{
            borderBottom: `2px solid ${COLORS.brass}`,
            paddingBottom: 14,
            marginBottom: 20,
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontWeight: 700,
                fontSize: 30,
                letterSpacing: '0.07em',
                color: COLORS.textNavy,
                textTransform: 'uppercase',
              }}
            >
              {config.title}
            </div>
            {config.subtitle && (
              <div
                style={{
                  marginTop: 6,
                  fontFamily: FONTS.mono,
                  fontSize: 16,
                  color: '#4E5D70',
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                {config.subtitle}
              </div>
            )}
          </div>
          {config.stamp && (
            <div
              style={{
                border: `2px solid ${COLORS.crimson}`,
                color: COLORS.crimson,
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 700,
                padding: '4px 12px',
                transform: 'rotate(-4deg)',
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                flexShrink: 0,
              }}
            >
              {config.stamp}
            </div>
          )}
        </div>

        {/* Optional single body paragraph */}
        {config.body && (
          <p
            style={{
              margin: '0 0 18px 0',
              fontFamily: FONTS.serif,
              fontSize: 25,
              lineHeight: 1.45,
              color: COLORS.textNavy,
            }}
          >
            {config.body}
          </p>
        )}

        {/* Optional bullets */}
        {config.bullets && config.bullets.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {config.bullets.map((b, i) => {
              const rowFrame = Math.max(0, frame - delayFrames - i * 8);
              const rowOp = interpolate(rowFrame, [0, 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              });
              return (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    gap: 14,
                    alignItems: 'flex-start',
                    opacity: rowOp,
                    fontFamily: FONTS.ui,
                    fontSize: 22,
                    color: COLORS.textNavy,
                    lineHeight: 1.35,
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 999,
                      backgroundColor: COLORS.crimson,
                      marginTop: 10,
                      flexShrink: 0,
                    }}
                  />
                  <span>{b}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Optional side-by-side treaty comparison */}
        {config.columns && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 28,
              marginTop: 6,
            }}
          >
            {config.columns.map((col, i) => (
              <div
                key={i}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.55)',
                  border: `1px solid ${i === 1 ? COLORS.crimson : 'rgba(28,47,70,0.22)'}`,
                  borderTop: `4px solid ${i === 1 ? COLORS.crimson : COLORS.rivalB}`,
                  padding: '20px 22px',
                  borderRadius: 2,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    color: i === 1 ? COLORS.crimson : COLORS.rivalB,
                    textTransform: 'uppercase',
                    marginBottom: 10,
                  }}
                >
                  {col.heading}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.serif,
                    fontSize: 22,
                    lineHeight: 1.4,
                    color: COLORS.textNavy,
                  }}
                >
                  {col.text}
                </div>
                {col.highlight && (
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 10,
                      borderTop: '1px dashed rgba(28,47,70,0.22)',
                      fontFamily: FONTS.ui,
                      fontSize: 17,
                      fontWeight: 700,
                      color: i === 1 ? COLORS.crimson : COLORS.textNavy,
                    }}
                  >
                    {col.highlight}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
