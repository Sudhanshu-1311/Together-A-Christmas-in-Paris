import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isPartnerPresenceFresh,
  PARTNER_ONLINE_TIMEOUT_MS,
  PRESENCE_KEEPALIVE_MS,
  PRESENCE_MOVE_INTERVAL_MS,
  shouldBroadcastPresence,
  stepRemotePartnerPose,
} from './partnerSync';
import { DEFAULT_CUSTOMIZATION_BY_ROLE, type PartnerLivePresence } from '../types/game';

function makePresence(overrides: Partial<PartnerLivePresence> = {}): PartnerLivePresence {
  return {
    uid: 'partner_uid_1',
    role: 'GIRLFRIEND',
    displayName: 'Priya',
    x: 2,
    y: 0,
    z: 6,
    yaw: 0.4,
    speed: 0,
    animation: 'idle',
    expression: 'happy',
    activeCoupleActivity: 'none',
    sleepPose: 'sleep_chest_cuddle',
    holdingItem: 'none',
    customization: { ...DEFAULT_CUSTOMIZATION_BY_ROLE.GIRLFRIEND },
    holdHandsReleaseRequested: false,
    heartbeatMs: Date.now(),
    ...overrides,
  };
}

describe('Live 2-Player Partner Presence Sync Logic', () => {
  it('keeps partner online across brief pauses and marks offline after timeout', () => {
    const p = makePresence();
    const now = 1_000_000;
    assert.equal(isPartnerPresenceFresh(null, now, now), false);
    assert.equal(isPartnerPresenceFresh(p, now - 30_000, now), true);
    assert.equal(isPartnerPresenceFresh(p, now - (PARTNER_ONLINE_TIMEOUT_MS - 100), now), true);
    assert.equal(isPartnerPresenceFresh(p, now - PARTNER_ONLINE_TIMEOUT_MS, now), false);
  });

  it('smoothly interpolates nearby partner movement and drives walking animation across network gaps', () => {
    const remote = makePresence({ x: 3.0, y: 0, z: 6.0, yaw: 1.0, speed: 0, animation: 'idle' });
    const step = stepRemotePartnerPose({ x: 1.5, y: 0, z: 6.0 }, 0.2, remote, 0.05);
    assert.equal(step.snapped, false);
    assert.ok(step.position.x > 1.5 && step.position.x < 3.0);
    assert.equal(step.animation, 'walk');
    assert.ok(step.speed > 0.5);
  });

  it('snaps immediately when partner teleports or joins from across Paris (>7.5m)', () => {
    const remote = makePresence({ x: 0, y: 0, z: 34.5, yaw: Math.PI });
    const step = stepRemotePartnerPose({ x: 0, y: 0, z: 6.8 }, 0, remote, 0.016);
    assert.equal(step.snapped, true);
    assert.deepEqual(step.position, { x: 0, y: 0, z: 34.5 });
  });

  it('broadcasts immediately on force, throttles frequent moves, and fires 8s keepalive', () => {
    assert.equal(
      shouldBroadcastPresence({ force: true, elapsedMs: 0, moved: false, stateChanged: false }),
      true,
    );
    assert.equal(
      shouldBroadcastPresence({ force: false, elapsedMs: 50, moved: true, stateChanged: false }),
      false,
    );
    assert.equal(
      shouldBroadcastPresence({
        force: false,
        elapsedMs: PRESENCE_MOVE_INTERVAL_MS,
        moved: true,
        stateChanged: false,
      }),
      true,
    );
    assert.equal(
      shouldBroadcastPresence({
        force: false,
        elapsedMs: PRESENCE_KEEPALIVE_MS,
        moved: false,
        stateChanged: false,
      }),
      true,
    );
  });
});
