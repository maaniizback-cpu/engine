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
import { COLORS, FONTS, SPRING_V31 } from '../styles/theme';
import { EmpireFill, EmpireRevealMode, MapSceneConfig } from '../types';

interface AnimatedMapSceneProps {
  id: string;
  config: MapSceneConfig;
  durationInFrames: number;
  /** Optional static camera freeze when used blurred behind RobHostOverlay */
  freezeProgress?: number;
  /** Suppress internal bottom-left region footer when hoisted into MainDoc HUD */
  hideRegionLabel?: boolean;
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

function unwrapProjectedPoints(
  points: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null,
  worldWidth?: number
): [number, number][] | null {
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
  return projected;
}

/** Smooth Catmull-Rom cubic Bezier spline passing exactly through every [lon, lat] waypoint */
function buildCatmullRomPath(
  points: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null,
  tension = 0.35,
  worldWidth?: number
): string | null {
  const projected = unwrapProjectedPoints(points, projection, worldWidth);
  if (!projected) return null;
  if (projected.length === 2) {
    return `M ${projected[0][0].toFixed(1)} ${projected[0][1].toFixed(1)} L ${projected[1][0].toFixed(1)} ${projected[1][1].toFixed(1)}`;
  }

  let d = `M ${projected[0][0].toFixed(1)} ${projected[0][1].toFixed(1)}`;
  const t = tension;
  for (let i = 0; i < projected.length - 1; i++) {
    const p0 = i > 0 ? projected[i - 1] : projected[i];
    const p1 = projected[i];
    const p2 = projected[i + 1];
    const p3 = i + 2 < projected.length ? projected[i + 2] : p2;
    const cp1x = p1[0] + ((p2[0] - p0[0]) * t) / 3;
    const cp1y = p1[1] + ((p2[1] - p0[1]) * t) / 3;
    const cp2x = p2[0] - ((p3[0] - p1[0]) * t) / 3;
    const cp2y = p2[1] - ((p3[1] - p1[1]) * t) / 3;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

function buildProjectedCurve(
  points: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null,
  curveBend = 0.24,
  worldWidth?: number
): string | null {
  const projected = unwrapProjectedPoints(points, projection, worldWidth);
  if (!projected) return null;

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

function computePolygonBounds(
  ring: [number, number][],
  projection: (lonLat: [number, number]) => [number, number] | null
): { d: string; bounds: [[number, number], [number, number]] } | null {
  const pts = ring
    .map((pt) => projection(pt))
    .filter((p): p is [number, number] => p !== null);
  if (pts.length < 3) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  const d =
    `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
    pts
      .slice(1)
      .map((p) => `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
      .join(' ') +
    ' Z';
  return { d, bounds: [[x0, y0], [x1, y1]] };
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
  hideRegionLabel,
}) => {
  const rawFrame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Constant-velocity continuous camera drift (zero dead-static start/end plateaus on long maps)
  const linearProgress =
    typeof freezeProgress === 'number'
      ? freezeProgress
      : interpolate(rawFrame, [0, Math.max(2, durationInFrames - 1)], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  const baseScale = config.scale ?? 1800;
  const zoomFrom = config.zoom_from ?? 1.0;
  const rawZoomTo = config.zoom_to ?? 1.055;
  const panDelta = config.pan_to ?? [0, 0];
  // Enforce per-second minimum continuous drift on EVERY AnimatedMapScene (> 15 frames)
  const durSec = durationInFrames / Math.max(1, fps);
  const minZoomDelta = Math.max(0.045, Math.min(0.22, durSec * 0.0045));
  const zoomDir = rawZoomTo < zoomFrom ? -1 : 1;
  const hasKeyframes = Boolean(
    config.camera_keyframes && config.camera_keyframes.length >= 2
  );
  const zoomTo =
    typeof freezeProgress !== 'number' &&
    !hasKeyframes &&
    durationInFrames > 15 &&
    Math.abs(rawZoomTo - zoomFrom) < minZoomDelta
      ? zoomFrom + zoomDir * minZoomDelta
      : rawZoomTo;

  let currentZoom = interpolate(linearProgress, [0, 1], [zoomFrom, zoomTo]);
  let effectiveScale = baseScale * currentZoom;
  let centerLon = config.center[0] + panDelta[0] * linearProgress;
  let centerLat = config.center[1] + panDelta[1] * linearProgress;

  if (
    typeof freezeProgress !== 'number' &&
    config.camera_keyframes &&
    config.camera_keyframes.length >= 2
  ) {
    const kfs = [...config.camera_keyframes].sort((a, b) => a.at_ms - b.at_ms);
    const localMs = (rawFrame / Math.max(1, fps)) * 1000;
    if (localMs <= kfs[0].at_ms) {
      centerLon = kfs[0].center[0];
      centerLat = kfs[0].center[1];
      effectiveScale = (kfs[0].scale ?? baseScale) * (kfs[0].zoom ?? 1.0);
    } else if (localMs >= kfs[kfs.length - 1].at_ms) {
      const lastKf = kfs[kfs.length - 1];
      centerLon = lastKf.center[0];
      centerLat = lastKf.center[1];
      effectiveScale = (lastKf.scale ?? baseScale) * (lastKf.zoom ?? 1.0);
    } else {
      for (let i = 0; i < kfs.length - 1; i++) {
        const a = kfs[i];
        const b = kfs[i + 1];
        if (localMs >= a.at_ms && localMs <= b.at_ms) {
          const linT = interpolate(localMs, [a.at_ms, Math.max(a.at_ms + 1, b.at_ms)], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          // Blend 75% linear + 25% sine so keyframed moves ease softly without stalling at endpoints
          const t = 0.75 * linT + 0.25 * Easing.inOut(Easing.sin)(linT);
          centerLon = interpolate(t, [0, 1], [a.center[0], b.center[0]]);
          centerLat = interpolate(t, [0, 1], [a.center[1], b.center[1]]);
          const sA = (a.scale ?? baseScale) * (a.zoom ?? 1.0);
          const sB = (b.scale ?? baseScale) * (b.zoom ?? 1.0);
          effectiveScale = interpolate(t, [0, 1], [sA, sB]);
          break;
        }
      }
    }
    // Continuous subtle micro-drift across keyframed maps so the final 3-6s never freeze
    effectiveScale *= 1 + 0.025 * linearProgress;
    currentZoom = effectiveScale / Math.max(1, baseScale);
  }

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
        excludeAlaska: boolean;
      }
    >();
    (config.empires ?? []).forEach((emp: EmpireFill) => {
      const dMs = emp.reveal_ms ?? emp.delay_ms ?? 0;
      emp.countries.forEach((c) => {
        map.set(c.toLowerCase(), {
          color: emp.color,
          opacity: emp.opacity ?? 0.68,
          border: emp.border_color ?? '#EBF5FF',
          delayMs: dMs,
          revealMode: emp.reveal_mode ?? (dMs > 0 ? 'radial' : 'fade'),
          revealDurationMs: emp.reveal_duration_ms ?? 800,
          excludeAlaska: Boolean(emp.exclude_alaska),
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

  const { countryPaths, contiguousUsPath, projection, reliefBounds } = useMemo(() => {
    const proj = geoMercator()
      .center([centerLon, centerLat])
      .scale(effectiveScale)
      .translate([960, 540]);

    const pathGen = geoPath(proj);
    const paths: Array<{
      key: string;
      name: string;
      d: string;
      bounds: [[number, number], [number, number]];
    }> = [];
    let lower48: {
      d: string;
      bounds: [[number, number], [number, number]];
    } | null = null;
    countriesGeo.forEach((f, idx) => {
      const geoObj = f as unknown as GeoPermissibleObjects;
      const d = pathGen(geoObj);
      if (!d) return;
      const name = (f.properties?.name ?? '').toLowerCase();
      const bounds = pathGen.bounds(geoObj);
      paths.push({ key: `${f.id ?? idx}-${name}`, name, d, bounds });
    });
    const usFeat = countriesGeo.find(
      (f) => (f.properties?.name ?? '').toLowerCase() === 'united states of america'
    );
    if (usFeat && usFeat.geometry.type === 'MultiPolygon') {
      const kept = usFeat.geometry.coordinates.filter((poly) => {
        const first = poly?.[0]?.[0];
        if (!first) return false;
        const [lon, lat] = first;
        return lon > -130 && lat < 50 && lat > 24;
      });
      if (kept.length > 0) {
        const filteredFeature = {
          type: 'Feature',
          properties: usFeat.properties,
          geometry: { type: 'MultiPolygon', coordinates: kept },
        } as unknown as GeoPermissibleObjects;
        const fd = pathGen(filteredFeature);
        if (fd) {
          lower48 = { d: fd, bounds: pathGen.bounds(filteredFeature) };
        }
      }
    }

    // Exact Web Mercator bounding box aligned 1:1 with d3.geoMercator()
    const tl = proj([-180, 85.05112878]) ?? [0, 0];
    const br = proj([180, -85.05112878]) ?? [1920, 1080];
    const bounds = {
      x: tl[0],
      y: tl[1],
      w: Math.max(1, br[0] - tl[0]),
      h: Math.max(1, br[1] - tl[1]),
    };

    return { countryPaths: paths, contiguousUsPath: lower48, projection: proj, reliefBounds: bounds };
  }, [effectiveScale, centerLon, centerLat]);

  const hatchOffset = (rawFrame * 1.15) % 24;
  const reliefHref = staticFile(
    config.relief_plate ?? 'maps/world_relief_mercator.jpg'
  );
  const worldWidth = 2 * Math.PI * effectiveScale;

  // Precompute active empire reveal clip geometry (both Natural Earth countries and custom land-clipped polygons)
  const empireReveals = [
    ...countryPaths
      .map((rawC, idx) => {
        const emp = empireLookup.get(rawC.name);
        if (!emp) return null;
        const c =
          emp.excludeAlaska && rawC.name === 'united states of america' && contiguousUsPath
            ? { ...rawC, d: contiguousUsPath.d, bounds: contiguousUsPath.bounds }
            : rawC;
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
          cx: (x0 + x1) / 2,
          cy: (y0 + y1) / 2,
          maxR: Math.hypot(w, h) * 0.62,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null),
    ...(config.empires ?? []).flatMap((empDef, eIdx) => {
      const rings: [number, number][][] = [
        ...(empDef.polygon ? [empDef.polygon] : []),
        ...(empDef.polygons ?? []),
      ];
      if (rings.length === 0) return [];
      const dMs = empDef.reveal_ms ?? empDef.delay_ms ?? 0;
      const revealMode: EmpireRevealMode =
        empDef.reveal_mode ?? (dMs > 0 ? 'radial' : 'fade');
      const durMs = empDef.reveal_duration_ms ?? 800;
      const dFrame = Math.round((dMs / 1000) * fps);
      const durFrames = Math.max(6, Math.round((durMs / 1000) * fps));
      const prog = interpolate(rawFrame, [dFrame, dFrame + durFrames], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
        easing: Easing.out(Easing.cubic),
      });
      return rings
        .map((ring, rIdx) => {
          const poly = computePolygonBounds(ring, projection);
          if (!poly) return null;
          const [[x0, y0], [x1, y1]] = poly.bounds;
          const w = Math.max(1, x1 - x0);
          const h = Math.max(1, y1 - y0);
          return {
            c: { key: `poly-${eIdx}-${rIdx}`, name: empDef.name.toLowerCase(), d: poly.d, bounds: poly.bounds },
            emp: {
              color: empDef.color,
              opacity: empDef.opacity ?? 0.68,
              border: empDef.border_color ?? '#EBF5FF',
              delayMs: dMs,
              revealMode,
              revealDurationMs: durMs,
            },
            prog,
            clipId: `emp-poly-${id}-${eIdx}-${rIdx}`,
            x0,
            y0,
            x1,
            y1,
            w,
            h,
            cx: (x0 + x1) / 2,
            cy: (y0 + y1) / 2,
            maxR: Math.hypot(w, h) * 0.62,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }),
  ];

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

          {/* Progressive strokeDashoffset reveal masks for dashed blockades / SOSUS lines */}
          {(config.blockades ?? []).map((bk, idx) => {
            const d =
              bk.points.length >= 4
                ? buildCatmullRomPath(bk.points, projection, 0.35, worldWidth)
                : buildProjectedCurve(bk.points, projection, 0.24, worldWidth);
            if (!d) return null;
            const dMs = bk.reveal_ms ?? bk.delay_ms ?? 300;
            const drawMs = bk.draw_duration_ms ?? 1000;
            const dFrame = Math.round((dMs / 1000) * fps);
            const prog = interpolate(
              rawFrame,
              [dFrame, dFrame + Math.max(6, Math.round((drawMs / 1000) * fps))],
              [0, 1],
              {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.out(Easing.cubic),
              }
            );
            const ev = evolvePath(prog, d);
            return (
              <mask key={`bkmask-${idx}`} id={`blk-mask-${id}-${idx}`}>
                <path
                  d={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={22}
                  strokeLinecap="round"
                  strokeDasharray={ev.strokeDasharray}
                  strokeDashoffset={ev.strokeDashoffset}
                />
              </mask>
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
              {/* Subtle soft radial glow only — dashed circle ring removed per V4 style lock */}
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

        {/* Crisp Bright Borders Around Active Empires (matched to wipe clip & land-clipped for custom polygons) */}
        <g fill="none" strokeLinejoin="round" clipPath={`url(#land-clip-${id})`}>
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

        {/* Animated Bright Cyan Meandering Rivers (Catmull-Rom splines, strokeDashoffset draw-on) */}
        {(config.rivers ?? []).map((river, idx) => {
          const d =
            river.points.length >= 3
              ? buildCatmullRomPath(river.points, projection, 0.38, worldWidth)
              : buildProjectedCurve(river.points, projection, 0.14, worldWidth);
          if (!d) return null;
          const dMs = river.reveal_ms ?? river.delay_ms ?? 150;
          const drawMs = river.draw_duration_ms ?? 1000;
          const delayFrames = Math.round((dMs / 1000) * fps);
          const drawFrames = Math.max(6, Math.round((drawMs / 1000) * fps));
          const progress = interpolate(
            rawFrame,
            [delayFrames, delayFrames + drawFrames],
            [0, 1],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }
          );
          if (progress <= 0.005) return null;
          const evolved = evolvePath(progress, d);
          const coreW = river.width ?? 3.8;
          const labelDelay = delayFrames + Math.round(drawFrames * 0.5);
          const labelPop = spring({
            frame: Math.max(0, rawFrame - labelDelay),
            fps,
            config: SPRING_V31,
          });
          const labelAnchor = (() => {
            if (!river.label || rawFrame < labelDelay) return null;
            if (river.label_pos) return projection(river.label_pos);
            const len = getLength(d);
            const mp = getPointAtLength(d, Math.max(0.01, len * 0.5));
            return mp ? [mp.x, mp.y] : null;
          })();
          const [rlox, rloy] = river.label_offset ?? [0, -14];
          return (
            <g key={`river-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={river.color ?? COLORS.riverCyan}
                strokeWidth={coreW + 5}
                strokeOpacity={0.24}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
              <path
                d={d}
                fill="none"
                stroke={river.color ?? COLORS.riverCyan}
                strokeWidth={coreW}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
              <path
                d={d}
                fill="none"
                stroke="#BCEBFF"
                strokeWidth={Math.max(1.1, coreW * 0.42)}
                strokeOpacity={0.72}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={evolved.strokeDasharray}
                strokeDashoffset={evolved.strokeDashoffset}
              />
              {river.label && labelAnchor && (() => {
                const fs = 15;
                const estW = Math.max(88, river.label.length * (fs * 0.72) + 24);
                const estH = 26;
                const [rlx, rly] = clampLabelPos(
                  labelAnchor[0] + rlox,
                  labelAnchor[1] + rloy,
                  estW / 2
                );
                const lOp = interpolate(rawFrame, [labelDelay, labelDelay + 8], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                });
                const lTy = interpolate(labelPop, [0, 1], [6, 0]);
                const dx = rlx - labelAnchor[0];
                const dy = rly + lTy - labelAnchor[1];
                const dist = Math.hypot(dx, dy);
                return (
                  <g opacity={lOp}>
                    {dist > 14 && (
                      <>
                        <line
                          x1={labelAnchor[0]}
                          y1={labelAnchor[1]}
                          x2={rlx}
                          y2={rly + lTy}
                          stroke="rgba(188, 235, 255, 0.85)"
                          strokeWidth={1.8}
                        />
                        <circle
                          cx={labelAnchor[0]}
                          cy={labelAnchor[1]}
                          r={4}
                          fill="#BCEBFF"
                          stroke={COLORS.oceanBase}
                          strokeWidth={1.5}
                        />
                      </>
                    )}
                    <rect
                      x={rlx - estW / 2}
                      y={rly + lTy - estH / 2}
                      width={estW}
                      height={estH}
                      rx={4}
                      fill="rgba(10, 20, 36, 0.90)"
                      stroke="rgba(124, 212, 255, 0.62)"
                      strokeWidth={1.2}
                    />
                    <text
                      x={rlx}
                      y={rly + lTy + 5}
                      textAnchor="middle"
                      fill="#E8F7FF"
                      fontFamily={FONTS.ui}
                      fontWeight={700}
                      fontSize={fs}
                      letterSpacing="0.08em"
                    >
                      {river.label.toUpperCase()}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* Progressive Dashed Coastal Blockade Arcs / SOSUS Lines (masked strokeDashoffset draw-on) */}
        {(config.blockades ?? []).map((bk, idx) => {
          const d =
            bk.points.length >= 4
              ? buildCatmullRomPath(bk.points, projection, 0.35, worldWidth)
              : buildProjectedCurve(bk.points, projection, 0.24, worldWidth);
          if (!d) return null;
          const dMs = bk.reveal_ms ?? bk.delay_ms ?? 300;
          const drawMs = bk.draw_duration_ms ?? 1000;
          const delayFrames = Math.round((dMs / 1000) * fps);
          if (rawFrame < delayFrames) return null;
          const progress = interpolate(
            rawFrame,
            [delayFrames, delayFrames + Math.max(6, Math.round((drawMs / 1000) * fps))],
            [0, 1],
            {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.out(Easing.cubic),
            }
          );
          if (progress <= 0.005) return null;
          const dashShift = -(rawFrame * 1.6);
          const midPt =
            bk.label && progress > 0.55
              ? getPointAtLength(d, Math.max(0.01, getLength(d) * 0.5))
              : null;
          const [blox, bloy] = bk.label_offset ?? [0, -24];
          return (
            <g key={`blk-${idx}`}>
              <g mask={`url(#blk-mask-${id}-${idx})`}>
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
              {bk.label && midPt && (() => {
                const fs = 16;
                const estW = Math.max(96, bk.label.length * (fs * 0.72) + 26);
                const estH = 28;
                const [blx, bly] = clampLabelPos(midPt.x + blox, midPt.y + bloy, estW / 2);
                const lOp = interpolate(progress, [0.55, 1], [0, 1]);
                return (
                  <g opacity={lOp}>
                    <line
                      x1={midPt.x}
                      y1={midPt.y}
                      x2={blx}
                      y2={bly}
                      stroke="rgba(247, 240, 226, 0.78)"
                      strokeWidth={1.6}
                    />
                    <rect
                      x={blx - estW / 2}
                      y={bly - estH / 2}
                      width={estW}
                      height={estH}
                      rx={4}
                      fill="rgba(10, 20, 36, 0.90)"
                      stroke="rgba(200, 50, 43, 0.78)"
                      strokeWidth={1.3}
                    />
                    <text
                      x={blx}
                      y={bly + 5}
                      textAnchor="middle"
                      fill={COLORS.parchment}
                      fontFamily={FONTS.ui}
                      fontWeight={700}
                      fontSize={fs}
                      letterSpacing="0.08em"
                    >
                      {bk.label.toUpperCase()}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })}

        {/* Curved Bezier / Multi-Waypoint Sea-Route Campaign Arrows (progressive strokeDashoffset draw) */}
        {(config.arrows ?? []).map((arrow, idx) => {
          const pts = arrow.waypoints ?? arrow.points;
          const useSpline = Boolean(arrow.waypoints || arrow.smooth_spline || pts.length >= 4);
          const d = useSpline
            ? buildCatmullRomPath(pts, projection, 0.35, worldWidth)
            : buildProjectedCurve(pts, projection, arrow.curve_bend ?? 0.24, worldWidth);
          if (!d) return null;
          const dMs = arrow.reveal_ms ?? arrow.delay_ms ?? 250;
          const drawMs = arrow.draw_duration_ms ?? 850;
          const delayFrames = Math.round((dMs / 1000) * fps);
          if (rawFrame < delayFrames) return null;
          const drawFrames = Math.max(6, Math.round((drawMs / 1000) * fps));
          const progress = interpolate(
            rawFrame,
            [delayFrames, delayFrames + drawFrames],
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
          const [lox, loy] = arrow.label_offset ?? arrow.labelOffset ?? [0, -28];

          return (
            <g key={`arr-${idx}`}>
              <path
                d={d}
                fill="none"
                stroke={arrow.stroke_color ?? COLORS.white}
                strokeWidth={10.5}
                strokeLinecap="round"
                strokeLinejoin="round"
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
                strokeLinejoin="round"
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
              {arrow.label && mid && progress > 0.6 && (() => {
                const fs = 17;
                const estW = Math.max(102, arrow.label.length * (fs * 0.74) + 28);
                const estH = 30;
                const [alx, aly] = clampLabelPos(mid.x + lox, mid.y + loy, estW / 2);
                const lOp = interpolate(progress, [0.6, 1], [0, 1]);
                return (
                  <g opacity={lOp}>
                    <line
                      x1={mid.x}
                      y1={mid.y}
                      x2={alx}
                      y2={aly}
                      stroke="rgba(247, 240, 226, 0.72)"
                      strokeWidth={1.6}
                    />
                    <rect
                      x={alx - estW / 2}
                      y={aly - estH / 2}
                      width={estW}
                      height={estH}
                      rx={4}
                      fill="rgba(10, 20, 36, 0.90)"
                      stroke={COLORS.brass}
                      strokeWidth={1.2}
                    />
                    <text
                      x={alx}
                      y={aly + 6}
                      textAnchor="middle"
                      fill={COLORS.parchment}
                      fontFamily={FONTS.ui}
                      fontWeight={700}
                      fontSize={fs}
                      letterSpacing="0.08em"
                    >
                      {arrow.label.toUpperCase()}
                    </text>
                  </g>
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

        {/* Tilted Translucent Uppercase Territory Labels (clamped safely inside viewport + label_offset) */}
        {(config.empires ?? []).map((emp, idx) => {
          if (!emp.label || !emp.label_pos) return null;
          const pt = projection(emp.label_pos);
          if (!pt) return null;
          if (pt[0] < -260 || pt[0] > 2180 || pt[1] < -140 || pt[1] > 1220) {
            return null;
          }
          const [elox, eloy] = emp.label_offset ?? [0, 0];
          const fs = emp.label_size ?? 24;
          const lines = emp.label.toUpperCase().split('\n');
          const maxChars = Math.max(...lines.map((l) => l.length));
          const estHalfW = maxChars * (fs * 0.44);
          const lineH = fs * 1.15;
          const [lx, ly] = clampLabelPos(pt[0] + elox, pt[1] + eloy, estHalfW, 24);
          const offDist = Math.hypot(lx - pt[0], ly - pt[1]);
          const dFrame = Math.round(((emp.reveal_ms ?? emp.delay_ms ?? 0) / 1000) * fps);
          const lblSpring = spring({
            frame: Math.max(0, rawFrame - (dFrame + 4)),
            fps,
            config: SPRING_V31,
          });
          const lblOp = interpolate(rawFrame, [dFrame + 4, dFrame + 16], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const lblTy = interpolate(lblSpring, [0, 1], [8, 0]);
          const firstY = ly + lblTy - ((lines.length - 1) * lineH) / 2;
          return (
            <g key={`lbl-${idx}`} opacity={lblOp}>
              {offDist > 26 && (
                <>
                  <line
                    x1={pt[0]}
                    y1={pt[1]}
                    x2={lx}
                    y2={ly + lblTy}
                    stroke="rgba(247, 240, 226, 0.85)"
                    strokeWidth={1.8}
                  />
                  <circle
                    cx={pt[0]}
                    cy={pt[1]}
                    r={4.5}
                    fill={COLORS.brass}
                    stroke={COLORS.oceanBase}
                    strokeWidth={1.5}
                  />
                </>
              )}
              <text
                x={lx}
                y={firstY}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="rgba(247, 240, 226, 0.96)"
                fontFamily={FONTS.display}
                fontWeight={700}
                fontSize={fs}
                letterSpacing="0.16em"
                transform={`rotate(${emp.label_angle ?? -4}, ${lx}, ${ly + lblTy})`}
                style={{
                  paintOrder: 'stroke',
                  stroke: 'rgba(10, 20, 36, 0.96)',
                  strokeWidth: 7,
                }}
              >
                {lines.length === 1
                  ? lines[0]
                  : lines.map((line, li) => (
                      <tspan
                        key={li}
                        x={lx}
                        dy={li === 0 ? 0 : lineH}
                      >
                        {line}
                      </tspan>
                    ))}
              </text>
            </g>
          );
        })}

        {/* V4 Anchored Map Annotations — crisp dark backing pill + pin/leader line (ZERO floating text!) */}
        {(config.annotations ?? []).map((ann, idx) => {
          const pt = projection([ann.lon, ann.lat]);
          if (!pt) return null;
          const dMs = ann.reveal_ms ?? ann.delay_ms ?? 0;
          const dFrame = Math.round((dMs / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const pop = spring({
            frame: Math.max(0, rawFrame - dFrame),
            fps,
            config: SPRING_V31,
          });
          const op = interpolate(rawFrame, [dFrame, dFrame + 8], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const ty = interpolate(pop, [0, 1], [8, 0]);
          const sc = interpolate(pop, [0, 1], [0.92, 1.0]);
          const [alox, aloy] = ann.label_offset ?? [0, 0];
          const fs = Math.max(15, ann.font_size ?? 18);
          const usePill = ann.pill !== false;
          const pillW = Math.max(128, ann.text.length * (fs * 0.72) + 46);
          const pillH = ann.subtext ? fs * 2 + 26 : fs + 22;
          const [ax, ay] = clampLabelPos(pt[0] + alox, pt[1] + aloy, pillW / 2);
          const offDist = Math.hypot(ax - pt[0], ay - pt[1]);
          const drawLeader = ann.anchor_pin === true || (ann.anchor_pin !== false && offDist >= 22);
          // High-contrast light text guaranteed on dark navy backing pill (ban dark teal/blue on dark terrain)
          const rawColor = (ann.color ?? COLORS.parchment).toLowerCase();
          const lowContrastDark = ['#0d192b', '#1c2f46', '#1e4f9c', '#234fb5', '#1a365d', '#0b2545'].includes(rawColor);
          const txtColor = lowContrastDark ? COLORS.parchment : (ann.color ?? COLORS.parchment);

          return (
            <g key={`ann-${idx}`} opacity={op}>
              {drawLeader && (
                <g>
                  <line
                    x1={pt[0]}
                    y1={pt[1]}
                    x2={ax}
                    y2={ay + ty}
                    stroke={COLORS.brass}
                    strokeWidth={1.8}
                    strokeOpacity={0.9}
                  />
                  <circle
                    cx={pt[0]}
                    cy={pt[1]}
                    r={4.8}
                    fill={COLORS.brass}
                    stroke={COLORS.oceanBase}
                    strokeWidth={1.6}
                  />
                </g>
              )}
              <g
                transform={`translate(${ax.toFixed(1)}, ${(ay + ty).toFixed(1)}) scale(${sc.toFixed(3)})`}
              >
                {usePill && (
                  <rect
                    x={-pillW / 2}
                    y={-pillH / 2}
                    width={pillW}
                    height={pillH}
                    rx={4}
                    fill="rgba(10, 20, 36, 0.90)"
                    stroke="rgba(201, 154, 59, 0.72)"
                    strokeWidth={1.3}
                  />
                )}
                <text
                  x={0}
                  y={ann.subtext ? -4 : 6}
                  textAnchor="middle"
                  fill={txtColor}
                  fontFamily={FONTS.display}
                  fontWeight={700}
                  fontSize={fs}
                  letterSpacing="0.09em"
                  style={
                    usePill
                      ? undefined
                      : {
                          paintOrder: 'stroke',
                          stroke: 'rgba(10, 20, 36, 0.96)',
                          strokeWidth: 6.5,
                        }
                  }
                >
                  {ann.text.toUpperCase()}
                </text>
                {ann.subtext && (
                  <text
                    x={0}
                    y={fs + 2}
                    textAnchor="middle"
                    fill="rgba(247, 240, 226, 0.92)"
                    fontFamily={FONTS.ui}
                    fontWeight={700}
                    fontSize={Math.max(14, fs - 4)}
                    letterSpacing="0.06em"
                  >
                    {ann.subtext.toUpperCase()}
                  </text>
                )}
              </g>
            </g>
          );
        })}

        {/* Pulsing Concentric White Radar Pings (SPRING_V31 entrance, label_offset/labelOffset) */}
        {(config.radar_pings ?? []).map((ping, idx) => {
          const pt = projection([ping.lon, ping.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((ping.reveal_ms ?? ping.delay_ms ?? 0) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const localF = Math.max(0, rawFrame - dFrame);
          const pop = spring({
            frame: localF,
            fps,
            config: SPRING_V31,
          });
          const fadeOp = interpolate(rawFrame, [dFrame, dFrame + 6], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const pinScale = interpolate(pop, [0, 1], [0.88, 1.0]);
          const pinTy = interpolate(pop, [0, 1], [14, 0]);
          const color = ping.color ?? COLORS.white;
          const cycleA = ((localF + idx * 11) % 45) / 45;
          const cycleB = ((localF + idx * 11 + 22) % 45) / 45;
          let [lox, loy] = ping.label_offset ?? ping.labelOffset ?? [16, 7];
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
              transform={`translate(${pt[0].toFixed(1)}, ${(pt[1] + pinTy).toFixed(1)}) scale(${pinScale.toFixed(3)})`}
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
              {ping.label && (() => {
                const fs = 17;
                const pw = Math.max(94, ping.label.length * (fs * 0.72) + 24);
                const ph = 28;
                const pxCenter = anchorEnd ? lox - pw / 2 : lox + pw / 2;
                const pyCenter = loy - 6;
                return (
                  <g>
                    <line
                      x1={0}
                      y1={0}
                      x2={anchorEnd ? lox : lox}
                      y2={pyCenter}
                      stroke="rgba(247, 240, 226, 0.78)"
                      strokeWidth={1.6}
                    />
                    <rect
                      x={pxCenter - pw / 2}
                      y={pyCenter - ph / 2}
                      width={pw}
                      height={ph}
                      rx={4}
                      fill="rgba(10, 20, 36, 0.90)"
                      stroke="rgba(247, 240, 226, 0.56)"
                      strokeWidth={1.2}
                    />
                    <text
                      x={pxCenter}
                      y={pyCenter + 6}
                      textAnchor="middle"
                      fill={COLORS.white}
                      fontFamily={FONTS.ui}
                      fontWeight={700}
                      fontSize={fs}
                      letterSpacing="0.06em"
                    >
                      {ping.label.toUpperCase()}
                    </text>
                  </g>
                );
              })()}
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

        {/* Bold Crimson X Cancel Stamps (SPRING_V31 + optional offset dark halo pill label) */}
        {(config.cancel_stamps ?? []).map((cs, idx) => {
          const pt = projection([cs.lon, cs.lat]);
          if (!pt) return null;
          const dFrame = Math.round(((cs.reveal_ms ?? cs.delay_ms ?? 600) / 1000) * fps);
          if (rawFrame < dFrame) return null;
          const localF = Math.max(0, rawFrame - dFrame);
          const slam = spring({
            frame: localF,
            fps,
            config: SPRING_V31,
          });
          const op = interpolate(localF, [0, 5], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const s = (cs.size ?? 44) * interpolate(slam, [0, 1], [0.88, 1.0]);
          const ty = interpolate(slam, [0, 1], [14, 0]);
          const [clox, cloy] = cs.label_offset ?? cs.labelOffset ?? [0, -(s + 26)];
          const pillW = cs.label ? Math.max(96, cs.label.length * 11.5 + 24) : 0;
          return (
            <g key={`cancel-${idx}`} opacity={op} transform={`translate(${pt[0].toFixed(1)}, ${(pt[1] + ty).toFixed(1)})`}>
              <g transform="rotate(-6)">
                <line x1={-s} y1={-s} x2={s} y2={s} stroke={COLORS.parchment} strokeWidth={16} strokeLinecap="round" opacity={0.84} />
                <line x1={s} y1={-s} x2={-s} y2={s} stroke={COLORS.parchment} strokeWidth={16} strokeLinecap="round" opacity={0.84} />
                <line x1={-s} y1={-s} x2={s} y2={s} stroke={COLORS.crimson} strokeWidth={11} strokeLinecap="round" />
                <line x1={s} y1={-s} x2={-s} y2={s} stroke={COLORS.crimson} strokeWidth={11} strokeLinecap="round" />
              </g>
              {cs.label && (
                <g transform={`translate(${clox}, ${cloy})`}>
                  <rect
                    x={-pillW / 2}
                    y={-15}
                    width={pillW}
                    height={30}
                    rx={4}
                    fill="rgba(13, 25, 43, 0.88)"
                    stroke={COLORS.brass}
                    strokeWidth={1.2}
                  />
                  <text
                    x={0}
                    y={5}
                    textAnchor="middle"
                    fill={COLORS.parchment}
                    fontFamily={FONTS.ui}
                    fontWeight={700}
                    fontSize={16}
                    letterSpacing="0.08em"
                  >
                    {cs.label.toUpperCase()}
                  </text>
                </g>
              )}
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
      {!hideRegionLabel && config.region_label && (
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
