import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { Video } from '@remotion/media';
import { FONTS } from '../styles/theme';
import { ReconstructionConfig } from '../types';

interface ParallaxIllustrationProps {
  config: ReconstructionConfig;
  durationInFrames: number;
}

export const ParallaxIllustration: React.FC<ParallaxIllustrationProps> = ({
  config,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const zoomFrom = config.zoom_from ?? 1.0;
  const rawZoomTo = config.zoom_to ?? 1.06;
  const zoomTo =
    Math.abs(rawZoomTo - zoomFrom) < 0.055 ? zoomFrom + 0.06 : rawZoomTo;
  const panX = config.pan_x ?? 0;
  const panY = config.pan_y ?? 0;

  const linProgress = interpolate(
    frame,
    [0, Math.max(2, durationInFrames - 1)],
    [0, 1],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );
  // 75% linear + 25% sine so Ken Burns motion never stalls near start or end
  const progress = 0.75 * linProgress + 0.25 * Easing.inOut(Easing.sin)(linProgress);

  const scale = interpolate(progress, [0, 1], [zoomFrom, zoomTo]);
  const tx = interpolate(progress, [0, 1], [-panX * 0.5, panX * 0.5]);
  const ty = interpolate(progress, [0, 1], [-panY * 0.5, panY * 0.5]);

  const mediaStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transform: `scale(${scale.toFixed(4)}) translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`,
    filter:
      config.sepia_grade === false
        ? undefined
        : 'sepia(0.28) contrast(1.06) brightness(0.95)',
  };

  return (
    <AbsoluteFill style={{ backgroundColor: '#120F0C', overflow: 'hidden' }}>
      {config.media_type === 'video' ? (
        <Video
          src={staticFile(config.src)}
          muted
          style={mediaStyle}
        />
      ) : (
        <Img src={staticFile(config.src)} style={mediaStyle} />
      )}

      {/* Subtle warm dark vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(18,15,12,0) 52%, rgba(12,10,8,0.68) 100%)',
        }}
      />

      {/* Bottom-left subtle AI RECONSTRUCTION label (clear of bottom-right YT corner) */}
      <div
        style={{
          position: 'absolute',
          left: 36,
          bottom: 28,
          fontFamily: FONTS.ui,
          fontSize: 16,
          fontWeight: 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'rgba(247, 240, 226, 0.45)',
          textShadow: '0 1px 4px rgba(0, 0, 0, 0.85)',
          zIndex: 18,
        }}
      >
        {config.label ?? 'AI RECONSTRUCTION'}
      </div>
    </AbsoluteFill>
  );
};
