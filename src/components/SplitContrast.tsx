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
  durationInFrames?: number;
}

type EmblemKind = 'shield' | 'factory' | 'bank' | 'globe' | 'river' | 'swords';

function resolveEmblem(panel: SplitContrastPanel): EmblemKind {
  if (panel.icon) return panel.icon;
  const txt = `${panel.subheader ?? ''} ${panel.header}`.toLowerCase();
  if (/(bancor|dollar|keynes|white|treasury|currency|gold|bank)/.test(txt)) return 'bank';
  if (/(factor|steel|bombard|axis|interior|industrial)/.test(txt)) return 'factory';
  if (/(river|port|basin|mississippi|danube|exit|siberia)/.test(txt)) return 'river';
  if (/(germany|vise|border|fortress|rival|frontier)/.test(txt)) return 'shield';
  return 'globe';
}

const DocumentaryEmblem: React.FC<{ kind: EmblemKind; color: string }> = ({
  kind,
  color,
}) => {
  switch (kind) {
    case 'bank':
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <path d="M3 11L14 4L25 11H3Z" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M6 11V20M11.3 11V20M16.7 11V20M22 11V20" stroke={color} strokeWidth={2.1} strokeLinecap="round" />
          <path d="M3 23H25" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
        </svg>
      );
    case 'factory':
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <path d="M3 23V12L10 16V12L17 16V9L25 13V23H3Z" stroke={color} strokeWidth={2.1} strokeLinejoin="round" />
          <path d="M19 9V5H22V11.5" stroke={color} strokeWidth={2.0} strokeLinejoin="round" />
          <path d="M7 20H10M13 20H16M19 20H21" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <path d="M14 3L23 6.5V13.5C23 19.1 19.2 23.4 14 25C8.8 23.4 5 19.1 5 13.5V6.5L14 3Z" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
          <path d="M14 8V20M9 13H19" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
        </svg>
      );
    case 'river':
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <path d="M10 3C13 6 7 10 11 14C15 18 11 21 15 25" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
          <path d="M17 3C20 6 14 10 18 14C22 18 18 21 21 25" stroke={color} strokeWidth={1.9} strokeLinecap="round" opacity={0.72} />
          <path d="M4 21H9M19 7H24" stroke={color} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
        </svg>
      );
    case 'swords':
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <path d="M5 23L21 7M23 23L7 7" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          <path d="M18 6H22V10M6 10V6H10" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'globe':
    default:
      return (
        <svg viewBox="0 0 28 28" width={26} height={26} fill="none">
          <circle cx={14} cy={14} r={10} stroke={color} strokeWidth={2.1} />
          <ellipse cx={14} cy={14} rx={4.8} ry={10} stroke={color} strokeWidth={1.6} />
          <path d="M4.5 11H23.5M4.5 17H23.5" stroke={color} strokeWidth={1.5} />
        </svg>
      );
  }
};

interface PanelTheme {
  accent: string;
  accentSoft: string;
  accentGlow: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  iconBg: string;
}

const LEFT_BLUE_THEME: PanelTheme = {
  accent: '#3B82F6',
  accentSoft: 'rgba(96, 165, 250, 0.52)',
  accentGlow: 'rgba(59, 130, 246, 0.22)',
  pillBg: 'rgba(59, 130, 246, 0.24)',
  pillBorder: 'rgba(147, 197, 253, 0.52)',
  pillText: '#DBEAFE',
  iconBg: 'rgba(59, 130, 246, 0.18)',
};

const RIGHT_AMBER_THEME: PanelTheme = {
  accent: '#E07A2F',
  accentSoft: 'rgba(245, 158, 11, 0.52)',
  accentGlow: 'rgba(224, 122, 47, 0.22)',
  pillBg: 'rgba(224, 122, 47, 0.24)',
  pillBorder: 'rgba(253, 230, 138, 0.52)',
  pillText: '#FEF08A',
  iconBg: 'rgba(224, 122, 47, 0.18)',
};

const RIGHT_CRIMSON_THEME: PanelTheme = {
  accent: '#DC3545',
  accentSoft: 'rgba(248, 113, 113, 0.52)',
  accentGlow: 'rgba(220, 53, 69, 0.22)',
  pillBg: 'rgba(220, 53, 69, 0.24)',
  pillBorder: 'rgba(254, 202, 202, 0.52)',
  pillText: '#FECACA',
  iconBg: 'rgba(220, 53, 69, 0.18)',
};

