import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SHARED_COUPLE_SYNC } from '../types/game';
import {
  createHoldHandsReleaseSync,
  createNextCoupleSync,
  createPresenceCoalescer,
  getLocalHoldHandsReleaseState,
  resolveRemoteCoupleSyncAction,
} from './coupleSync';

describe('Authoritative Shared Couple Sync Coordination', () => {
  it('immediately stops partner activity when either player stops and ignores stale seq echoes', () => {
    const started = createNextCoupleSync(DEFAULT_SHARED_COUPLE_SYNC, {
      activity: 'dance',
      centerX: 1.5,
      centerY: 0,
      centerZ: 5.2,
      baseYaw: 0.3,
      startedByUid: 'bf_uid',
    });
    assert.equal(started.seq, 1);

    // Partner receives start
    const startAction = resolveRemoteCoupleSyncAction(started, 0, 'none', 'sleep_chest_cuddle');
    assert.equal(startAction.kind, 'start');
    if (startAction.kind === 'start') {
      assert.equal(startAction.sync.activity, 'dance');
      assert.equal(startAction.sync.centerX, 1.5);
    }

    // Duplicate/stale packet with same seq is ignored (no ping-pong!)
    const dupAction = resolveRemoteCoupleSyncAction(started, 1, 'dance', 'sleep_chest_cuddle');
    assert.equal(dupAction.kind, 'ignore');

    // Initiator stops dancing -> seq increments to 2 with activity 'none'
    const stopped = createNextCoupleSync(started, {
      activity: 'none',
      startedByUid: 'bf_uid',
    });
    assert.equal(stopped.seq, 2);
    assert.equal(stopped.activity, 'none');

    // Partner immediately receives stop!
    const stopAction = resolveRemoteCoupleSyncAction(stopped, 1, 'dance', 'sleep_chest_cuddle');
    assert.deepEqual(stopAction, { kind: 'stop', seq: 2 });
  });

  it('transitions partner cleanly back to hold_hands when persistent hand-hold resumes after sitting', () => {
    const sitting = createNextCoupleSync(DEFAULT_SHARED_COUPLE_SYNC, {
      activity: 'sit_together',
      anchorId: 'bench_west_1',
      startedByUid: 'bf_uid',
    });
    const resumeHold = createNextCoupleSync(sitting, {
      activity: 'hold_hands',
      startedByUid: 'bf_uid',
    });
    const action = resolveRemoteCoupleSyncAction(
      resumeHold,
      sitting.seq,
      'sit_together',
      'sleep_chest_cuddle',
    );
    assert.equal(action.kind, 'start');
    if (action.kind === 'start') {
      assert.equal(action.sync.activity, 'hold_hands');
    }
  });

  it('completes mutual Hold Hands release cleanly on BOTH devices without getting stuck waiting', () => {
    const holding = createNextCoupleSync(DEFAULT_SHARED_COUPLE_SYNC, {
      activity: 'hold_hands',
      startedByUid: 'bf_uid',
    });

    // Step 1: Boyfriend taps "You: Let Go"
    const step1 = createHoldHandsReleaseSync(holding, 'BOYFRIEND', 'bf_uid');
    assert.equal(step1.bothAgreed, false);
    assert.equal(step1.nextSync.activity, 'hold_hands');
    assert.equal(step1.nextSync.bfReleaseHands, true);
    assert.equal(step1.nextSync.gfReleaseHands, false);

    // Girlfriend receives bfReleaseHands update -> sees partnerAgreed = true
    const gfUpdate = resolveRemoteCoupleSyncAction(
      step1.nextSync,
      holding.seq,
      'hold_hands',
      'sleep_chest_cuddle',
    );
    assert.equal(gfUpdate.kind, 'update_hold_release');
    assert.deepEqual(getLocalHoldHandsReleaseState(step1.nextSync, 'GIRLFRIEND'), {
      playerRequested: false,
      partnerAgreed: true,
    });

    // Step 2: Girlfriend taps "You: Let Go" -> BOTH agreed -> activity becomes 'none'
    const step2 = createHoldHandsReleaseSync(step1.nextSync, 'GIRLFRIEND', 'gf_uid');
    assert.equal(step2.bothAgreed, true);
    assert.equal(step2.nextSync.activity, 'none');
    assert.equal(step2.nextSync.bfReleaseHands, false);
    assert.equal(step2.nextSync.gfReleaseHands, false);

    // Boyfriend receives step2 -> immediately stops holding hands (never stuck in Waiting for Partner!)
    const bfStop = resolveRemoteCoupleSyncAction(
      step2.nextSync,
      step1.nextSync.seq,
      'hold_hands',
      'sleep_chest_cuddle',
    );
    assert.deepEqual(bfStop, { kind: 'stop', seq: step2.nextSync.seq });
  });

  it('syncs Sleep Pose switches and Ballroom sequence switches deterministically', () => {
    const sleeping = createNextCoupleSync(DEFAULT_SHARED_COUPLE_SYNC, {
      activity: 'sleep_together',
      sleepPose: 'sleep_chest_cuddle',
      startedByUid: 'gf_uid',
    });
    const nextPose = createNextCoupleSync(sleeping, {
      activity: 'sleep_together',
      sleepPose: 'sleep_spooning',
      startedByUid: 'bf_uid',
    });
    const poseAction = resolveRemoteCoupleSyncAction(
      nextPose,
      sleeping.seq,
      'sleep_together',
      'sleep_chest_cuddle',
    );
    assert.deepEqual(poseAction, {
      kind: 'update_pose',
      seq: nextPose.seq,
      sleepPose: 'sleep_spooning',
    });

    const twirl = createNextCoupleSync(nextPose, {
      activity: 'ballroom_twirl',
      centerX: 0,
      centerY: 0,
      centerZ: 4,
      baseYaw: 0.5,
      startedByUid: 'gf_uid',
    });
    const twirlAction = resolveRemoteCoupleSyncAction(
      twirl,
      nextPose.seq,
      'dance',
      'sleep_spooning',
    );
    assert.equal(twirlAction.kind, 'start');
    if (twirlAction.kind === 'start') {
      assert.equal(twirlAction.sync.activity, 'ballroom_twirl');
    }
  });

  it('coalesces overlapping mobile presence writes so only the latest snapshot flushes after in-flight finishes', async () => {
    const sent: number[] = [];
    const resolvers: Array<() => void> = [];
    const coalescer = createPresenceCoalescer<number>((n) => {
      sent.push(n);
      return new Promise<void>((resolve) => {
        resolvers.push(resolve);
      });
    });

    coalescer.enqueue(1);
    coalescer.enqueue(2);
    coalescer.enqueue(3);
    coalescer.enqueue(4);

    // Let microtask start first write
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(sent, [1]);
    assert.equal(coalescer.isBusy(), true);

    // Finish write #1 -> should skip 2 & 3 and send latest (4)
    resolvers[0]();
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual(sent, [1, 4]);

    // Finish write #4 -> idle
    resolvers[1]();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(coalescer.isBusy(), false);
  });
});
