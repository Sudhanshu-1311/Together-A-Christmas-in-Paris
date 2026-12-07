import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_CUSTOMIZATION_BY_ROLE,
  DEFAULT_SHARED_COUPLE_SYNC,
  DEFAULT_SHARED_DECORATIONS,
  DEFAULT_WORLD_STATE,
  type CharacterCustomization,
  type CoupleRoomData,
  type HouseObjectStates,
  type PartnerLivePresence,
  type PlayerRole,
  type SavedControlPreferences,
  type SavedPlayerPosition,
  type SavedWorldState,
  type SharedCoupleSync,
  type SharedDecorations,
  type UserAccountProfile,
} from '../types/game';
import { DEFAULT_HOUSE_STATES } from '../house/privateHouse';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  generatePrivatePasscode,
  generatePrivateRoomCode,
  isFirestoreNotFoundError,
  isFirestorePermissionOrExistsError,
  isValidPasscodeFormat,
  isValidRoomIdFormat,
  roomNameToRoomCode,
  sanitizeCoupleSync,
  sanitizeCustomization,
  sanitizeDecorations,
  sanitizeDisplayName,
  sanitizeHouseStates,
  sanitizePartnerPresence,
  sanitizePasscode,
  sanitizePosition,
  sanitizePreferences,
  sanitizeRoomName,
  sanitizeWorldState,
} from './accountSanitizer';
import { createPresenceCoalescer } from './coupleSync';

async function tryReclaimOwnEmptyRoom(roomId: string): Promise<boolean> {
  if (!roomId || !auth.currentUser) return false;
  try {
    await deleteDoc(doc(db, 'rooms', roomId));
    return true;
  } catch {
    return false;
  }
}

export function subscribeAuth(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

let pendingSignInPromise: Promise<User> | null = null;

export async function signInWithGoogleAccount(): Promise<User> {
  if (pendingSignInPromise) {
    return pendingSignInPromise;
  }
  const run = (async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error) {
      if (auth.currentUser) {
        return auth.currentUser;
      }
      throw error;
    } finally {
      pendingSignInPromise = null;
    }
  })();
  pendingSignInPromise = run;
  return run;
}

export async function signOutGoogleAccount(): Promise<void> {
  await signOut(auth);
}

function parseUserProfile(uid: string, data: Record<string, unknown>): UserAccountProfile {
  const role: PlayerRole = data.role === 'BOYFRIEND' ? 'BOYFRIEND' : 'GIRLFRIEND';
  return {
    uid,
    displayName: sanitizeDisplayName(String(data.displayName ?? ''), role === 'BOYFRIEND' ? 'Boyfriend' : 'Girlfriend'),
    email: String(data.email ?? ''),
    role,
    roomId: typeof data.roomId === 'string' ? data.roomId : '',
    customization: sanitizeCustomization(
      data.customization as Partial<CharacterCustomization> | undefined,
      role,
    ),
    lastPosition: sanitizePosition(data.lastPosition as Partial<SavedPlayerPosition> | undefined),
    preferences: sanitizePreferences(data.preferences as Partial<SavedControlPreferences> | undefined),
  };
}

function parseCoupleRoom(roomId: string, data: Record<string, unknown>): CoupleRoomData {
  return {
    roomId,
    roomName: sanitizeRoomName(String(data.roomName ?? 'Our Christmas in Paris')),
    creatorUid: String(data.creatorUid ?? ''),
    boyfriendUid: String(data.boyfriendUid ?? ''),
    girlfriendUid: String(data.girlfriendUid ?? ''),
    boyfriendName: String(data.boyfriendName ?? ''),
    girlfriendName: String(data.girlfriendName ?? ''),
    passcode: String(data.passcode ?? ''),
    joinAttemptCode: String(data.joinAttemptCode ?? ''),
    houseStates: sanitizeHouseStates(
      data.houseStates as Partial<HouseObjectStates> | undefined,
      DEFAULT_HOUSE_STATES,
    ),
    decorations: sanitizeDecorations(data.decorations as Partial<SharedDecorations> | undefined),
    worldState: sanitizeWorldState(data.worldState as Partial<SavedWorldState> | undefined),
    coupleSync: sanitizeCoupleSync(data.coupleSync as Partial<SharedCoupleSync> | undefined),
  };
}

