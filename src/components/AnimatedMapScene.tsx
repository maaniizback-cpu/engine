import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { geoMercator, geoPath, GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import {
  evolvePath,
  getLength,
  getPointAtLength,
  getTangentAtLength,
} from '@remotion/paths';
import worldAtlas from 'world-atlas/countries-50m.json';
import { COLORS, FONTS } from '../styles/theme';
import { EmpireRevealMode, MapSceneConfig } from '../types';

interface AnimatedMapSceneProps {
  id: string;
  config: MapSceneConfig;
  durationInFrames: number;
  /** Optional static camera freeze when used blurred behind RobHostOverlay */
  freezeProgress?: number;
}

interface CountryFeature {
  type: 'Feature';
  id?: string | number;
  properties: { name?: string };
  geometry: GeoJSON.Geometry;
}

const countriesGeo = (() => {
  const topology = worldAtlas as unknown as Topology<{
    countries: GeometryCollection<{ name?: string }>;
  }>;
  const fc = feature(topology, topology.objects.countries);
  return fc.features as unknown as CountryFeature[];
})();

function clampLabelPos(
  x: number,
  y: number,
  halfW: number,
  padY = 22
): [number, number] {
  // Keep labels inside viewport safe margins, clear of top HeadlineStrip and bottom-right 220x100px YT corner
  let cx = Math.max(halfW + 48, Math.min(1920 - halfW - 48, x));
  let cy = Math.max(116 + padY * 0.2, Math.min(968, y));
  if (cx + halfW > 430 && cx - halfW < 1490 && cy < 118) {
    cy = 128;
  }
  if (cx + halfW > 1670 && cy > 945) {
    cy = 940;
  }
  return [cx, cy];
}

function buildProjectedCurve(
  points: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null,
  curveBend = 0.24,
  worldWidth?: number
): string | null {
  const rawProjected = points
    .map((pt) => projection(pt))
    .filter((p): p is [number, number] => p !== null);

  if (rawProjected.length < 2) return null;

  let projected: [number, number][] = rawProjected.map((p) => [p[0], p[1]]);
  if (worldWidth && worldWidth > 0) {
    // Unwrap across the antimeridian so Pacific routes arc cleanly instead of wrapping across Eurasia
    for (let i = 1; i < projected.length; i++) {
      const prevX = projected[i - 1][0];
      while (projected[i][0] - prevX > worldWidth / 2) {
        projected[i][0] -= worldWidth;
      }
      while (projected[i][0] - prevX < -worldWidth / 2) {
        projected[i][0] += worldWidth;
      }
    }
    const avgX =
      projected.reduce((sum, p) => sum + p[0], 0) / projected.length;
    let shift = 0;
    while (avgX + shift - 960 > worldWidth / 2) shift -= worldWidth;
    while (avgX + shift - 960 < -worldWidth / 2) shift += worldWidth;
    if (shift !== 0) {
      projected = projected.map((p) => [p[0] + shift, p[1]]);
    }
  }

  if (projected.length === 2) {
    const [p0, p1] = projected;
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const mx = (p0[0] + p1[0]) / 2 - dy * curveBend;
    const my = (p0[1] + p1[1]) / 2 + dx * curveBend;
    return `M ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
  }

  let d = `M ${projected[0][0].toFixed(1)} ${projected[0][1].toFixed(1)}`;
  for (let i = 1; i < projected.length - 1; i++) {
    const pPrev = projected[i - 1];
    const pCur = projected[i];
    const pNext = projected[i + 1];
    const dx = pNext[0] - pPrev[0];
    const dy = pNext[1] - pPrev[1];
    const cx = pCur[0] - dy * (curveBend * 0.35);
    const cy = pCur[1] + dx * (curveBend * 0.35);
    const xc = (cx + pNext[0]) / 2;
    const yc = (cy + pNext[1]) / 2;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${xc.toFixed(1)} ${yc.toFixed(1)}`;
  }
  const last = projected[projected.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

function buildPolygonPath(
  ring: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null
): string | null {
  const pts = ring
    .map((pt) => projection(pt))
    .filter((p): p is [number, number] => p !== null);
  if (pts.length < 3) return null;
  return (
    `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
    pts
      .slice(1)
      .map((p) => `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
      .join(' ') +
    ' Z'
  );
}

export const AnimatedMapScene: React.FC<AnimatedMapSceneProps> = ({
  id,
  config,
  durationInFrames,
  freezeProgress,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Smooth continuous ease-in-out camera swoop & zoom across every map shot
  const easeProgress =
    typeof freezeProgress === 'number'
      ? freezeProgress
      : interpolate(rawFrame, [0, Math.max(2, durationInFrames - 1)], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.inOut(Easing.cubic),
        });

  const baseScale = config.scale ?? 1800;
  const zoomFrom = config.zoom_from ?? 1.0;
  const zoomTo = config.zoom_to ?? 1.1;
  const currentZoom = interpolate(easeProgress, [0, 1], [zoomFrom, zoomTo]);

  const panDelta = config.pan_to ?? [0, 0];
  const centerLon = config.center[0] + panDelta[0] * easeProgress;
  const centerLat = config.center[1] + panDelta[1] * easeProgress;

  const empireLookup = useMemo(() => {
    const map = new Map<
      string,
      {
        color: string;
        opacity: number;
        border: string;
        delayMs: number;
        revealMode: EmpireRevealMode;
        revealDurationMs: number;
      }
    >();
    (config.empires ?? []).forEach((emp) => {
      emp.countries.forEach((c) => {
        map.set(c.toLowerCase(), {
          color: emp.color,
          opacity: emp.opacity ?? 0.68,
          border: emp.border_color ?? '#EBF5FF',
          delayMs: emp.delay_ms ?? 0,
          revealMode: emp.reveal_mode ?? (emp.delay_ms ? 'radial' : 'fade'),
          revealDurationMs: emp.reveal_duration_ms ?? 800,
        });
      });
    });
    return map;
  }, [config.empires]);

  const bufferCountrySet = useMemo(() => {
    const s = new Set<string>();
    (config.buffer_zones ?? []).forEach((bz) => {
      (bz.countries ?? []).forEach((c) => s.add(c.toLowerCase()));
    });
    return s;
  }, [config.buffer_zones]);

  const { countryPaths, projection, reliefBounds } = useMemo(() => {
    const proj = geoMercator()
      .center([centerLon, centerLat])
      .scale(baseScale * currentZoom)
      .translate([960, 540]);

    const pathGen = geoPath(proj);
    const paths: Array<{
      key: string;
      name: string;
      d: string;
      bounds: [[number, number], [number, number]];
    }> = [];
    countriesGeo.forEach((f, idx) => {
      const geoObj = f as unknown as GeoPermissibleObjects;
      const d = pathGen(geoObj);
      if (!d) return;
      const name = (f.properties?.name ?? '').toLowerCase();
      const bounds = pathGen.bounds(geoObj);
      paths.push({ key: `${f.id ?? idx}-${name}`, name, d, bounds });
    });

    // Exact Web Mercator bounding box aligned 1:1 with d3.geoMercator()
    const tl = proj([-180, 85.05112878]) ?? [0, 0];
    const br = proj([180, -85.05112878]) ?? [1920, 1080];
    const bounds = {
      x: tl[0],
      y: tl[1],
      w: Math.max(1, br[0] - tl[0]),
      h: Math.max(1, br[1] - tl[1]),
    };

    return { countryPaths: paths, projection: proj, reliefBounds: bounds };
  }, [baseScale, currentZoom, centerLon, centerLat]);

  const hatchOffset = (rawFrame * 1.15) % 24;
  const reliefHref = staticFile(
    config.relief_plate ?? 'maps/world_relief_mercator.jpg'
  );
  const worldWidth = 2 * Math.PI * baseScale * currentZoom;

  // Precompute active empire reveal clip geometry
  const empireReveals = countryPaths
    .map((c, idx) => {
      const emp = empireLookup.get(c.name);
      if (!emp) return null;
      const dFrame = Math.round((emp.delayMs / 1000) * fps);
      const durFrames = Math.max(6, Math.round((emp.revealDurationMs / 1000) * fps));
      const prog = interpolate(rawFrame, [dFrame, dFrame + durFrames], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      });
      const [[x0, y0], [x1, y1]] = c.bounds;
      const w = Math.max(1, x1 - x0);
      const h = Math.max(1, y1 - y0);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const maxR = Math.hypot(w, h) * 0.62;
      return {
        c,
        emp,
        prog,
        clipId: `emp-wipe-${id}-${idx}`,
        x0,
        y0,
        x1,
        y1,
        w,
        h,
        cx,
        cy,
        maxR,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  return (
    <AbsoluteFill
      style={{ backgroundColor: COLORS.oceanBase, overflow: 'hidden' }}
    >
      <svg
        viewBox="0 0 1920 1080"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        <defs>
          {/* Deep midnight navy ocean radial glow */}
          <radialGradient id={`ocean-${id}`} cx="50%" cy="46%" r="68%">
            <stop offset="0%" stopColor={COLORS.oceanGlow} stopOpacity="0.68" />
            <stop offset="55%" stopColor={COLORS.oceanBase} stopOpacity="0.96" />
            <stop offset="100%" stopColor="#060D17" stopOpacity="1" />
          </radialGradient>

          {/* Subtle graticule cartography grid */}
          <pattern
            id={`grid-${id}`}
            width="120"
            height="120"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 120 0 L 0 0 0 120"
              fill="none"
              stroke="rgba(88, 167, 224, 0.085)"
              strokeWidth="1"
            />
          </pattern>

          {/* Animated diagonal hatched disputed / buffer zone */}
          <pattern
            id={`hatch-${id}`}
            width="22"
            height="22"
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(45) translate(${hatchOffset.toFixed(1)}, 0)`}
          >
            <rect width="22" height="22" fill="rgba(217,155,28,0.18)" />
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="22"
              stroke={COLORS.focusGold}
              strokeWidth="6"
              strokeOpacity="0.68"
            />
          </pattern>

          {/* Soft radial sphere-of-influence gradients */}
          {(config.spheres ?? []).map((sp, idx) => (
            <radialGradient
              key={`sph-grad-${idx}`}
              id={`sphere-${id}-${idx}`}
              cx="50%"
              cy="50%"
              r="50%"
            >
              <stop offset="0%" stopColor={sp.color} stopOpacity={sp.opacity ?? 0.42} />
              <stop offset="52%" stopColor={sp.color} stopOpacity={(sp.opacity ?? 0.42) * 0.34} />
              <stop offset="100%" stopColor={sp.color} stopOpacity={0} />
            </radialGradient>
          ))}

          {/* Exact land-mass clip path so raster hillshade aligns 1:1 with coastlines */}
          <clipPath id={`land-clip-${id}`}>
            {countryPaths.map((c) => (
              <path key={`clip-${c.key}`} d={c.d} />
            ))}
          </clipPath>

          {/* Animated conquest/expansion wipe clip paths per active empire */}
          {empireReveals.map(({ emp, prog, clipId, x0, y0, x1, y1, w, h, cx, cy, maxR }) => {
            if (emp.revealMode === 'fade') return null;
            const pad = 20;
            if (emp.revealMode === 'radial') {
              return (
                <clipPath key={clipId} id={clipId}>
                  <circle cx={cx} cy={cy} r={(maxR * prog + (prog > 0 ? pad : 0)).toFixed(1)} />
                </clipPath>
              );
            }
            if (emp.revealMode === 'wipe_east') {
              return (
                <clipPath key={clipId} id={clipId}>
                  <rect x={x0 - pad} y={y0 - pad} width={Math.max(0, (w + pad * 2) * prog)} height={h + pad * 2} />
                </clipPath>
              );
            }
            if (emp.revealMode === 'wipe_west') {
              const curW = Math.max(0, (w + pad * 2) * prog);
              return (
                <clipPath key={clipId} id={clipId}>
                  <rect x={x1 + pad - curW} y={y0 - pad} width={curW} height={h + pad * 2} />
                </clipPath>
              );
            }
            if (emp.revealMode === 'wipe_north') {
              const curH = Math.max(0, (h + pad * 2) * prog);
              return (
                <clipPath key={clipId} id={clipId}>
                  <rect x={x0 - pad} y={y1 + pad - curH} width={w + pad * 2} height={curH} />
                </clipPath>
              );
            }
            // wipe_south
            return (
              <clipPath key={clipId} id={clipId}>
                <rect x={x0 - pad} y={y0 - pad} width={w + pad * 2} height={Math.max(0, (h + pad * 2) * prog)} />
              </clipPath>
            );
          })}

          {/* Diamond clip path for leader portrait pins */}
          {(config.leader_pins ?? []).map((_, idx) => (
            <clipPath key={`dclip-${idx}`} id={`diamond-${id}-${idx}`}>
              <polygon points="0,-34 34,0 0,34 -34,0" />
            </clipPath>
          ))}
        </defs>

        {/* Ocean Base + Radial Glow + Cartographic Grid */}
        <rect width="1920" height="1080" fill={`url(#ocean-${id})`} />
        <rect width="1920" height="1080" fill={`url(#grid-${id})`} />

        {/* Double-Glow Cyan Coastlines (#58A7E0 wide halos + #7CD4FF crisp inner edge) */}
        <g fill="none" strokeLinejoin="round">
          {countryPaths.map((c) => (
            <path
              key={`halo1-${c.key}`}
              d={c.d}
              stroke={COLORS.coastlineHalo}
              strokeWidth={16}
              strokeOpacity={0.14}
            />
          ))}
          {countryPaths.map((c) => (
            <path
              key={`halo2-${c.key}`}
              d={c.d}
              stroke={COLORS.coastlineHalo}
              strokeWidth={8}
              strokeOpacity={0.30}
            />
          ))}
          {countryPaths.map((c) => (
            <path
              key={`halo3-${c.key}`}
              d={c.d}
              stroke={COLORS.coastCyanInner}
              strokeWidth={2.5}
              strokeOpacity={0.86}
            />
          ))}
        </g>

        {/* Projected Shaded-Relief Raster Clipped to Land */}
        <g clipPath={`url(#land-clip-${id})`}>
          <rect width="1920" height="1080" fill={COLORS.terrainBase} />
          <image
            href={reliefHref}
            x={reliefBounds.x}
            y={reliefBounds.y}
            width={reliefBounds.w}
            height={reliefBounds.h}
            preserveAspectRatio="none"
          />

          {/* Empire Territory Fills with animated conquest wipe / radial expansion */}
          {empireReveals.map(({ c, emp, prog, clipId }) => {
            if (prog <= 0.005) return null;
            const useClip = emp.revealMode !== 'fade';
            const fillFade = useClip ? 1 : prog;
            return (
              <g
                key={`emp-fill-${c.key}`}
                clipPath={useClip ? `url(#${clipId})` : undefined}
              >
                <path
                  d={c.d}
                  fill={emp.color}
                  fillOpacity={0.44 * fillFade}
                  stroke="none"
                />
                <path
                  d={c.d}
                  fill={emp.color}
                  fillOpacity={emp.opacity * fillFade}
                  stroke="none"
                  style={{ mixBlendMode: 'multiply' }}
                />
              </g>
            );
          })}
        </g>

        {/* Soft Radial "Spheres of Influence" Glows */}
        {(config.spheres ?? []).map((sp, idx) => {
          const pt = projection([sp.lon, sp.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((sp.delay_ms ?? 350) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const pop = spring({
            frame: rawFrame - dFrame,
            fps,
            config: { damping: 16, stiffness: 120, mass: 0.9 },
          });
          const pulse = 1 + Math.sin(((rawFrame - dFrame) / fps) * 2.2) * 0.04;
          const r = (sp.radius_px ?? 180) * pop * pulse;
          return (
            <g key={`sphere-${idx}`} pointerEvents="none">
              <circle
                cx={pt[0]}
                cy={pt[1]}
                r={r}
                fill={`url(#sphere-${id}-${idx})`}
              />
              <circle
                cx={pt[0]}
                cy={pt[1]}
                r={r * 0.72}
                fill="none"
                stroke={sp.color}
                strokeWidth={1.6}
                strokeDasharray="8 8"
                strokeOpacity={0.36 * pop}
              />
              {sp.label && (
                <text
                  x={pt[0]}
                  y={pt[1] + r * 0.62}
                  textAnchor="middle"
                  fill={sp.color}
                  fontFamily={FONTS.mono}
                  fontSize={14}
                  letterSpacing="0.14em"
                  opacity={0.78 * pop}
                  style={{
                    paintOrder: 'stroke',
                    stroke: COLORS.oceanBase,
                    strokeWidth: 4,
                  }}
                >
                  {sp.label.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}

        {/* Subtle Dark Inland Borders on Unhighlighted Countries */}
        <g
          fill="none"
          stroke="rgba(16, 26, 36, 0.58)"
          strokeWidth={1.05}
          strokeLinejoin="round"
        >
          {countryPaths.map((c) => (
            <path key={`bdr-${c.key}`} d={c.d} />
          ))}
        </g>

        {/* Crisp Bright Borders Around Active Empires (matched to wipe clip) */}
        <g fill="none" strokeLinejoin="round">
          {empireReveals.map(({ c, emp, prog, clipId }) => {
            if (prog <= 0.01) return null;
            const useClip = emp.revealMode !== 'fade';
            return (
              <path
                key={`emp-bdr-${c.key}`}
                d={c.d}
                clipPath={useClip ? `url(#${clipId})` : undefined}
                stroke={emp.border}
                strokeWidth={2.5}
                strokeOpacity={0.92 * Math.min(1, prog * 1.4)}
              />
            );
          })}
        </g>

        {/* Hatched Disputed / Buffer Zones (country-based) */}
        <g>
          {countryPaths.map((c) => {
            if (!bufferCountrySet.has(c.name)) return null;
            return (
              <path
                key={`buf-c-${c.key}`}
                d={c.d}
                fill={`url(#hatch-${id})`}
                fillOpacity={0.8}
                stroke={COLORS.focusGold}
                strokeWidth={2.5}
                strokeDasharray="10 6"
              />
            );
          })}
        </g>

        {/* Hatched Disputed / Buffer Zones (custom polygons) */}
        {(config.buffer_zones ?? []).map((bz, idx) => {
          if (!bz.polygon) return null;
          const d = buildPolygonPath(bz.polygon, projection);
          if (!d) return null;
          const dFrame = Math.round(((bz.delay_ms ?? 200) / 1000) * fps);
          const fade = interpolate(rawFrame, [dFrame, dFrame + 14], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <path
              key={`buf-p-${idx}`}
              d={d}
              fill={`url(#hatch-${id})`}
              fillOpacity={(bz.opacity ?? 0.65) * fade}
              stroke={bz.color ?? COLORS.focusGold}
              strokeWidth={2.5}
              strokeDasharray="10 6"
              strokeOpacity={0.9 * fade}
            />
          );
        })}

        {/* Animated Bright Cyan Rivers */}
        {(config.rivers ?? []).map((river, idx) => {
          const d = buildProjectedCurve(river.points, projection, 0.14, worldWidth);
          if (!d) return null;
          const delayFrames = Math.round(((river.delay_ms ?? 150) / 1000) * fps);
          const progress = interpolate(
            rawFrame,
            [delayFrames, delayFrames + Math.round(fps * 1.1)],
            [0, 1],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }
          );
          const evolved = evolvePath(progress, d);
          return (
            <g key={`river-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={river.color ?? COLORS.riverCyan}
                strokeWidth={(river.width ?? 4.2) + 6}
                strokeOpacity={0.3}
                strokeLinecap="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
              <path
                d={d}
                fill="none"
                stroke={river.color ?? COLORS.riverCyan}
                strokeWidth={river.width ?? 4.2}
                strokeLinecap="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
            </g>
          );
        })}

        {/* Dashed Coastal Blockade Arcs */}
        {(config.blockades ?? []).map((bk, idx) => {
          const d = buildProjectedCurve(bk.points, projection, 0.24, worldWidth);
          if (!d) return null;
          const delayFrames = Math.round(((bk.delay_ms ?? 300) / 1000) * fps);
          const op = interpolate(rawFrame, [delayFrames, delayFrames + 12], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const dashShift = -(rawFrame * 1.8);
          return (
            <g key={`blk-${idx}`} opacity={op}>
              <path
                d={d}
                fill="none"
                stroke={bk.color ?? COLORS.crimson}
                strokeWidth={10}
                strokeOpacity={0.24}
                strokeDasharray="16 12"
                strokeDashoffset={dashShift}
                strokeLinecap="round"
              />
              <path
                d={d}
                fill="none"
                stroke={bk.color ?? COLORS.crimson}
                strokeWidth={5}
                strokeDasharray="16 12"
                strokeDashoffset={dashShift}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Curved Bezier Campaign Arrows (0.7s ease-out draw) */}
        {(config.arrows ?? []).map((arrow, idx) => {
          const d = buildProjectedCurve(
            arrow.points,
            projection,
            arrow.curve_bend ?? 0.24,
            worldWidth
          );
          if (!d) return null;
          const delayFrames = Math.round(((arrow.delay_ms ?? 250) / 1000) * fps);
          const progress = interpolate(
            rawFrame,
            [delayFrames, delayFrames + Math.round(fps * 0.7)],
            [0, 1],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }
          );
          if (progress <= 0.01) return null;
          const evolved = evolvePath(progress, d);
          const totalLen = getLength(d);
          const tip = getPointAtLength(d, Math.max(0.01, totalLen * progress));
          const mid = getPointAtLength(d, Math.max(0.01, totalLen * 0.52));
          const tan = getTangentAtLength(d, Math.max(0.01, totalLen * progress));
          const angle = tan ? (Math.atan2(tan.y, tan.x) * 180) / Math.PI : 0;
          const color = arrow.color ?? COLORS.crimson;
          const [lox, loy] = arrow.label_offset ?? [0, -28];

          return (
            <g key={`arr-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={arrow.stroke_color ?? COLORS.white}
                strokeWidth={10.5}
                strokeLinecap="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
                opacity={0.86}
              />
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={6}
                strokeLinecap="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
              {tip && (
                <polygon
                  points="-22,-13 9,0 -22,13"
                  fill={color}
                  stroke={COLORS.white}
                  strokeWidth={2}
                  transform={`translate(${tip.x.toFixed(1)}, ${tip.y.toFixed(1)}) rotate(${angle.toFixed(1)})`}
                />
              )}
              {arrow.label && mid && progress > 0.65 && (() => {
                const halfW = arrow.label.length * 6.8;
                const [alx, aly] = clampLabelPos(mid.x + lox, mid.y + loy, halfW);
                return (
                  <text
                    x={alx}
                    y={aly}
                    textAnchor="middle"
                    fill={COLORS.parchment}
                    fontFamily={FONTS.ui}
                    fontWeight={700}
                    fontSize={19}
                    letterSpacing="0.11em"
                    style={{
                      paintOrder: 'stroke',
                      stroke: COLORS.oceanBase,
                      strokeWidth: 6,
                      opacity: interpolate(progress, [0.65, 1], [0, 1]),
                    }}
                  >
                    {arrow.label.toUpperCase()}
                  </text>
                );
              })()}
            </g>
          );
        })}

        {/* Moving Illustrated Miniature Ship / Unit Sprites along Waypoint Curves */}
        {(config.ships ?? []).map((ship, idx) => {
          const d = buildProjectedCurve(ship.points, projection, 0.14, worldWidth);
          if (!d) return null;
          const delayFrames = Math.round(((ship.delay_ms ?? 200) / 1000) * fps);
          const progress = interpolate(
            rawFrame,
            [delayFrames, Math.max(delayFrames + 30, durationInFrames - 10)],
            [0, 1],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
          );
          if (rawFrame < delayFrames) return null;
          const len = getLength(d);
          const pt = getPointAtLength(d, Math.max(0.01, len * progress));
          const tan = getTangentAtLength(d, Math.max(0.01, len * progress));
          if (!pt) return null;

          const wakeEvolved = evolvePath(progress, d);
          const useIllustrated = ship.sprite !== 'vector';
          const spriteHref = staticFile(ship.sprite ?? 'props/gunboat.png');
          const sz = ship.size ?? 102;
          const flipX = tan && tan.x < 0 ? -1 : 1;
          const bobY = Math.sin((rawFrame / fps) * 4.2 + idx) * 2.5;

          return (
            <g key={`ship-${idx}`}>
              {/* Soft dashed wake trail strictly behind moving ship */}
              <path
                d={d}
                fill="none"
                stroke="rgba(220, 240, 255, 0.58)"
                strokeWidth={3.0}
                strokeLinecap="round"
                strokeDasharray={wakeEvolved.strokeDasharray}
                strokeDashoffset={wakeEvolved.strokeDashoffset}
                opacity={interpolate(progress, [0, 0.1], [0, 0.72], {
                  extrapolateRight: 'clamp',
                })}
              />
              <g
                transform={`translate(${pt.x.toFixed(1)}, ${(pt.y + bobY).toFixed(1)})`}
              >
                {useIllustrated ? (
                  <g transform={`scale(${flipX}, 1)`}>
                    <ellipse
                      cx={0}
                      cy={12}
                      rx={sz * 0.36}
                      ry={7}
                      fill="rgba(6, 13, 23, 0.45)"
                    />
                    <image
                      href={spriteHref}
                      x={-sz / 2}
                      y={-sz * 0.62}
                      width={sz}
                      height={sz}
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>
                ) : (
                  <>
                    <ellipse cx={-18} cy={6} rx={12} ry={3} fill="rgba(255,255,255,0.45)" />
                    <polygon
                      points="-18,0 20,0 14,9 -14,9"
                      fill="#222C3A"
                      stroke={COLORS.white}
                      strokeWidth={1.6}
                    />
                    <rect x={-9} y={-7} width={16} height={7} fill={COLORS.parchment} />
                    <rect x={-6} y={-15} width={4} height={8} fill={COLORS.crimson} />
                    <rect x={1} y={-14} width={4} height={7} fill={COLORS.crimson} />
                  </>
                )}
              </g>
            </g>
          );
        })}

        {/* Tilted Translucent Uppercase Territory Labels (clamped safely inside viewport) */}
        {(config.empires ?? []).map((emp, idx) => {
          if (!emp.label || !emp.label_pos) return null;
          const pt = projection(emp.label_pos);
          if (!pt) return null;
          if (pt[0] < -260 || pt[0] > 2180 || pt[1] < -140 || pt[1] > 1220) {
            return null;
          }
          const estHalfW = emp.label.length * 10.5;
          const [lx, ly] = clampLabelPos(pt[0], pt[1], estHalfW, 24);
          const dFrame = Math.round(((emp.delay_ms ?? 0) / 1000) * fps);
          const lblOp = interpolate(rawFrame, [dFrame + 4, dFrame + 18], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <text
              key={`lbl-${idx}`}
              x={lx}
              y={ly}
              textAnchor="middle"
              fill="rgba(247, 240, 226, 0.94)"
              fontFamily={FONTS.display}
              fontWeight={700}
              fontSize={25}
              letterSpacing="0.18em"
              opacity={lblOp}
              transform={`rotate(${emp.label_angle ?? -6}, ${lx}, ${ly})`}
              style={{
                paintOrder: 'stroke',
                stroke: 'rgba(13, 25, 43, 0.94)',
                strokeWidth: 6.5,
              }}
            >
              {emp.label.toUpperCase()}
            </text>
          );
        })}

        {/* Pulsing Concentric White Radar Pings (respects delay_ms + clamps inside safe margins) */}
        {(config.radar_pings ?? []).map((ping, idx) => {
          const pt = projection([ping.lon, ping.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((ping.delay_ms ?? 0) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const fadeOp = interpolate(rawFrame, [dFrame, dFrame + 6], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const color = ping.color ?? COLORS.white;
          const localF = Math.max(0, rawFrame - dFrame);
          const cycleA = ((localF + idx * 11) % 45) / 45;
          const cycleB = ((localF + idx * 11 + 22) % 45) / 45;
          let [lox, loy] = ping.label_offset ?? [16, 7];
          const labelW = (ping.label?.length ?? 0) * 13;
          const anchorEnd = lox < 0;
          const absRight = anchorEnd ? pt[0] + lox : pt[0] + lox + labelW;
          const absLeft = anchorEnd ? pt[0] + lox - labelW : pt[0] + lox;
          if (absRight > 1876) lox -= absRight - 1876;
          if (absLeft < 44) lox += 44 - absLeft;
          const absY = pt[1] + loy;
          if (absY < 118) loy += 118 - absY;
          if (absY > 970) loy -= absY - 970;
          // Clear bottom-right 220x100px YouTube corner
          if (pt[0] + lox > 1670 && pt[1] + loy > 945) {
            loy = -Math.max(26, Math.abs(loy));
          }

          return (
            <g
              key={`ping-${idx}`}
              opacity={fadeOp}
              transform={`translate(${pt[0].toFixed(1)}, ${pt[1].toFixed(1)})`}
            >
              <circle
                r={interpolate(cycleA, [0, 1], [8, 54])}
                fill="none"
                stroke={color}
                strokeWidth={2.5}
                opacity={interpolate(cycleA, [0, 1], [0.9, 0])}
              />
              <circle
                r={interpolate(cycleB, [0, 1], [8, 54])}
                fill="none"
                stroke={color}
                strokeWidth={2}
                opacity={interpolate(cycleB, [0, 1], [0.75, 0])}
              />
              <circle
                r={7}
                fill={COLORS.crimson}
                stroke={COLORS.white}
                strokeWidth={2.5}
              />
              {ping.label && (
                <text
                  x={lox}
                  y={loy}
                  textAnchor={anchorEnd ? 'end' : 'start'}
                  fill={COLORS.white}
                  fontFamily={FONTS.ui}
                  fontWeight={700}
                  fontSize={20}
                  letterSpacing="0.06em"
                  style={{
                    paintOrder: 'stroke',
                    stroke: COLORS.oceanBase,
                    strokeWidth: 6,
                  }}
                >
                  {ping.label.toUpperCase()}
                </text>
              )}
            </g>
          );
        })}

        {/* Spring-Pop Flag Poles */}
        {(config.flag_poles ?? []).map((fp, idx) => {
          const pt = projection([fp.lon, fp.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((fp.delay_ms ?? 350) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const pop = spring({
            frame: rawFrame - dFrame,
            fps,
            config: { damping: 12, stiffness: 200 },
          });
          return (
            <g
              key={`flag-${idx}`}
              transform={`translate(${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}) scale(${pop.toFixed(3)})`}
            >
              <line x1={0} y1={0} x2={0} y2={-46} stroke={COLORS.parchment} strokeWidth={3} />
              <circle cx={0} cy={-48} r={4} fill={COLORS.brass} />
              <polygon
                points="0,-44 32,-37 0,-26"
                fill={fp.color ?? COLORS.crimson}
                stroke={fp.secondary_color ?? COLORS.white}
                strokeWidth={1.5}
              />
              {fp.label && (() => {
                const [flx, fly] = clampLabelPos(pt[0], pt[1] + 22, fp.label.length * 5.2);
                return (
                  <text
                    x={flx - pt[0]}
                    y={fly - pt[1]}
                    textAnchor="middle"
                    fill={COLORS.white}
                    fontFamily={FONTS.mono}
                    fontSize={15}
                    style={{
                      paintOrder: 'stroke',
                      stroke: COLORS.oceanBase,
                      strokeWidth: 4,
                    }}
                  >
                    {fp.label}
                  </text>
                );
              })()}
            </g>
          );
        })}

        {/* Brass-Framed Diamond Leader Portrait Pins (sharp archival dark-linen nameplate, ZERO white rounded pill) */}
        {(config.leader_pins ?? []).map((pin, idx) => {
          const pt = projection([pin.lon, pin.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((pin.delay_ms ?? 300) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const pop = spring({
            frame: rawFrame - dFrame,
            fps,
            config: { damping: 13, stiffness: 190, mass: 0.7 },
          });
          const [rawPx, rawPy] = pin.pin_offset ?? [0, -78];
          const [clampedPinX, clampedPinY] = clampLabelPos(
            pt[0] + rawPx,
            pt[1] + rawPy,
            78,
            68
          );
          const px = clampedPinX - pt[0];
          const py = clampedPinY - pt[1];

          return (
            <g
              key={`pin-${idx}`}
              transform={`translate(${pt[0].toFixed(1)}, ${pt[1].toFixed(1)})`}
            >
              <g transform={`scale(${pop.toFixed(3)})`}>
                <line
                  x1={0}
                  y1={0}
                  x2={px}
                  y2={py + 36}
                  stroke={COLORS.brass}
                  strokeWidth={2.8}
                />
                <circle
                  cx={0}
                  cy={0}
                  r={5.5}
                  fill={COLORS.brass}
                  stroke={COLORS.white}
                  strokeWidth={1.5}
                />
                <g transform={`translate(${px}, ${py})`}>
                  <polygon
                    points="0,-42 42,0 0,42 -42,0"
                    fill="none"
                    stroke={COLORS.brass}
                    strokeWidth={2}
                    opacity={0.7}
                  />
                  <polygon
                    points="0,-38 38,0 0,38 -38,0"
                    fill={COLORS.stampCharcoal}
                    stroke={COLORS.brass}
                    strokeWidth={3.5}
                  />
                  {pin.portrait ? (
                    <image
                      href={staticFile(pin.portrait)}
                      x={-36}
                      y={-36}
                      width={72}
                      height={72}
                      preserveAspectRatio="xMidYMid slice"
                      clipPath={`url(#diamond-${id}-${idx})`}
                    />
                  ) : (
                    <polygon
                      points="0,-32 32,0 0,32 -32,0"
                      fill={pin.flag_color ?? COLORS.focusGold}
                    />
                  )}
                  {/* Sharp archival dark-charcoal nameplate with brass border (>=14px V3 rule) */}
                  <rect
                    x={-72}
                    y={44}
                    width={144}
                    height={26}
                    rx={0}
                    fill={COLORS.stampCharcoal}
                    stroke={COLORS.brass}
                    strokeWidth={1.4}
                  />
                  <text
                    x={0}
                    y={62}
                    textAnchor="middle"
                    fill={COLORS.parchment}
                    fontFamily={FONTS.mono}
                    fontWeight={700}
                    fontSize={14}
                    letterSpacing="0.1em"
                  >
                    {pin.name.toUpperCase()}
                  </text>
                </g>
              </g>
            </g>
          );
        })}

        {/* Bold Crimson X Cancel Stamps */}
        {(config.cancel_stamps ?? []).map((cs, idx) => {
          const pt = projection([cs.lon, cs.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((cs.delay_ms ?? 600) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const slam = spring({
            frame: rawFrame - dFrame,
            fps,
            config: { damping: 11, stiffness: 250, mass: 0.6 },
          });
          const s = (cs.size ?? 44) * interpolate(slam, [0, 0.55, 1], [1.6, 0.94, 1]);
          return (
            <g
              key={`cancel-${idx}`}
              transform={`translate(${pt[0].toFixed(1)}, ${pt[1].toFixed(1)}) rotate(-6)`}
            >
              <line x1={-s} y1={-s} x2={s} y2={s} stroke={COLORS.parchment} strokeWidth={16} strokeLinecap="round" opacity={0.84} />
              <line x1={s} y1={-s} x2={-s} y2={s} stroke={COLORS.parchment} strokeWidth={16} strokeLinecap="round" opacity={0.84} />
              <line x1={-s} y1={-s} x2={s} y2={s} stroke={COLORS.crimson} strokeWidth={11} strokeLinecap="round" />
              <line x1={s} y1={-s} x2={-s} y2={s} stroke={COLORS.crimson} strokeWidth={11} strokeLinecap="round" />
            </g>
          );
        })}
      </svg>

      {/* Subtle atmospheric edge vignette */}
      <AbsoluteFill
        style={{
          pointerEvents: 'none',
          background:
            'radial-gradient(ellipse at center, rgba(13,25,43,0) 54%, rgba(6,13,23,0.74) 100%)',
        }}
      />

      {/* Editorial cartographic region caption (NO dark box, clean tick + shadowed text) */}
      {config.region_label && (
        <div
          style={{
            position: 'absolute',
            left: 96,
            bottom: 58,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            zIndex: 18,
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              width: 3,
              height: 20,
              backgroundColor: COLORS.brass,
              boxShadow: '0 2px 6px rgba(0,0,0,0.75)',
            }}
          />
          <div
            style={{
              fontFamily: FONTS.mono,
              fontSize: 17,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: 'rgba(247, 240, 226, 0.9)',
              textShadow:
                '0 2px 10px rgba(0, 0, 0, 0.9), 0 1px 3px rgba(0, 0, 0, 0.95)',
            }}
          >
            {config.region_label}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
