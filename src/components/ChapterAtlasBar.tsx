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
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { ChapterAtlasBarConfig } from '../types';

interface ChapterAtlasBarProps {
  config: ChapterAtlasBarConfig;
  durationInFrames: number;
}

/**
 * Editorial Atlas chapter milestone progress strip (V3.1: 3.6-4.0s total, >=3.2s clean hold).
 * Zero white cards, zero tag pills, all text >= 16px, bottom-right 220x100px clear.
 */
export const ChapterAtlasBar: React.FC<ChapterAtlasBarProps> = ({
  config,
  durationInFrames: _durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalChapters = Math.max(1, config.chapters.length);
  const activeIdx = Math.max(0, Math.min(totalChapters - 1, config.chapter_index - 1));

  // Off-by-one fix: derive displayed chapter number/total directly from chapter_label or exclude HOOK
  const labelMatch = config.chapter_label.match(/CHAPTER\s+(\d+)\s*(?:OF|\/)\s*(\d+)/i);
  const displayChapterNum = labelMatch ? Number(labelMatch[1]) : Math.max(1, activeIdx);
  const displayChapterTotal = labelMatch ? Number(labelMatch[2]) : Math.max(1, totalChapters - 1);

  // Standardized V3.1 spring entrance for inner title/track while root background stays solid (zero bleed)
  const titleSpring = spring({
    frame: Math.max(0, frame - 2),
    fps,
    config: SPRING_V31,
  });
  const titleOpacity = interpolate(frame, [2, 10], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const titleScale = interpolate(titleSpring, [0, 1], [0.88, 1.0]);
  const titleY = interpolate(titleSpring, [0, 1], [14, 0]);

  const trackWidth = 1480;
  const trackLeft = (1920 - trackWidth) / 2;
  const denom = Math.max(1, totalChapters - 1);
  const targetRatio = totalChapters === 1 ? 1 : activeIdx / denom;

  const barProg = spring({
    frame: Math.max(0, frame - 4),
    fps,
    config: SPRING_V31,
  });
  const prevRatio = totalChapters === 1 ? 0 : Math.max(0, (activeIdx - 1) / denom);
  const currentFillRatio = interpolate(barProg, [0, 1], [prevRatio, targetRatio]);

  // Hand-drawn crimson brush underline under chapter title
  const underlinePath = 'M 6 12 C 120 5, 290 15, 480 8 C 520 7, 560 10, 594 8';
  const underlineProg = interpolate(frame, [6, 28], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const evolved = evolvePath(underlineProg, underlinePath);

  const pulse = 1 + Math.sin((frame / Math.max(1, fps)) * Math.PI * 3.0) * 0.1;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#060D17',
        backgroundImage:
          'radial-gradient(ellipse at 50% 48%, rgba(28, 75, 143, 0.44) 0%, rgba(13, 25, 43, 0.96) 62%, #060D17 100%)',
        overflow: 'hidden',
      }}
    >
      {/* Subtle cartographic meridian lines + faint compass ring */}
      <svg
        viewBox="0 0 1920 1080"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0.14,
          pointerEvents: 'none',
        }}
      >
        <line x1="0" y1="540" x2="1920" y2="540" stroke={COLORS.coastlineHalo} strokeWidth="1" strokeDasharray="10 12" />
        <line x1="960" y1="0" x2="960" y2="1080" stroke={COLORS.coastlineHalo} strokeWidth="1" strokeDasharray="10 12" />
        <circle cx="960" cy="540" r="390" fill="none" stroke={COLORS.brass} strokeWidth="1.2" strokeDasharray="12 10" />
        <circle cx="960" cy="540" r="460" fill="none" stroke={COLORS.coastlineHalo} strokeWidth="0.9" />
        <ellipse cx="960" cy="540" rx="680" ry="390" fill="none" stroke={COLORS.coastlineHalo} strokeWidth="0.8" strokeDasharray="8 14" />
      </svg>

      {/* Center Chapter Milestone Block */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingBottom: 32,
          opacity: titleOpacity,
          transform: `translateY(${titleY.toFixed(1)}px) scale(${titleScale.toFixed(3)})`,
        }}
      >
        {/* Eyebrow: CHAPTER X OF Y · YEAR RANGE */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            fontFamily: FONTS.mono,
            fontSize: 22,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
            color: COLORS.highlightGold,
            marginBottom: 16,
            textShadow: '0 2px 10px rgba(0,0,0,0.75)',
          }}
        >
          <span>{config.chapter_label}</span>
          {config.year_range && (
            <>
              <span style={{ color: COLORS.crimson }}>·</span>
              <span style={{ color: COLORS.parchment }}>{config.year_range}</span>
            </>
          )}
        </div>

        {/* Bold Cinzel Chapter Title */}
        <div
          style={{
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: 56,
            letterSpacing: '0.07em',
            textTransform: 'uppercase',
            color: COLORS.parchment,
            textAlign: 'center',
            maxWidth: 1480,
            lineHeight: 1.12,
            textShadow: '0 8px 30px rgba(0,0,0,0.8)',
          }}
        >
          {config.title}
        </div>

        {/* Hand-drawn crimson brush underline */}
        <svg
          viewBox="0 0 600 20"
          style={{
            width: 540,
            height: 18,
            marginTop: 10,
            marginBottom: 78,
            overflow: 'visible',
          }}
        >
          <path
            d={underlinePath}
            fill="none"
            stroke={COLORS.crimson}
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={evolved.strokeDasharray}
            strokeDashoffset={evolved.strokeDashoffset}
          />
        </svg>

        {/* Horizontal Antique-Brass Atlas Progress Strip */}
        <div
          style={{
            position: 'relative',
            width: trackWidth,
            height: 120,
          }}
        >
          <svg
            viewBox={`0 0 ${trackWidth} 120`}
            style={{ width: '100%', height: '100%', overflow: 'visible' }}
          >
            {/* Base muted meridian track */}
            <line
              x1={0}
              y1={36}
              x2={trackWidth}
              y2={36}
              stroke="rgba(247, 240, 226, 0.24)"
              strokeWidth={4}
              strokeLinecap="round"
            />
            {/* Active antique-brass progress line */}
            <line
              x1={0}
              y1={36}
              x2={Math.max(2, trackWidth * currentFillRatio)}
              y2={36}
              stroke={COLORS.brass}
              strokeWidth={5}
              strokeLinecap="round"
            />

            {/* Chapter milestone nodes */}
            {config.chapters.map((ch, i) => {
              const x = totalChapters === 1 ? trackWidth / 2 : (i / denom) * trackWidth;
              const isPast = i < activeIdx;
              const isActive = i === activeIdx;
              const shortLabel = ch.title
                .replace(/^Ch\s+\d+:\s*/i, '')
                .split('(')[0]
                .trim();
              const compactLabel =
                shortLabel.length > 18 ? shortLabel.slice(0, 17).trim() + '…' : shortLabel;

              return (
                <g key={`node-${i}`} transform={`translate(${x.toFixed(1)}, 36)`}>
                  {/* Vertical tick above active node */}
                  {isActive && (
                    <line
                      x1={0}
                      y1={-32}
                      x2={0}
                      y2={-16}
                      stroke={COLORS.highlightGold}
                      strokeWidth={2.5}
                    />
                  )}
                  {/* Outer pulsing halo for active chapter */}
                  {isActive && (
                    <circle
                      r={20 * pulse}
                      fill="rgba(200, 50, 43, 0.28)"
                      stroke={COLORS.highlightGold}
                      strokeWidth={2}
                    />
                  )}
                  {/* Node dot */}
                  <circle
                    r={isActive ? 11 : 7.5}
                    fill={
                      isActive
                        ? COLORS.crimson
                        : isPast
                          ? COLORS.brass
                          : COLORS.oceanBase
                    }
                    stroke={
                      isActive
                        ? COLORS.parchment
                        : isPast
                          ? COLORS.highlightGold
                          : 'rgba(247, 240, 226, 0.45)'
                    }
                    strokeWidth={isActive ? 3 : 2}
                  />
                  {/* Chapter index + short label (>=16px, >=28px clearance, zero overlap) */}
                  <text
                    x={0}
                    y={46}
                    textAnchor={
                      i === 0 ? 'start' : i === totalChapters - 1 ? 'end' : 'middle'
                    }
                    fill={
                      isActive
                        ? COLORS.parchment
                        : isPast
                          ? COLORS.highlightGold
                          : 'rgba(247, 240, 226, 0.52)'
                    }
                    fontFamily={FONTS.mono}
                    fontSize={16}
                    fontWeight={isActive ? 700 : 400}
                    letterSpacing="0.06em"
                  >
                    {i === 0 ? 'HOOK' : `CH ${i}`}
                  </text>
                  {isActive && (
                    <text
                      x={0}
                      y={76}
                      textAnchor={
                        i === 0 ? 'start' : i === totalChapters - 1 ? 'end' : 'middle'
                      }
                      fill={COLORS.highlightGold}
                      fontFamily={FONTS.ui}
                      fontSize={16}
                      fontWeight={700}
                      letterSpacing="0.03em"
                    >
                      {compactLabel}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Keep subtle corner compass coordinates at bottom-left only (TV-legible contrast) */}
        <div
          style={{
            position: 'absolute',
            left: trackLeft,
            bottom: 58,
            fontFamily: FONTS.mono,
            fontSize: 17,
            fontWeight: 600,
            letterSpacing: '0.16em',
            color: 'rgba(247, 240, 226, 0.92)',
            textTransform: 'uppercase',
            textShadow: '0 2px 10px rgba(0, 0, 0, 0.85)',
          }}
        >
          ROB EXPLAINS · CHAPTER {displayChapterNum} / {displayChapterTotal}
        </div>
      </div>

      {/* Soft cinematic vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          boxShadow: 'inset 0 0 220px rgba(0, 0, 0, 0.72)',
        }}
      />
    </AbsoluteFill>
  );
};
