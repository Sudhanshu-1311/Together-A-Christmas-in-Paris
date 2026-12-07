import {
  DEFAULT_SHARED_COUPLE_SYNC,
  type CoupleActivityType,
  type PlayerRole,
  type SharedCoupleSync,
  type SleepPoseId,
} from '../types/game';
import { sanitizeCoupleSync } from './accountSanitizer';

export type RemoteCoupleSyncAction =
  | { kind: 'ignore' }
  | { kind: 'stop'; seq: number }
  | { kind: 'update_hold_release'; seq: number; bfReleaseHands: boolean; gfReleaseHands: boolean }
  | { kind: 'update_pose'; seq: number; sleepPose: SleepPoseId }
  | { kind: 'start'; seq: number; sync: SharedCoupleSync };

export function isHoldHandsActivity(activity: CoupleActivityType): boolean {
  return activity === 'hold_hands' || activity === 'walk_together';
}

export function createNextCoupleSync(
  prev: SharedCoupleSync,
  next: {
    activity: CoupleActivityType;
    sleepPose?: SleepPoseId;
    anchorId?: string;
    centerX?: number;
    centerY?: number;
    centerZ?: number;
    baseYaw?: number;
    startedByUid: string;
    bfReleaseHands?: boolean;
    gfReleaseHands?: boolean;
  },
): SharedCoupleSync {
  const hold = isHoldHandsActivity(next.activity);
  return sanitizeCoupleSync({
    activity: next.activity,
    sleepPose: next.sleepPose ?? prev.sleepPose ?? DEFAULT_SHARED_COUPLE_SYNC.sleepPose,
    anchorId: next.anchorId ?? '',
    centerX: next.centerX ?? prev.centerX,
    centerY: next.centerY ?? prev.centerY,
    centerZ: next.centerZ ?? prev.centerZ,
    baseYaw: next.baseYaw ?? prev.baseYaw,
    startedByUid: next.startedByUid,
    seq: Math.max(0, Math.floor(prev.seq)) + 1,
    bfReleaseHands: hold ? Boolean(next.bfReleaseHands) : false,
    gfReleaseHands: hold ? Boolean(next.gfReleaseHands) : false,
  });
}

export function createHoldHandsReleaseSync(
  prev: SharedCoupleSync,
  localRole: PlayerRole,
  localUid: string,
): { nextSync: SharedCoupleSync; bothAgreed: boolean } {
  const bfRelease = localRole === 'BOYFRIEND' ? true : Boolean(prev.bfReleaseHands);
  const gfRelease = localRole === 'GIRLFRIEND' ? true : Boolean(prev.gfReleaseHands);

  if (bfRelease && gfRelease) {
    return {
      bothAgreed: true,
      nextSync: createNextCoupleSync(prev, {
        activity: 'none',
        startedByUid: localUid,
        bfReleaseHands: false,
        gfReleaseHands: false,
      }),
    };
  }

  const keepActivity: CoupleActivityType =
    prev.activity === 'walk_together' ? 'walk_together' : 'hold_hands';

  return {
    bothAgreed: false,
    nextSync: createNextCoupleSync(prev, {
      activity: keepActivity,
      startedByUid: localUid,
      bfReleaseHands: bfRelease,
      gfReleaseHands: gfRelease,
    }),
  };
}

export function getLocalHoldHandsReleaseState(
  sync: SharedCoupleSync,
  localRole: PlayerRole,
): { playerRequested: boolean; partnerAgreed: boolean } {
  if (!isHoldHandsActivity(sync.activity)) {
    return { playerRequested: false, partnerAgreed: false };
  }
  return localRole === 'BOYFRIEND'
    ? { playerRequested: sync.bfReleaseHands, partnerAgreed: sync.gfReleaseHands }
    : { playerRequested: sync.gfReleaseHands, partnerAgreed: sync.bfReleaseHands };
}

/**
 * Resolves an authoritative remote `rooms/{roomId}.coupleSync` snapshot into an exact
 * engine transition. Monotonic `seq` guarantees zero ping-pong re-triggering and instant
 * synchronization whenever either partner starts, switches pose/sequence, or stops an activity.
 */
export function resolveRemoteCoupleSyncAction(
  remote: SharedCoupleSync | undefined,
  lastAppliedSeq: number,
  localActivity: CoupleActivityType,
  localSleepPose: SleepPoseId,
): RemoteCoupleSyncAction {
  if (!remote || remote.seq <= 0 || remote.seq <= lastAppliedSeq) {
    return { kind: 'ignore' };
  }

  if (remote.activity === 'none') {
    return { kind: 'stop', seq: remote.seq };
  }

  if (isHoldHandsActivity(remote.activity) && isHoldHandsActivity(localActivity)) {
    return {
      kind: 'update_hold_release',
      seq: remote.seq,
      bfReleaseHands: remote.bfReleaseHands,
      gfReleaseHands: remote.gfReleaseHands,
    };
  }

  if (
    remote.activity === 'sleep_together' &&
    localActivity === 'sleep_together' &&
    remote.sleepPose !== localSleepPose
  ) {
    return {
      kind: 'update_pose',
      seq: remote.seq,
      sleepPose: remote.sleepPose,
    };
  }

  return {
    kind: 'start',
    seq: remote.seq,
    sync: remote,
  };
}

export interface PresenceCoalescer<T> {
  enqueue: (payload: T) => void;
  reset: () => void;
  isBusy: () => boolean;
}

/**
 * Prevents overlapping Firestore setDoc calls on slow mobile connections by keeping at most
 * 1 write in flight and coalescing intermediate movement updates into the latest snapshot.
 */
export function createPresenceCoalescer<T>(
  sendFn: (payload: T) => Promise<unknown>,
): PresenceCoalescer<T> {
  let inFlight = false;
  let pending: T | null = null;
  let generation = 0;

  const flush = (initial: T, gen: number) => {
    inFlight = true;
    void Promise.resolve()
      .then(() => sendFn(initial))
      .catch(() => {
        // sendFn handles its own error logging
      })
      .finally(() => {
        if (gen !== generation) {
          inFlight = false;
          pending = null;
          return;
        }
        if (pending !== null) {
          const next = pending;
          pending = null;
          flush(next, gen);
        } else {
          inFlight = false;
        }
      });
  };

  return {
    enqueue(payload: T) {
      if (inFlight) {
        pending = payload;
        return;
      }
      flush(payload, generation);
    },
    reset() {
      generation += 1;
      pending = null;
      inFlight = false;
    },
    isBusy() {
      return inFlight;
    },
  };
}
