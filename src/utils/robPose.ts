import { RobPoseName, VoRmsData } from '../types';

/**
 * Resolves a Rob pose name and dry VO mouth-open state strictly to a local PNG
 * inside public/brand/rob_poses/.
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

export function isDualMouthPose(_pose: RobPoseName | undefined): boolean {
  // All 8 poses now have paired open/closed speaking mouth sprites
  return true;
}
