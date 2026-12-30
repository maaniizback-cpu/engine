import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';

interface FilmGrainOverlayProps {
  /** Opacity between 0.02 and 0.05 (default 0.032 = ~3%) */
  opacity?: number;
}

const GRAIN_OFFSETS: ReadonlyArray<[number, number]> = [
  [0, 0],
  [-37, -19],
  [-89, -53],
  [-21, -71],
  [-113, -13],
  [-61, -97],
  [-17, -43],
  [-101, -67],
  [-47, -83],
  [-79, -29],
  [-13, -109],
  [-93, -41],
  [-59, -11],
  [-31, -89],
  [-107, -37],
  [-67, -61],
];

// Deterministic lightweight pre-baked SVG grain dots (zero feTurbulence filter cost)
function buildGrainSvg(): string {
  const rects: string[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const x = Math.floor(rand() * 160);
    const y = Math.floor(rand() * 160);
    const light = rand() > 0.48;
    const op = (0.35 + rand() * 0.55).toFixed(2);
    rects.push(
      `<rect x='${x}' y='${y}' width='2' height='2' fill='${
        light ? '#FFFFFF' : '#000000'
      }' opacity='${op}'/>`
    );
  }
  return `<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'>${rects.join(
    ''
  )}</svg>`;
}

const GRAIN_DATA_URI = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  buildGrainSvg()
)}")`;

export const FilmGrainOverlay: React.FC<FilmGrainOverlayProps> = ({
  opacity = 0.032,
}) => {
  const frame = useCurrentFrame();
  const step = Math.floor(frame / 2) % GRAIN_OFFSETS.length;
  const [ox, oy] = GRAIN_OFFSETS[step];

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        zIndex: 90,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: -160,
          opacity,
          backgroundImage: GRAIN_DATA_URI,
          backgroundRepeat: 'repeat',
          backgroundSize: '160px 160px',
          transform: `translate(${ox}px, ${oy}px)`,
        }}
      />
    </AbsoluteFill>
  );
};
