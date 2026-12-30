import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

export const COLORS = {
  // Satellite-Archival Map Palette
  oceanBase: '#0D192B',
  oceanGlow: '#1C4B8F',
  coastlineHalo: '#58A7E0',
  coastCyanInner: '#7CD4FF',
  terrainBase: '#495843',
  terrainDark: '#364232',
  terrainBorder: '#85A3B8',

  // Empire Territory Fills
  rivalA: '#A62C22',
  rivalB: '#234FB5',
  focusGold: '#D99B1C',
  thirdTeal: '#1E8A5B',
  riverCyan: '#4AC6FF',

  // V2 Editorial Atlas Canvas & Chrome
  parchment: '#F7F0E2',
  parchmentEdge: '#E5D6B7',
  slateBg: '#1C1B19',
  darkSlate: '#121B28',
  stampCharcoal: '#2B2621',
  linenRibbon: '#EFE6D2',
  headlineBg: '#EFE6D2',
  museumMat: '#F6EFE0',
  inkSepia: '#2A221B',

  // Kinetic Typography & Accents
  brass: '#C99A3B',
  crimson: '#C8322B',
  punchCrimson: '#E04B43',
  highlightGold: '#F0C05A',
  highlightMint: '#72D6B8',
  textNavy: '#1C2F46',
  textLight: '#F0E4C8',
  white: '#FFFFFF',
  ink: '#14181F',
} as const;

export const VIDEO_SPECS = {
  width: 1920,
  height: 1080,
  fps: 30,
} as const;

export const SPRING_V31 = {
  damping: 16,
  stiffness: 160,
  mass: 0.8,
} as const;

export const SAFE_ZONE = {
  /** Bottom-right YouTube duration / watermark exclusion box */
  cornerWidth: 220,
  cornerHeight: 100,
} as const;

export const FONTS = {
  display: '"Cinzel", "Playfair Display", Georgia, serif',
  serif: '"Playfair Display", "Cinzel", Georgia, serif',
  ui: '"Inter", system-ui, -apple-system, sans-serif',
  mono: '"Courier Prime", "Courier New", monospace',
} as const;

let fontsPromise: Promise<void> | null = null;

export function loadBrandFonts(): Promise<void> {
  if (fontsPromise) return fontsPromise;
  fontsPromise = Promise.all([
    loadFont({
      family: 'Cinzel',
      url: staticFile('fonts/Cinzel-Bold.ttf'),
      weight: '700',
    }),
    loadFont({
      family: 'Playfair Display',
      url: staticFile('fonts/playfair-display.bold.ttf'),
      weight: '700',
    }),
    loadFont({
      family: 'Inter',
      url: staticFile('fonts/Inter_18pt-Bold.ttf'),
      weight: '700',
    }),
    loadFont({
      family: 'Courier Prime',
      url: staticFile('fonts/courier-prime.regular.ttf'),
      weight: '400',
    }),
  ]).then(() => undefined);
  return fontsPromise;
}