export async function ensureUserProfile(
  user: User,
  preferredRole: PlayerRole,
): Promise<UserAccountProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return parseUserProfile(user.uid, snap.data() as Record<string, unknown>);
    }

    const displayName = sanitizeDisplayName(
      user.displayName ?? user.email?.split('@')[0] ?? '',
      preferredRole === 'BOYFRIEND' ? 'Boyfriend' : 'Girlfriend',
    );
    const email = (user.email ?? 'player@paris.local').slice(0, 120);
    const customization = { ...DEFAULT_CUSTOMIZATION_BY_ROLE[preferredRole] };
    const lastPosition: SavedPlayerPosition = { x: 0, y: 0, z: 6.8, yaw: Math.PI };
    const preferences: SavedControlPreferences = {
      cameraSensitivity: 1.0,
      controlSensitivity: 1.0,
      showTouchControls: 'auto',
    };

    await setDoc(ref, {
      uid: user.uid,
      displayName,
      email,
      role: preferredRole,
      roomId: '',
      customization,
      lastPosition,
      preferences,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      displayName,
      email,
      role: preferredRole,
      roomId: '',
      customization,
      lastPosition,
      preferences,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onProfile: (profile: UserAccountProfile | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}`;
  let confirmedRoomId = '';
  let hasConfirmed = false;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      const parsed = parseUserProfile(uid, snap.data() as Record<string, unknown>);
      if (!snap.metadata.hasPendingWrites) {
        confirmedRoomId = parsed.roomId;
        hasConfirmed = true;
      } else if (hasConfirmed && parsed.roomId !== confirmedRoomId) {
        // Wait for server confirmation before subscribing to a newly created/switched roomId
        parsed.roomId = confirmedRoomId;
      }
      onProfile(parsed);
    },
    (error) => {
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError; avoid uncaught async throw inside Firestore observer
      }
    },
  );
}

export async function clearStaleUserRoomBinding(uid: string): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await updateDoc(doc(db, 'users', uid), {
      roomId: '',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Best-effort self-heal for stale roomId
  }
}

export async function updateUnpairedAccountRole(
  uid: string,
  nextRole: PlayerRole,
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: nextRole,
      customization: { ...DEFAULT_CUSTOMIZATION_BY_ROLE[nextRole] },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserAccountProgress(
  uid: string,
  role: PlayerRole,
  updates: {
    displayName?: string;
    customization?: CharacterCustomization;
    lastPosition?: SavedPlayerPosition;
    preferences?: SavedControlPreferences;
  },
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.displayName !== undefined) {
    payload.displayName = sanitizeDisplayName(updates.displayName);
  }
  if (updates.customization !== undefined) {
    payload.customization = sanitizeCustomization(updates.customization, role);
  }
  if (updates.lastPosition !== undefined) {
    payload.lastPosition = sanitizePosition(updates.lastPosition);
  }
  if (updates.preferences !== undefined) {
    payload.preferences = sanitizePreferences(updates.preferences);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPrivateCoupleRoom(
  profile: UserAccountProfile,
  rawRoomName: string,
  rawPasscode?: string,
  initialHouseStates?: HouseObjectStates,
  initialWorldState?: SavedWorldState,
  rawCustomRoomCode?: string,
): Promise<CoupleRoomData> {
  const roomName = sanitizeRoomName(rawRoomName);
  const explicitCode = rawCustomRoomCode?.trim() ? roomNameToRoomCode(rawCustomRoomCode) : '';
  const derivedFromName = roomNameToRoomCode(roomName);
  const roomId = explicitCode
    ? explicitCode
    : derivedFromName.length >= 3
      ? derivedFromName
      : generatePrivateRoomCode();

  if (!isValidRoomIdFormat(roomId)) {
    throw new Error('Room Code must be 3–32 letters, numbers, or dashes (e.g. OUR-PARIS).');
  }

  const passcode = rawPasscode?.trim()
    ? sanitizePasscode(rawPasscode)
    : generatePrivatePasscode();

  if (!isValidPasscodeFormat(passcode)) {
    throw new Error('Passcode must be 4–24 letters, numbers, or dashes.');
  }

  const houseStates = sanitizeHouseStates(initialHouseStates, DEFAULT_HOUSE_STATES);
  const decorations = sanitizeDecorations(DEFAULT_SHARED_DECORATIONS);
  const worldState = sanitizeWorldState(initialWorldState);

  const isBoy = profile.role === 'BOYFRIEND';
  const ownerDisplayName = sanitizeDisplayName(
    profile.displayName,
    isBoy ? 'Boyfriend' : 'Girlfriend',
  );
  const buildRoomPayload = () => ({
    roomId,
    roomName,
    creatorUid: profile.uid,
    boyfriendUid: isBoy ? profile.uid : '',
    girlfriendUid: isBoy ? '' : profile.uid,
    boyfriendName: isBoy ? ownerDisplayName : '',
    girlfriendName: isBoy ? '' : ownerDisplayName,
    passcode,
    joinAttemptCode: '',
    houseStates,
    decorations,
    worldState,
    coupleSync: { ...DEFAULT_SHARED_COUPLE_SYNC },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const commitCreate = async () => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', roomId), buildRoomPayload());
    batch.update(doc(db, 'users', profile.uid), {
      roomId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  const path = `rooms/${roomId}`;
  try {
    await commitCreate();
  } catch (error) {
    if (isFirestorePermissionOrExistsError(error)) {
      const reclaimed = await tryReclaimOwnEmptyRoom(roomId);
      if (reclaimed) {
        try {
          await commitCreate();
        } catch (retryError) {
          if (isFirestorePermissionOrExistsError(retryError)) {
            throw new Error(
              `Room Code "${roomId}" is already taken. Try adding a number like ${roomId.slice(0, 29)}-2.`,
            );
          }
          handleFirestoreError(retryError, OperationType.CREATE, path);
        }
      } else {
        throw new Error(
          `Room Code "${roomId}" is already taken. Try adding a number like ${roomId.slice(0, 29)}-2.`,
        );
      }
    } else {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return {
    roomId,
    roomName,
    creatorUid: profile.uid,
    boyfriendUid: isBoy ? profile.uid : '',
    girlfriendUid: isBoy ? '' : profile.uid,
    boyfriendName: isBoy ? ownerDisplayName : '',
    girlfriendName: isBoy ? '' : ownerDisplayName,
    passcode,
    joinAttemptCode: '',
    houseStates,
    decorations,
    worldState,
    coupleSync: { ...DEFAULT_SHARED_COUPLE_SYNC },
  };
}

export async function updatePrivateRoomNameAndCode(
  profile: UserAccountProfile,
  currentRoom: CoupleRoomData,
  rawRoomName: string,
  rawCustomRoomCode?: string,
): Promise<{ roomId: string; codeChanged: boolean; partnerNeedsRejoin: boolean }> {
  const nextRoomName = sanitizeRoomName(rawRoomName);
  const targetCodeRaw = rawCustomRoomCode?.trim() ? rawCustomRoomCode : nextRoomName;
  const nextRoomId = roomNameToRoomCode(targetCodeRaw);

  if (!isValidRoomIdFormat(nextRoomId)) {
    throw new Error('Room Code must be 3–32 letters, numbers, or dashes (e.g. OUR-PARIS).');
  }

  // Same Room Code: update Room Name in-place without disturbing pairing!
  if (nextRoomId === currentRoom.roomId) {
    await saveCoupleRoomState(currentRoom.roomId, { roomName: nextRoomName });
    return { roomId: currentRoom.roomId, codeChanged: false, partnerNeedsRejoin: false };
  }

  const isBoy = profile.role === 'BOYFRIEND';
  const hadPartner = isBoy ? Boolean(currentRoom.girlfriendUid) : Boolean(currentRoom.boyfriendUid);
  const ownerDisplayName = sanitizeDisplayName(
    profile.displayName,
    isBoy ? 'Boyfriend' : 'Girlfriend',
  );
  const cleanedPasscode = sanitizePasscode(currentRoom.passcode);
  const safePasscode = isValidPasscodeFormat(cleanedPasscode)
    ? cleanedPasscode
    : generatePrivatePasscode();

  const buildNewRoomPayload = () => ({
    roomId: nextRoomId,
    roomName: nextRoomName,
    creatorUid: profile.uid,
    boyfriendUid: isBoy ? profile.uid : '',
    girlfriendUid: isBoy ? '' : profile.uid,
    boyfriendName: isBoy ? ownerDisplayName : '',
    girlfriendName: isBoy ? '' : ownerDisplayName,
    passcode: safePasscode,
    joinAttemptCode: '',
    houseStates: sanitizeHouseStates(currentRoom.houseStates, DEFAULT_HOUSE_STATES),
    decorations: sanitizeDecorations(currentRoom.decorations),
    worldState: sanitizeWorldState(currentRoom.worldState),
    coupleSync: { ...DEFAULT_SHARED_COUPLE_SYNC },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const commitSwitch = async () => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'rooms', nextRoomId), buildNewRoomPayload());
    batch.update(doc(db, 'users', profile.uid), {
      roomId: nextRoomId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  // Step 1: Atomically create the new room doc & bind user profile FIRST so existing room is safe if code is taken
  try {
    await commitSwitch();
  } catch (error) {
    if (isFirestorePermissionOrExistsError(error)) {
      const reclaimed = await tryReclaimOwnEmptyRoom(nextRoomId);
      if (reclaimed) {
        try {
          await commitSwitch();
        } catch (retryError) {
          if (isFirestorePermissionOrExistsError(retryError)) {
            throw new Error(
              `Room Code "${nextRoomId}" is already taken. Try adding a number like ${nextRoomId.slice(0, 29)}-2.`,
            );
          }
          handleFirestoreError(retryError, OperationType.CREATE, `rooms/${nextRoomId}`);
        }
      } else {
        throw new Error(
          `Room Code "${nextRoomId}" is already taken. Try adding a number like ${nextRoomId.slice(0, 29)}-2.`,
        );
      }
    } else {
      handleFirestoreError(error, OperationType.CREATE, `rooms/${nextRoomId}`);
    }
  }

  // Step 2: Best-effort cleanup of old presence & old room slot
  await clearPartnerPresence(currentRoom.roomId, profile.uid);
  try {
    if (currentRoom.creatorUid === profile.uid && !hadPartner) {
      await deleteDoc(doc(db, 'rooms', currentRoom.roomId));
    } else {
      await updateDoc(
        doc(db, 'rooms', currentRoom.roomId),
        isBoy
          ? { boyfriendUid: '', boyfriendName: '', updatedAt: serverTimestamp() }
          : { girlfriendUid: '', girlfriendName: '', updatedAt: serverTimestamp() },
      );
    }
  } catch {
    // Old room cleanup is best-effort; user is already bound to nextRoomId
  }

  return { roomId: nextRoomId, codeChanged: true, partnerNeedsRejoin: hadPartner };
}

export type JoinRoomResult =
  | { ok: true; roomId: string; switchedRoleTo?: PlayerRole; reconnected?: boolean }
  | { ok: false; message: string };

export async function joinPrivateCoupleRoom(
  profile: UserAccountProfile,
  rawRoomCode: string,
  rawPasscode: string,
): Promise<JoinRoomResult> {
  const roomId = roomNameToRoomCode(rawRoomCode);
  const passcode = sanitizePasscode(rawPasscode);

  if (!isValidRoomIdFormat(roomId)) {
    return { ok: false, message: 'Enter a valid private Room Code (3–32 letters, numbers, or dashes).' };
  }
  if (!isValidPasscodeFormat(passcode)) {
    return { ok: false, message: 'Enter the 4–24 character couple Passcode.' };
  }

  const roomRef = doc(db, 'rooms', roomId);
  const userRef = doc(db, 'users', profile.uid);

  // Step 1: Check if this signed-in Google account is ALREADY a member of this room
  // (allow get only succeeds for existing room members; non-members receive permission-denied which we ignore).
  try {
    const existingSnap = await getDoc(roomRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const isAlreadyMember =
        existingData.boyfriendUid === profile.uid || existingData.girlfriendUid === profile.uid;
      if (isAlreadyMember) {
        if (profile.roomId !== roomId) {
          await updateDoc(userRef, {
            roomId,
            updatedAt: serverTimestamp(),
          });
          return { ok: true, roomId, reconnected: true };
        }
        return {
          ok: false,
          message: `This Google account is already inside room "${roomId}". On your partner's phone, sign in with a DIFFERENT Google account to play together.`,
        };
      }
    }
  } catch {
    // Expected for non-members because rooms/{roomId} get is member-only
  }

  // Step 2: Ensure any stale roomId on the user's profile is cleared before joining / auto-matching role
  if (profile.roomId && profile.roomId !== roomId) {
    await clearStaleUserRoomBinding(profile.uid);
  }

  const attemptAtomicJoinForRole = async (targetRole: PlayerRole) => {
    const isBoy = targetRole === 'BOYFRIEND';
    const joinerName = sanitizeDisplayName(
      profile.displayName,
      isBoy ? 'Boyfriend' : 'Girlfriend',
    );
    const joinFields = isBoy
      ? {
          boyfriendUid: profile.uid,
          boyfriendName: joinerName,
          joinAttemptCode: passcode,
          updatedAt: serverTimestamp(),
        }
      : {
          girlfriendUid: profile.uid,
          girlfriendName: joinerName,
          joinAttemptCode: passcode,
          updatedAt: serverTimestamp(),
        };

    const batch = writeBatch(db);
    batch.update(roomRef, joinFields);
    batch.update(userRef, {
      roomId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  // Step 3: Try joining with the user's current account role
  try {
    await attemptAtomicJoinForRole(profile.role);
    return { ok: true, roomId };
  } catch (error) {
    if (isFirestoreNotFoundError(error)) {
      return {
        ok: false,
        message: `No private room found for Room Code "${roomId}". Ask your partner to check the exact Room Code shown in their Couple modal.`,
      };
    }

    // Step 4: If permission-denied, the most common cause on two phones is BOTH phones having the same role
    // (e.g. both default Girlfriend or both Boyfriend). Auto-try the opposite open slot seamlessly!
    if (isFirestorePermissionOrExistsError(error)) {
      const oppositeRole: PlayerRole = profile.role === 'BOYFRIEND' ? 'GIRLFRIEND' : 'BOYFRIEND';
      let switchedTemporarily = false;
      try {
        await updateDoc(userRef, {
          role: oppositeRole,
          customization: { ...DEFAULT_CUSTOMIZATION_BY_ROLE[oppositeRole] },
          updatedAt: serverTimestamp(),
        });
        switchedTemporarily = true;
        await attemptAtomicJoinForRole(oppositeRole);
        return { ok: true, roomId, switchedRoleTo: oppositeRole };
      } catch (oppositeErr) {
        if (switchedTemporarily) {
          try {
            await updateDoc(userRef, {
              role: profile.role,
              customization: { ...profile.customization },
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Best-effort revert of temporary role switch
          }
        }
        if (isFirestoreNotFoundError(oppositeErr)) {
          return {
            ok: false,
            message: `No private room found for Room Code "${roomId}". Ask your partner to check the exact Room Code shown in their Couple modal.`,
          };
        }
        return {
          ok: false,
          message: `Could not join "${roomId}". Double-check the Passcode ("${passcode}") or confirm this room is not already 2/2 full (or signed into the same Google account on both phones).`,
        };
      }
    }

    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

export function subscribeCoupleRoom(
  roomId: string,
  onRoom: (room: CoupleRoomData | null) => void,
  onAccessRevoked?: (staleRoomId: string) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const path = `rooms/${roomId}`;
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        onAccessRevoked?.(roomId);
        return;
      }
      onRoom(parseCoupleRoom(roomId, snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (!auth.currentUser) return;
      if (isFirestorePermissionOrExistsError(error) && onAccessRevoked) {
        onRoom(null);
        onAccessRevoked(roomId);
        return;
      }
      onError?.(error);
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch {
        // Logged via handleFirestoreError; avoid uncaught async throw inside Firestore observer
      }
    },
  );
}

export async function saveCoupleRoomState(
  roomId: string,
  updates: {
    roomName?: string;
    boyfriendName?: string;
    girlfriendName?: string;
    houseStates?: HouseObjectStates;
    decorations?: SharedDecorations;
    worldState?: SavedWorldState;
    coupleSync?: SharedCoupleSync;
  },
): Promise<void> {
  const path = `rooms/${roomId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.roomName !== undefined) {
    payload.roomName = sanitizeRoomName(updates.roomName);
  }
  if (updates.boyfriendName !== undefined) {
    payload.boyfriendName = sanitizeDisplayName(updates.boyfriendName, 'Boyfriend');
  }
  if (updates.girlfriendName !== undefined) {
    payload.girlfriendName = sanitizeDisplayName(updates.girlfriendName, 'Girlfriend');
  }
  if (updates.houseStates !== undefined) {
    payload.houseStates = sanitizeHouseStates(updates.houseStates, DEFAULT_HOUSE_STATES);
  }
  if (updates.decorations !== undefined) {
    payload.decorations = sanitizeDecorations(updates.decorations);
  }
  if (updates.worldState !== undefined) {
    payload.worldState = sanitizeWorldState(updates.worldState);
  }
  if (updates.coupleSync !== undefined) {
    payload.coupleSync = sanitizeCoupleSync(updates.coupleSync);
  }

  try {
    await updateDoc(doc(db, 'rooms', roomId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

let lastCoupleSyncWarnMs = 0;

export async function saveCoupleSyncState(
  roomId: string,
  coupleSync: SharedCoupleSync,
): Promise<void> {
  if (!roomId || !auth.currentUser) return;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      coupleSync: sanitizeCoupleSync(coupleSync),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const now = Date.now();
    if (now - lastCoupleSyncWarnMs > 6000) {
      lastCoupleSyncWarnMs = now;
      console.warn(`[CoupleSync] update failed for rooms/${roomId}:`, msg);
    }
  }
}

let lastPresenceWarnMs = 0;

const presenceCoalescer = createPresenceCoalescer<{
  roomId: string;
  clean: PartnerLivePresence;
}>(async ({ roomId, clean }) => {
  if (!auth.currentUser || auth.currentUser.uid !== clean.uid) return;
  try {
    await setDoc(doc(db, 'rooms', roomId, 'presence', clean.uid), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const now = Date.now();
    if (now - lastPresenceWarnMs > 8000) {
      lastPresenceWarnMs = now;
      console.warn(`[LivePartnerSync] publish failed for rooms/${roomId}/presence/${clean.uid}:`, msg);
    }
  }
});

export function publishPartnerPresence(
  roomId: string,
  presence: PartnerLivePresence,
): void {
  if (!roomId || !presence.uid || !auth.currentUser || auth.currentUser.uid !== presence.uid) {
    return;
  }
  presenceCoalescer.enqueue({
    roomId,
    clean: sanitizePartnerPresence(presence),
  });
}

export function subscribePartnerPresence(
  roomId: string,
  partnerUid: string,
  partnerRole: PlayerRole,
  onPartner: (partner: PartnerLivePresence | null) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  if (!roomId || !partnerUid) {
    onPartner(null);
    return () => {};
  }
  return onSnapshot(
    doc(db, 'rooms', roomId, 'presence', partnerUid),
    (snap) => {
      if (!snap.exists()) {
        onPartner(null);
        return;
      }
      const raw = snap.data() as Partial<PartnerLivePresence>;
      onPartner(
        sanitizePartnerPresence({
          ...raw,
          uid: partnerUid,
          role: raw.role === 'BOYFRIEND' || raw.role === 'GIRLFRIEND' ? raw.role : partnerRole,
        }),
      );
    },
    (error) => {
      if (!auth.currentUser) return;
      const msg = error instanceof Error ? error.message : String(error);
      console.warn(`[LivePartnerSync] subscribe failed for rooms/${roomId}/presence/${partnerUid}:`, msg);
      onError?.(msg);
    },
  );
}

export async function clearPartnerPresence(roomId: string, uid: string): Promise<void> {
  presenceCoalescer.reset();
  if (!roomId || !uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'presence', uid));
  } catch {
    // Best-effort cleanup; ignore if presence doc does not exist
  }
}

export async function resetPrivateCoupleRoom(roomId: string): Promise<void> {
  await saveCoupleRoomState(roomId, {
    houseStates: { ...DEFAULT_HOUSE_STATES },
    decorations: { ...DEFAULT_SHARED_DECORATIONS },
    worldState: { ...DEFAULT_WORLD_STATE },
    coupleSync: { ...DEFAULT_SHARED_COUPLE_SYNC },
  });
}

export async function leavePrivateCoupleRoom(
  profile: UserAccountProfile,
  roomId: string,
): Promise<void> {
  const isBoy = profile.role === 'BOYFRIEND';
  // 1. Remove own live presence doc while still a member of parent room
  await clearPartnerPresence(roomId, profile.uid);
  // 2. Unbind user profile roomId FIRST so room onSnapshot detaches cleanly before losing room permission
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      roomId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${profile.uid}`);
  }
  // 3. Best-effort clear user's slot from the room document (non-fatal if room was already removed)
  try {
    await updateDoc(
      doc(db, 'rooms', roomId),
      isBoy
        ? { boyfriendUid: '', boyfriendName: '', updatedAt: serverTimestamp() }
        : { girlfriendUid: '', girlfriendName: '', updatedAt: serverTimestamp() },
    );
  } catch {
    // Room may already be deleted or user already unbound
  }
  // 4. Best-effort delete if this user created the room and it is now empty (rules block if partner is still inside)
  await tryReclaimOwnEmptyRoom(roomId);
}

export async function replaceWithNewPrivateCoupleRoom(
  profile: UserAccountProfile,
  oldRoomId: string,
  rawRoomName: string,
  rawPasscode?: string,
  rawCustomRoomCode?: string,
): Promise<CoupleRoomData> {
  if (oldRoomId) {
    await leavePrivateCoupleRoom(profile, oldRoomId);
  }
  return createPrivateCoupleRoom(
    { ...profile, roomId: '' },
    rawRoomName,
    rawPasscode,
    { ...DEFAULT_HOUSE_STATES },
    { ...DEFAULT_WORLD_STATE },
    rawCustomRoomCode,
  );
}

