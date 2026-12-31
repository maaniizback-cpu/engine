import { LipSyncData, RobArmPose, RobPoseName, VoRmsData } from '../types';

/**
 * Legacy PNG pose resolver (kept for compatibility with any helper tooling).
 */
export function resolveRobPoseFile(
  pose: RobPoseName | undefined,
  isMouthOpen: boolean
): string {
  switch (pose) {
    case 'pointing_left':
      return isMouthOpen
        ? 'brand/rob_poses/pointing_left_open.png'
        : 'brand/rob_poses/pointing_left_closed.png';
    case 'pointing_right':
    case 'arms_wide':
    case 'pointing':
      return isMouthOpen
        ? 'brand/rob_poses/pointing_right_open.png'
        : 'brand/rob_poses/pointing_right_closed.png';
    case 'holding_scroll':
    case 'explaining':
      return isMouthOpen
        ? 'brand/rob_poses/holding_scroll.png'
        : 'brand/rob_poses/holding_scroll_closed.png';
    case 'shocked_o':
      return isMouthOpen
        ? 'brand/rob_poses/shocked_o.png'
        : 'brand/rob_poses/shocked_o_closed.png';
    case 'arms_open_shrug':
      return isMouthOpen
        ? 'brand/rob_poses/arms_open_shrug.png'
        : 'brand/rob_poses/arms_open_shrug_closed.png';
    case 'smirk':
      return isMouthOpen
        ? 'brand/rob_poses/smirk_open.png'
        : 'brand/rob_poses/smirk.png';
    case 'thinking':
    case 'serious_thoughtful':
    case 'arms_folded':
      return isMouthOpen
        ? 'brand/rob_poses/thinking_open.png'
        : 'brand/rob_poses/thinking.png';
    default:
      return isMouthOpen
        ? 'brand/rob_poses/pointing_right_open.png'
        : 'brand/rob_poses/pointing_right_closed.png';
  }
}

/**
 * V4 3-state mouth lookup driven by compact 30fps `lip_sync.json`
 * (0 = closed, 1 = half_open, 2 = wide_open). Falls back cleanly to `vo_rms.json`.
 */
export function getMouthStateAtFrame(
  lipSync: LipSyncData | null | undefined,
  rmsData: VoRmsData | null | undefined,
  globalFrame: number,
  compositionFps: number,
  speechEndMs?: number
): 0 | 1 | 2 {
  const timeMs = (globalFrame / Math.max(1, compositionFps)) * 1000;
  const effectiveEnd =
    typeof speechEndMs === 'number'
      ? speechEndMs
      : typeof lipSync?.speech_end_ms === 'number'
        ? lipSync.speech_end_ms
        : undefined;
  if (typeof effectiveEnd === 'number' && timeMs > effectiveEnd) {
    return 0;
  }

  if (lipSync && Array.isArray(lipSync.states) && lipSync.states.length > 0) {
    const lsFps = lipSync.fps || compositionFps;
    const idx = Math.round(
      (globalFrame / Math.max(1, compositionFps)) * lsFps
    );
    if (idx < 0 || idx >= lipSync.states.length) return 0;
    const val = lipSync.states[idx];
    if (val >= 2) return 2;
    if (val === 1) return 1;
    return 0;
  }

  return isMouthOpenAtFrame(rmsData, globalFrame, compositionFps, effectiveEnd)
    ? 1
    : 0;
}

export function isMouthOpenAtFrame(
  rmsData: VoRmsData | null | undefined,
  globalFrame: number,
  compositionFps: number,
  speechEndMs?: number
): boolean {
  if (!rmsData || !rmsData.mouth_open || rmsData.mouth_open.length === 0) {
    return false;
  }
  const timeMs = (globalFrame / Math.max(1, compositionFps)) * 1000;
  if (typeof speechEndMs === 'number' && timeMs > speechEndMs) {
    return false;
  }
  const rmsFps = rmsData.fps || compositionFps;
  const idx = Math.round(
    (globalFrame / Math.max(1, compositionFps)) * rmsFps
  );
  if (idx < 0 || idx >= rmsData.mouth_open.length) {
    return false;
  }
  if (
    rmsData.rms &&
    typeof rmsData.threshold === 'number' &&
    typeof rmsData.rms[idx] === 'number' &&
    rmsData.rms[idx] < rmsData.threshold
  ) {
    return false;
  }
  return Boolean(rmsData.mouth_open[idx]);
}

/**
 * Maps any V3 pose name onto calm, grounded V4 analytical documentary arm poses.
 * Strictly NO cartoon panic hands-up or goofy grins.
 */
export function normalizeRobArmPose(
  pose: RobPoseName | RobArmPose | undefined,
  side: 'left' | 'right' | 'center' = 'left'
): RobArmPose {
  switch (pose) {
    case 'rest':
    case 'point_left':
    case 'point_right':
    case 'present':
    case 'thinking':
    case 'holding_scroll':
      return pose;
    case 'pointing_left':
      return 'point_left';
    case 'pointing_right':
    case 'pointing':
      return 'point_right';
    case 'arms_wide':
    case 'arms_open_shrug':
      return 'present';
    case 'explaining':
      return 'holding_scroll';
    case 'serious_thoughtful':
    case 'arms_folded':
    case 'shocked_o':
    case 'smirk':
      return 'thinking';
    default:
      return side === 'right' ? 'point_left' : 'point_right';
  }
}

export function isDualMouthPose(_pose: RobPoseName | undefined): boolean {
  return true;
}
