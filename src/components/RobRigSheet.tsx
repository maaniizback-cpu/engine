import React from 'react';
import { AbsoluteFill } from 'remotion';
import { RobRig, ROB_BRAND } from './RobRig';
import { COLORS, FONTS } from '../styles/theme';
import { RobArmPose } from '../types';

const SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'HEAD / SKIN', hex: ROB_BRAND.skin },
  { name: 'BANDANA', hex: ROB_BRAND.bandana },
  { name: 'TUNIC', hex: ROB_BRAND.tunic },
  { name: 'BELT', hex: ROB_BRAND.belt },
  { name: 'INK OUTLINE', hex: ROB_BRAND.ink },
  { name: 'PARCHMENT', hex: '#EFDDBC' },
];

const HEAD_STATES: Array<{
  label: string;
  sub: string;
  mouth: 0 | 1 | 2;
  blink?: boolean;
}> = [
  { label: '0 · CLOSED', sub: 'Silence / Pause / Post-VO', mouth: 0 },
  { label: '1 · HALF_OPEN', sub: 'Active Speech (3f min-hold)', mouth: 1 },
  { label: '2 · WIDE_OPEN', sub: 'Stressed Peaks (top 18%)', mouth: 2 },
  { label: 'BLINK · 130MS', sub: 'Bandana Knot Viewer Left', mouth: 0, blink: true },
];

const ARM_SAMPLES: Array<{ label: string; pose: RobArmPose; mouth: 0 | 1 | 2 }> = [
  { label: 'REST', pose: 'rest', mouth: 0 },
  { label: 'POINT_LEFT', pose: 'point_left', mouth: 1 },
  { label: 'POINT_RIGHT', pose: 'point_right', mouth: 1 },
  { label: 'PRESENT', pose: 'present', mouth: 2 },
  { label: 'THINKING', pose: 'thinking', mouth: 0 },
];

/**
 * High-resolution proof sheet for Gate 2 visual inspection of grounded RobRig V4.
 */
export const RobRigSheet: React.FC = () => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#EFDDBC',
        backgroundImage:
          'radial-gradient(ellipse at 50% 45%, #F6EAD2 0%, #EFDDBC 62%, #D2C09E 100%)',
        padding: '32px 54px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: FONTS.ui,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: `2px solid rgba(42,34,27,0.22)`, paddingBottom: 14 }}>
        <div>
          <div style={{ fontFamily: FONTS.display, fontWeight: 700, fontSize: 34, color: COLORS.inkSepia, letterSpacing: '0.07em' }}>
            ROB EXPLAINS V4 — GROUNDED ROBRIG PROOF SHEET
          </div>
          <div style={{ fontFamily: FONTS.mono, fontSize: 15, color: '#5A462B', marginTop: 4, letterSpacing: '0.08em' }}>
            0 PX VERTICAL DRIFT · NO GLASSES · BANDANA KNOT VIEWER LEFT · 3-STATE LIP_SYNC.JSON · 0.25 S DAMPED ARM SWEEP
          </div>
        </div>
        <div style={{ fontFamily: FONTS.mono, fontSize: 15, fontWeight: 700, color: ROB_BRAND.bandana, letterSpacing: '0.1em' }}>
          1920 × 1080 PROOF
        </div>
      </div>

      {/* Top Row: Close-Up Head / Mouth / Blink / Bandana States */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 22, marginTop: 18 }}>
        {HEAD_STATES.map((st) => (
          <div
            key={st.label}
            style={{
              backgroundColor: 'rgba(247,240,226,0.72)',
              border: '1.5px solid rgba(75,52,38,0.28)',
              padding: '12px 14px 10px 14px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div style={{ width: 250, height: 196, overflow: 'hidden', position: 'relative' }}>
              <div style={{ position: 'absolute', left: -88, top: -38 }}>
                <RobRig
                  globalFrame={12}
                  fps={30}
                  armPose="rest"
                  mouthState={st.mouth}
                  forceBlink={Boolean(st.blink)}
                  height={560}
                  shadowTheme="light"
                />
              </div>
            </div>
            <div style={{ fontFamily: FONTS.display, fontWeight: 700, fontSize: 20, color: COLORS.inkSepia, marginTop: 8, letterSpacing: '0.07em' }}>
              {st.label}
            </div>
            <div style={{ fontFamily: FONTS.mono, fontSize: 13, color: '#5A462B', marginTop: 2 }}>
              {st.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Row: Full-Body Grounded Arm Poses on Shared Baseline Rule */}
      <div style={{ position: 'relative', marginTop: 20, paddingBottom: 10 }}>
        {/* Shared horizontal baseline proof line (verifies 0 px vertical drift across ALL poses) */}
        <div
          style={{
            position: 'absolute',
            left: 24,
            right: 24,
            bottom: 66,
            height: 2,
            backgroundColor: ROB_BRAND.bandana,
            opacity: 0.72,
            zIndex: 5,
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: 28,
            bottom: 72,
            fontFamily: FONTS.mono,
            fontSize: 12,
            fontWeight: 700,
            color: ROB_BRAND.bandana,
            letterSpacing: '0.1em',
          }}
        >
          SHARED GROUND BASELINE (0 PX DRIFT)
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, alignItems: 'end' }}>
          {ARM_SAMPLES.map((item) => (
            <div
              key={item.label}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <RobRig
                globalFrame={12}
                fps={30}
                armPose={item.pose}
                mouthState={item.mouth}
                height={420}
                shadowTheme="light"
              />
              <div
                style={{
                  marginTop: 12,
                  fontFamily: FONTS.display,
                  fontWeight: 700,
                  fontSize: 19,
                  color: COLORS.inkSepia,
                  letterSpacing: '0.08em',
                }}
              >
                {item.label}
              </div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 12, color: '#5A462B' }}>
                pose: {item.pose}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Brand Hex Swatch Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '2px solid rgba(42,34,27,0.22)',
          paddingTop: 12,
        }}
      >
        {SWATCHES.map((sw) => (
          <div key={sw.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                backgroundColor: sw.hex,
                border: '2px solid #14181F',
              }}
            />
            <div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 12, fontWeight: 700, color: COLORS.inkSepia }}>
                {sw.name}
              </div>
              <div style={{ fontFamily: FONTS.mono, fontSize: 13, color: '#5A462B' }}>
                {sw.hex}
              </div>
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