const PanelCard: React.FC<{
  panel: SplitContrastPanel;
  side: 'left' | 'right';
  panelDelayFrame: number;
  spotlightOpacity: number;
  isSideActive: boolean;
}> = ({ panel, side, panelDelayFrame, spotlightOpacity, isSideActive }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const wantsCrimson =
    side === 'right' &&
    panel.accent &&
    ['#a62c22', '#c8322b', '#dc3545', '#e04b43'].includes(panel.accent.toLowerCase());
  const theme =
    side === 'left'
      ? LEFT_BLUE_THEME
      : wantsCrimson
        ? RIGHT_CRIMSON_THEME
        : RIGHT_AMBER_THEME;

  const emblemKind = resolveEmblem(panel);
  const bulletList = panel.bullets ?? [];

  // Determine the latest revealed bullet index on this panel for active-row focus
  let latestRevealedIdx = -1;
  const bulletDelayFrames = bulletList.map((_, i) => {
    const customMs = panel.bullet_delays_ms?.[i];
    const df =
      typeof customMs === 'number'
        ? Math.round((customMs / 1000) * fps)
        : panelDelayFrame + 14 + i * 24;
    if (frame >= df) latestRevealedIdx = i;
    return df;
  });

  const enter = spring({
    frame: Math.max(0, frame - (side === 'left' ? 0 : 3)),
    fps,
    config: SPRING_V31,
  });
  const cardTy = interpolate(enter, [0, 1], [10, 0]);
  const isStagedRight = side === 'right' && !isSideActive;

  return (
    <div
      style={{
        flex: 1,
        height: '100%',
        position: 'relative',
        borderRadius: 10,
        backgroundColor: 'rgba(13, 23, 39, 0.86)',
        backgroundImage: `radial-gradient(ellipse at ${side === 'left' ? '20%' : '80%'} 0%, ${theme.accentGlow} 0%, rgba(13,23,39,0) 62%)`,
        border: `1px solid ${isSideActive ? theme.accentSoft : 'rgba(148, 163, 184, 0.22)'}`,
        boxShadow: isSideActive
          ? `0 22px 54px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255,255,255,0.08)`
          : '0 14px 34px rgba(0, 0, 0, 0.40)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '44px 48px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        opacity: spotlightOpacity,
        transform: `translateY(${cardTy.toFixed(1)}px)`,
      }}
    >
      {/* Crisp 4px top accent bar */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          backgroundColor: theme.accent,
          boxShadow: isSideActive ? `0 0 18px ${theme.accentSoft}` : 'none',
        }}
      />

      {/* High-contrast eyebrow pill badge (WCAG >= 7:1) */}
      <div
        style={{
          display: 'inline-flex',
          alignSelf: 'flex-start',
          alignItems: 'center',
          gap: 8,
          padding: '6px 14px',
          borderRadius: 999,
          backgroundColor: theme.pillBg,
          border: `1px solid ${theme.pillBorder}`,
          fontFamily: FONTS.mono,
          fontWeight: 700,
          fontSize: 16,
          letterSpacing: '0.13em',
          textTransform: 'uppercase',
          color: theme.pillText,
          marginBottom: 20,
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: 999,
            backgroundColor: theme.pillText,
            opacity: isSideActive ? 1 : 0.65,
          }}
        />
        {panel.subheader ?? (side === 'left' ? 'CONTENDER' : 'ADVANTAGE')}
      </div>

      {/* Matching documentary emblem + display column header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          marginBottom: 22,
        }}
      >
        <div
          style={{
            width: 50,
            height: 50,
            borderRadius: 10,
            backgroundColor: theme.iconBg,
            border: `1.5px solid ${theme.pillBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <DocumentaryEmblem kind={emblemKind} color={theme.pillText} />
        </div>
        <div
          style={{
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: 44,
            lineHeight: 1.08,
            color: COLORS.textLight,
            textTransform: 'uppercase',
            letterSpacing: '0.03em',
          }}
        >
          {panel.header}
        </div>
      </div>

      <div
        style={{
          width: '100%',
          height: 1,
          backgroundImage: `linear-gradient(90deg, ${theme.accentSoft} 0%, rgba(255,255,255,0.06) 100%)`,
          marginBottom: 26,
        }}
      />

      {panel.image && (
        <div
          style={{
            width: '100%',
            height: 260,
            borderRadius: 6,
            overflow: 'hidden',
            border: `2px solid ${COLORS.brass}`,
            marginBottom: 24,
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
            fontSize: 27,
            lineHeight: 1.45,
            color: '#E7DAC1',
          }}
        >
          {panel.body}
        </div>
      )}

      {/* Fixed-slot row cards (ZERO vertical jumping, active-row spotlight) */}
      {bulletList.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {bulletList.map((b, i) => {
            const bulletDelay = bulletDelayFrames[i];
            const revealed = frame >= bulletDelay;
            const bEnter = spring({
              frame: Math.max(0, frame - bulletDelay),
              fps,
              config: SPRING_V31,
            });
            const bOp = revealed
              ? interpolate(frame, [bulletDelay, bulletDelay + 8], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                })
              : 0;
            const slideFrom = side === 'left' ? -18 : 18;
            const bTx = interpolate(bEnter, [0, 1], [slideFrom, 0]);
            const isActiveRow = isSideActive && i === latestRevealedIdx;

            return (
              <div
                key={i}
                style={{
                  position: 'relative',
                  minHeight: 86,
                  flexShrink: 0,
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                {/* Faint dashed placeholder silhouette on pre-staged right panel (never looks blank) */}
                {!revealed && isStagedRight && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 8,
                      border: '1px dashed rgba(255, 255, 255, 0.16)',
                      backgroundColor: 'rgba(255, 255, 255, 0.025)',
                      pointerEvents: 'none',
                    }}
                  />
                )}

                <div
                  style={{
                    width: '100%',
                    minHeight: 86,
                    borderRadius: 8,
                    padding: '16px 22px',
                    boxSizing: 'border-box',
                    backgroundColor: isActiveRow
                      ? 'rgba(255, 255, 255, 0.105)'
                      : 'rgba(255, 255, 255, 0.042)',
                    borderTop: isActiveRow
                      ? `1px solid ${theme.accentSoft}`
                      : '1px solid rgba(255, 255, 255, 0.07)',
                    borderRight: isActiveRow
                      ? `1px solid ${theme.accentSoft}`
                      : '1px solid rgba(255, 255, 255, 0.07)',
                    borderBottom: isActiveRow
                      ? `1px solid ${theme.accentSoft}`
                      : '1px solid rgba(255, 255, 255, 0.07)',
                    borderLeft: `4px solid ${isActiveRow ? theme.accent : theme.accentSoft}`,
                    boxShadow: isActiveRow
                      ? `0 10px 26px rgba(0, 0, 0, 0.32), inset 0 0 0 1px rgba(255,255,255,0.04)`
                      : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    fontFamily: FONTS.ui,
                    fontWeight: isActiveRow ? 600 : 500,
                    fontSize: 24,
                    color: isActiveRow ? '#FFFFFF' : '#E2E8F0',
                    lineHeight: 1.32,
                    opacity: bOp,
                    transform: `translateX(${bTx.toFixed(1)}px)`,
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      backgroundColor: isActiveRow
                        ? theme.pillBg
                        : 'rgba(255,255,255,0.06)',
                      border: `1.5px solid ${isActiveRow ? theme.pillText : theme.accentSoft}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 999,
                        backgroundColor: isActiveRow ? theme.pillText : theme.accent,
                      }}
                    />
                  </span>
                  <span>{b}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * SplitContrast V4.1 — Documentary Blue vs. Crimson/Amber comparison canvas.
 * - Slowly drifting dark atlas/compass watermark backdrop (ZERO dead frozen holds).
 * - Pre-staged right panel (eliminates 14s empty right void before narrator switches sides).
 * - Active-side spotlight smoothly shifts left -> right glow & opacity.
 * - High-contrast WCAG >= 7:1 eyebrow pills + matching SVG emblems.
 * - Fixed-slot row cards (ZERO vertical jumping) with active-row focus.
 */
export const SplitContrast: React.FC<SplitContrastProps> = ({
  config,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const totalF = Math.max(2, (durationInFrames ?? Math.round(fps * 15)) - 1);
  const bgScale = interpolate(frame, [0, totalF], [1.0, 1.045], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bgTx = interpolate(frame, [0, totalF], [0, -18], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Resolve right-panel activation timestamp for active-side spotlight handoff
  const rightDelayMs =
    typeof config.right.panel_delay_ms === 'number'
      ? config.right.panel_delay_ms
      : typeof config.right.bullet_delays_ms?.[0] === 'number'
        ? Math.max(0, config.right.bullet_delays_ms[0] - 400)
        : 267;
  const rightPanelDelay = Math.round((rightDelayMs / 1000) * fps);

  const rightSpotlight = interpolate(
    frame,
    [Math.max(0, rightPanelDelay - 4), rightPanelDelay + 12],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const isRightActive = frame >= rightPanelDelay;
  const leftOpacity = interpolate(rightSpotlight, [0, 1], [1.0, 0.68]);
  const rightOpacity = interpolate(rightSpotlight, [0, 1], [0.42, 1.0]);
  const glowCenterX = interpolate(rightSpotlight, [0, 1], [26, 74]);

  const divScale = spring({
    frame: Math.max(0, frame - 3),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0A1322',
        overflow: 'hidden',
      }}
    >
      {/* Slowly drifting dark world-map/compass watermark backdrop (opacity ~0.085) */}
      <AbsoluteFill
        style={{
          transform: `scale(${bgScale.toFixed(4)}) translateX(${bgTx.toFixed(1)}px)`,
          transformOrigin: 'center center',
          pointerEvents: 'none',
        }}
      >
        <svg
          viewBox="0 0 1920 1080"
          style={{ width: '100%', height: '100%', opacity: 0.085 }}
        >
          <defs>
            <pattern id="sc-grid" width="120" height="120" patternUnits="userSpaceOnUse">
              <path d="M 120 0 L 0 0 0 120" fill="none" stroke="#8AB4F8" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="1920" height="1080" fill="url(#sc-grid)" />
          {/* Latitude/longitude arcs & stylized compass rose watermark */}
          <ellipse cx={960} cy={540} rx={820} ry={420} fill="none" stroke="#C99A3B" strokeWidth="1.6" strokeDasharray="10 10" />
          <ellipse cx={960} cy={540} rx={520} ry={420} fill="none" stroke="#8AB4F8" strokeWidth="1.1" />
          <circle cx={960} cy={540} r={240} fill="none" stroke="#C99A3B" strokeWidth="1.4" />
          <circle cx={960} cy={540} r={175} fill="none" stroke="#C99A3B" strokeWidth="1" strokeDasharray="6 8" />
          <line x1={960} y1={120} x2={960} y2={960} stroke="#C99A3B" strokeWidth="1.1" opacity={0.65} />
          <line x1={140} y1={540} x2={1780} y2={540} stroke="#C99A3B" strokeWidth="1.1" opacity={0.65} />
          <polygon points="960,330 982,518 960,540 938,518" fill="#C99A3B" />
          <polygon points="960,750 982,562 960,540 938,562" fill="none" stroke="#C99A3B" strokeWidth="2" />
          <polygon points="750,540 938,518 960,540 938,562" fill="none" stroke="#C99A3B" strokeWidth="2" />
          <polygon points="1170,540 982,518 960,540 982,562" fill="#C99A3B" opacity={0.5} />
        </svg>
      </AbsoluteFill>

      {/* Smoothly shifting ambient spotlight glow following active speaking side */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background: `radial-gradient(ellipse 46% 62% at ${glowCenterX.toFixed(1)}% 48%, ${
            rightSpotlight < 0.5
              ? 'rgba(59, 130, 246, 0.20)'
              : 'rgba(224, 122, 47, 0.20)'
          } 0%, rgba(10, 19, 34, 0) 76%)`,
        }}
      />

      {/* Two Structured Documentary Panels (padded clear of TV safe zones & top-right RuleStamp) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          gap: 68,
          padding: '150px 88px 80px 88px',
          boxSizing: 'border-box',
          zIndex: 5,
        }}
      >
        <PanelCard
          panel={config.left}
          side="left"
          panelDelayFrame={0}
          spotlightOpacity={leftOpacity}
          isSideActive={!isRightActive}
        />
        <PanelCard
          panel={config.right}
          side="right"
          panelDelayFrame={rightPanelDelay}
          spotlightOpacity={rightOpacity}
          isSideActive={isRightActive}
        />
      </div>

      {/* Crisp vertical brass hairline divider */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: 120,
          bottom: 62,
          width: 2,
          marginLeft: -1,
          backgroundImage: `linear-gradient(180deg, rgba(201,154,59,0) 0%, ${COLORS.brass} 18%, ${COLORS.brass} 82%, rgba(201,154,59,0) 100%)`,
          transform: `scaleY(${interpolate(divScale, [0, 1], [0, 1]).toFixed(3)})`,
          zIndex: 10,
        }}
      />

      {/* Refined double-ring brass VS medallion */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '54%',
          transform: `translate(-50%, -50%) scale(${interpolate(divScale, [0, 1], [0.45, 1]).toFixed(3)})`,
          zIndex: 12,
          backgroundColor: '#0C1628',
          border: `2.5px solid ${COLORS.brass}`,
          outline: '4px solid rgba(10, 19, 34, 0.92)',
          color: COLORS.parchment,
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: 24,
          letterSpacing: '0.1em',
          width: 76,
          height: 76,
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 12px 32px rgba(0,0,0,0.65), inset 0 0 12px rgba(201,154,59,0.22)',
        }}
      >
        {config.vs_label ?? 'VS'}
      </div>
    </AbsoluteFill>
  );
};
