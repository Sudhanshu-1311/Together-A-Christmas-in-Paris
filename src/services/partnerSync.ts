import type { AnimationState, PartnerLivePresence, Vec3 } from '../types/game';
import { normalizeYawRadians } from './accountSanitizer';

export const PARTNER_ONLINE_TIMEOUT_MS = 75_000;
export const PRESENCE_MOVE_INTERVAL_MS = 220;
export const PRESENCE_STATE_INTERVAL_MS = 60;
export const PRESENCE_KEEPALIVE_MS = 8_000;

export function isPartnerPresenceFresh(
  partner: PartnerLivePresence | null,
  lastReceivedLocalMs: number,
  nowMs: number,
): boolean {
  if (!partner) return false;
  return nowMs - lastReceivedLocalMs < PARTNER_ONLINE_TIMEOUT_MS;
}

export function shortestYawDelta(from: number, to: number): number {
  return normalizeYawRadians(to - from, 0);
}

export interface PartnerStepResult {
  position: Vec3;
  yaw: number;
  animation: AnimationState;
  speed: number;
  snapped: boolean;
}

/**
 * Pure frame-by-frame interpolation for a live remote partner.
 * Keeps movement smooth across network ticks and guarantees walking legs animate
 * even when catching up across a slight network delay.
 */
export function stepRemotePartnerPose(
  currentPos: Vec3,
  currentYaw: number,
  remote: PartnerLivePresence,
  dt: number,
): PartnerStepResult {
  const dx = remote.x - currentPos.x;
  const dy = remote.y - currentPos.y;
  const dz = remote.z - currentPos.z;
  const horizGap = Math.hypot(dx, dz);
  const jumpDist = horizGap + Math.abs(dy);

  if (jumpDist > 7.5) {
    return {
      position: { x: remote.x, y: remote.y, z: remote.z },
      yaw: normalizeYawRadians(remote.yaw, 0),
      animation: remote.animation,
      speed: remote.speed,
      snapped: true,
    };
  }

  const lerpK = 1 - Math.exp(-13 * Math.max(0.001, dt));
  const nextPos: Vec3 = {
    x: currentPos.x + dx * lerpK,
    y: currentPos.y + dy * lerpK,
    z: currentPos.z + dz * lerpK,
  };
  const nextYaw = normalizeYawRadians(
    currentYaw + shortestYawDelta(currentYaw, remote.yaw) * lerpK,
    0,
  );

  // If still visibly closing a gap from a recent network tick, drive smooth walk stride
  const catchupSpeed = horizGap > 0.12 ? Math.min(5.2, horizGap * 4.5) : 0;
  const effectiveSpeed = Math.max(remote.speed, catchupSpeed);
  const effectiveAnim: AnimationState =
    remote.animation === 'idle' && horizGap > 0.18 ? 'walk' : remote.animation;

  return {
    position: nextPos,
    yaw: nextYaw,
    animation: effectiveAnim,
    speed: effectiveSpeed,
    snapped: false,
  };
}

export interface PresenceSendCheckInput {
  force: boolean;
  elapsedMs: number;
  moved: boolean;
  stateChanged: boolean;
}

export function shouldBroadcastPresence(input: PresenceSendCheckInput): boolean {
  if (input.force) {
    return true;
  }
  if (input.stateChanged && input.elapsedMs >= PRESENCE_STATE_INTERVAL_MS) {
    return true;
  }
  if (input.moved && input.elapsedMs >= PRESENCE_MOVE_INTERVAL_MS) {
    return true;
  }
  return input.elapsedMs >= PRESENCE_KEEPALIVE_MS;
}
