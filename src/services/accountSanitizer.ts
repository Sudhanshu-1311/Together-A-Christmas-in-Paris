import type {
  CharacterCustomization,
  HouseObjectStates,
  PlayerRole,
  SavedControlPreferences,
  SavedPlayerPosition,
  SavedWorldState,
  SharedDecorations,
} from '../types/game';
import {
  DEFAULT_CUSTOMIZATION_BY_ROLE,
  DEFAULT_SHARED_DECORATIONS,
} from '../types/game';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const ID_STRIP_RE = /[^a-zA-Z0-9_-]/g;

export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeDisplayName(raw: string, fallback = 'Parisian'): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 40);
  return cleaned.length >= 1 ? cleaned : fallback;
}

export function sanitizeRoomName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 48);
  return cleaned.length >= 1 ? cleaned : 'Our Christmas in Paris';
}

export function normalizeYawRadians(yaw: number, fallback = 0): number {
  if (!Number.isFinite(yaw)) return fallback;
  let wrapped = (yaw + Math.PI) % (Math.PI * 2);
  if (wrapped < 0) wrapped += Math.PI * 2;
  return wrapped - Math.PI;
}

export function sanitizeRoomId(raw: string): string {
  return raw.trim().toUpperCase().replace(ID_STRIP_RE, '').slice(0, 32);
}

export function roomNameToRoomCode(rawName: string): string {
  const dashed = rawName
    .trim()
    .toUpperCase()
    .replace(/[\s.&+/]+/g, '-')
    .replace(/[^A-Z0-9_-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 32);
  return dashed;
}

export function isValidRoomIdFormat(roomId: string): boolean {
  return roomId.length >= 3 && roomId.length <= 32 && /^[a-zA-Z0-9_-]+$/.test(roomId);
}

export function sanitizePasscode(raw: string): string {
  return raw.trim().toUpperCase().replace(ID_STRIP_RE, '').slice(0, 24);
}

export function isValidPasscodeFormat(passcode: string): boolean {
  return passcode.length >= 4 && passcode.length <= 24 && /^[a-zA-Z0-9_-]+$/.test(passcode);
}

export function sanitizeHexColor(raw: string, fallback: string): string {
  return HEX_RE.test(raw) ? raw.toLowerCase() : fallback;
}

export function sanitizeCustomization(
  raw: Partial<CharacterCustomization> | undefined,
  role: PlayerRole,
): CharacterCustomization {
  const base = DEFAULT_CUSTOMIZATION_BY_ROLE[role];
  const hairStyle =
    raw?.hairStyle === 'classic' || raw?.hairStyle === 'wavy' || raw?.hairStyle === 'short'
      ? raw.hairStyle
      : base.hairStyle;

  return {
    hairColor: sanitizeHexColor(raw?.hairColor ?? '', base.hairColor),
    coatColor: sanitizeHexColor(raw?.coatColor ?? '', base.coatColor),
    scarfColor: sanitizeHexColor(raw?.scarfColor ?? '', base.scarfColor),
    eyeColor: sanitizeHexColor(raw?.eyeColor ?? '', base.eyeColor),
    hairStyle,
  };
}

export function sanitizePosition(raw: Partial<SavedPlayerPosition> | undefined): SavedPlayerPosition {
  return {
    x: Number(clampNumber(raw?.x ?? 0, -90, 90, 0).toFixed(3)),
    y: Number(clampNumber(raw?.y ?? 0, -2, 15, 0).toFixed(3)),
    z: Number(clampNumber(raw?.z ?? 6.8, -90, 90, 6.8).toFixed(3)),
    yaw: Number(normalizeYawRadians(raw?.yaw ?? Math.PI, Math.PI).toFixed(4)),
  };
}

export function sanitizePreferences(
  raw: Partial<SavedControlPreferences> | undefined,
): SavedControlPreferences {
  const touch =
    raw?.showTouchControls === 'auto' ||
    raw?.showTouchControls === 'always' ||
    raw?.showTouchControls === 'off'
      ? raw.showTouchControls
      : 'auto';

  return {
    cameraSensitivity: Number(clampNumber(raw?.cameraSensitivity ?? 1.0, 0.5, 2.0, 1.0).toFixed(2)),
    controlSensitivity: Number(clampNumber(raw?.controlSensitivity ?? 1.0, 0.5, 2.0, 1.0).toFixed(2)),
    showTouchControls: touch,
  };
}

export function sanitizeHouseStates(
  raw: Partial<HouseObjectStates> | undefined,
  defaults: HouseObjectStates,
): HouseObjectStates {
  return {
    frontDoorOpen: Boolean(raw?.frontDoorOpen ?? defaults.frontDoorOpen),
    bathroomDoorOpen: Boolean(raw?.bathroomDoorOpen ?? defaults.bathroomDoorOpen),
    balconyDoorOpen: Boolean(raw?.balconyDoorOpen ?? defaults.balconyDoorOpen),
    curtainsOpen: Boolean(raw?.curtainsOpen ?? defaults.curtainsOpen),
    windowsOpen: Boolean(raw?.windowsOpen ?? defaults.windowsOpen),
    livingLightsOn: Boolean(raw?.livingLightsOn ?? defaults.livingLightsOn),
    bedroomLightsOn: Boolean(raw?.bedroomLightsOn ?? defaults.bedroomLightsOn),
    tvOn: Boolean(raw?.tvOn ?? defaults.tvOn),
    fireplaceOn: Boolean(raw?.fireplaceOn ?? defaults.fireplaceOn),
    fridgeOpen: Boolean(raw?.fridgeOpen ?? defaults.fridgeOpen),
    stoveCooking: Boolean(raw?.stoveCooking ?? defaults.stoveCooking),
    showerOn: Boolean(raw?.showerOn ?? defaults.showerOn),
    wardrobeOpen: Boolean(raw?.wardrobeOpen ?? defaults.wardrobeOpen),
    houseTreeLightsOn: Boolean(raw?.houseTreeLightsOn ?? defaults.houseTreeLightsOn),
    gardenWaterLevel: Math.round(clampNumber(raw?.gardenWaterLevel ?? defaults.gardenWaterLevel, 0, 3, 1)),
    gardenSnowmanStage: Math.round(clampNumber(raw?.gardenSnowmanStage ?? defaults.gardenSnowmanStage, 0, 3, 1)),
  };
}

export function sanitizeDecorations(
  raw: Partial<SharedDecorations> | undefined,
): SharedDecorations {
  return {
    fireplaceStockings: Boolean(raw?.fireplaceStockings ?? DEFAULT_SHARED_DECORATIONS.fireplaceStockings),
    roseBouquet: Boolean(raw?.roseBouquet ?? DEFAULT_SHARED_DECORATIONS.roseBouquet),
    candlelightTable: Boolean(raw?.candlelightTable ?? DEFAULT_SHARED_DECORATIONS.candlelightTable),
    balconyGarland: Boolean(raw?.balconyGarland ?? DEFAULT_SHARED_DECORATIONS.balconyGarland),
    giftStack: Boolean(raw?.giftStack ?? DEFAULT_SHARED_DECORATIONS.giftStack),
    starProjector: Boolean(raw?.starProjector ?? DEFAULT_SHARED_DECORATIONS.starProjector),
  };
}

export function sanitizeWorldState(raw: Partial<SavedWorldState> | undefined): SavedWorldState {
  const timeOfDay =
    raw?.timeOfDay === 'morning' ||
    raw?.timeOfDay === 'afternoon' ||
    raw?.timeOfDay === 'sunset' ||
    raw?.timeOfDay === 'night'
      ? raw.timeOfDay
      : 'night';
  const weather =
    raw?.weather === 'clear' ||
    raw?.weather === 'snowfall' ||
    raw?.weather === 'heavy_snowfall' ||
    raw?.weather === 'rain'
      ? raw.weather
      : 'snowfall';

  return {
    timeOfDay,
    weather,
    treeLightsOn: Boolean(raw?.treeLightsOn ?? true),
    lampsOn: Boolean(raw?.lampsOn ?? true),
    parkSnowmanStage: Math.round(clampNumber(raw?.parkSnowmanStage ?? 1, 0, 3, 1)),
  };
}

function randomChars(alphabet: string, length: number): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function generatePrivateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `PARIS-${randomChars(alphabet, 4)}-${randomChars(alphabet, 4)}`;
}

export function generatePrivatePasscode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return `NOEL-${randomChars(alphabet, 4)}`;
}

const SNAKE_RE = /^[a-z_]+$/;

export function sanitizePartnerPresence(
  raw: Partial<import('../types/game').PartnerLivePresence> & { uid: string; role: PlayerRole },
): import('../types/game').PartnerLivePresence {
  const role: PlayerRole = raw.role === 'BOYFRIEND' ? 'BOYFRIEND' : 'GIRLFRIEND';
  const rawAnim = typeof raw.animation === 'string' && SNAKE_RE.test(raw.animation)
    ? raw.animation.slice(0, 32)
    : 'idle';
  const rawAct = typeof raw.activeCoupleActivity === 'string' && SNAKE_RE.test(raw.activeCoupleActivity)
    ? raw.activeCoupleActivity.slice(0, 32)
    : 'none';
  const expression =
    raw.expression === 'neutral' ||
    raw.expression === 'happy' ||
    raw.expression === 'shy' ||
    raw.expression === 'shocked' ||
    raw.expression === 'romantic' ||
    raw.expression === 'dizzy'
      ? raw.expression
      : 'neutral';
  const sleepPose =
    raw.sleepPose === 'sleep_chest_cuddle' ||
    raw.sleepPose === 'sleep_spooning' ||
    raw.sleepPose === 'sleep_face_to_face' ||
    raw.sleepPose === 'sleep_arm_pillow' ||
    raw.sleepPose === 'sleep_cozy_hug'
      ? raw.sleepPose
      : 'sleep_chest_cuddle';
  const holdingItem =
    raw.holdingItem === 'none' ||
    raw.holdingItem === 'cocoa' ||
    raw.holdingItem === 'coffee' ||
    raw.holdingItem === 'gift' ||
    raw.holdingItem === 'ring_box'
      ? raw.holdingItem
      : 'none';

  return {
    uid: raw.uid.replace(ID_STRIP_RE, '').slice(0, 128),
    role,
    displayName: sanitizeDisplayName(
      raw.displayName ?? '',
      role === 'BOYFRIEND' ? 'Boyfriend' : 'Girlfriend',
    ),
    x: Number(clampNumber(raw.x ?? 0, -90, 90, 0).toFixed(3)),
    y: Number(clampNumber(raw.y ?? 0, -2, 15, 0).toFixed(3)),
    z: Number(clampNumber(raw.z ?? 6.8, -90, 90, 6.8).toFixed(3)),
    yaw: Number(normalizeYawRadians(raw.yaw ?? 0, 0).toFixed(4)),
    speed: Number(clampNumber(raw.speed ?? 0, 0, 16, 0).toFixed(3)),
    animation: rawAnim as import('../types/game').AnimationState,
    expression,
    activeCoupleActivity: rawAct as import('../types/game').CoupleActivityType,
    sleepPose,
    holdingItem,
    customization: sanitizeCustomization(raw.customization, role),
    holdHandsReleaseRequested: Boolean(raw.holdHandsReleaseRequested),
    heartbeatMs: Math.round(clampNumber(raw.heartbeatMs ?? Date.now(), 0, 9e15, Date.now())),
  };
}

export function sanitizeCoupleSync(
  raw: Partial<import('../types/game').SharedCoupleSync> | undefined,
): import('../types/game').SharedCoupleSync {
  const rawAct =
    typeof raw?.activity === 'string' && SNAKE_RE.test(raw.activity)
      ? raw.activity.slice(0, 32)
      : 'none';
  const sleepPose =
    raw?.sleepPose === 'sleep_chest_cuddle' ||
    raw?.sleepPose === 'sleep_spooning' ||
    raw?.sleepPose === 'sleep_face_to_face' ||
    raw?.sleepPose === 'sleep_arm_pillow' ||
    raw?.sleepPose === 'sleep_cozy_hug'
      ? raw.sleepPose
      : 'sleep_chest_cuddle';
  const anchorId =
    typeof raw?.anchorId === 'string'
      ? raw.anchorId.replace(ID_STRIP_RE, '').slice(0, 48)
      : '';
  const startedByUid =
    typeof raw?.startedByUid === 'string'
      ? raw.startedByUid.replace(ID_STRIP_RE, '').slice(0, 128)
      : '';

  return {
    activity: rawAct as import('../types/game').CoupleActivityType,
    sleepPose,
    anchorId,
    centerX: Number(clampNumber(raw?.centerX ?? 0, -90, 90, 0).toFixed(3)),
    centerY: Number(clampNumber(raw?.centerY ?? 0, -2, 15, 0).toFixed(3)),
    centerZ: Number(clampNumber(raw?.centerZ ?? 6.8, -90, 90, 6.8).toFixed(3)),
    baseYaw: Number(normalizeYawRadians(raw?.baseYaw ?? 0, 0).toFixed(4)),
    startedByUid,
    seq: Math.max(0, Math.min(1_000_000_000, Math.round(clampNumber(raw?.seq ?? 0, 0, 1_000_000_000, 0)))),
    bfReleaseHands: Boolean(raw?.bfReleaseHands),
    gfReleaseHands: Boolean(raw?.gfReleaseHands),
  };
}

function extractErrorCodeAndMessage(error: unknown): { code: string; message: string } {
  if (typeof error === 'object' && error !== null) {
    const rec = error as { code?: unknown; message?: unknown };
    return {
      code: typeof rec.code === 'string' ? rec.code.toLowerCase() : '',
      message: typeof rec.message === 'string' ? rec.message : String(error),
    };
  }
  return { code: '', message: String(error ?? '') };
}

export function isFirestorePermissionOrExistsError(error: unknown): boolean {
  const { code, message } = extractErrorCodeAndMessage(error);
  const lowerMsg = message.toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    code === 'already-exists' ||
    code === 'firestore/already-exists' ||
    lowerMsg.includes('permission-denied') ||
    lowerMsg.includes('permission_denied') ||
    lowerMsg.includes('missing or insufficient permissions') ||
    lowerMsg.includes('already-exists') ||
    lowerMsg.includes('already exists')
  );
}

export function isFirestoreNotFoundError(error: unknown): boolean {
  const { code, message } = extractErrorCodeAndMessage(error);
  const lowerMsg = message.toLowerCase();
  return (
    code === 'not-found' ||
    code === 'firestore/not-found' ||
    lowerMsg.includes('not-found') ||
    lowerMsg.includes('no document to update')
  );
}

export function formatAuthSignInError(error: unknown): string | null {
  const { code, message } = extractErrorCodeAndMessage(error);
  const combined = `${code} ${message}`.toLowerCase();

  if (
    combined.includes('popup-closed-by-user') ||
    combined.includes('cancelled-popup-request')
  ) {
    return null;
  }
  if (combined.includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site or open the link directly in Chrome / Safari and try again.';
  }
  if (combined.includes('operation-not-supported-in-this-environment')) {
    return 'Google sign-in popup is not supported inside this in-app browser. Please open the game link directly in Chrome or Safari.';
  }
  if (combined.includes('unauthorized-domain')) {
    return 'This web address is not yet added to Firebase Authentication Authorized Domains. Add this domain in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (combined.includes('network-request-failed')) {
    return 'Network connection interrupted during Google sign-in. Check your internet connection and try again.';
  }
  if (combined.includes('user-disabled')) {
    return 'This Google account has been disabled for this app.';
  }

  return code
    ? `Google sign-in could not complete (${code}). Please try again in Chrome or Safari.`
    : 'Google sign-in could not complete. Please allow popups or open in Chrome / Safari and try again.';
}

export function parsePastedInviteText(raw: string): { roomCode: string; passcode: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support direct invite URL (?room=...&pass=...)
  if (trimmed.includes('room=') && trimmed.includes('pass=')) {
    try {
      const urlStart = trimmed.indexOf('http');
      const candidate = urlStart >= 0 ? trimmed.slice(urlStart).split(/\s+/)[0] : `https://example.com/?${trimmed.replace(/^\?/, '')}`;
      const parsed = new URL(candidate);
      const r = roomNameToRoomCode(parsed.searchParams.get('room') ?? '');
      const p = sanitizePasscode(parsed.searchParams.get('pass') ?? '');
      if (isValidRoomIdFormat(r) && isValidPasscodeFormat(p)) {
        return { roomCode: r, passcode: p };
      }
    } catch {
      // Fall through to text regex extraction
    }
  }

  // Support copied invite block ("Room Code: XXX\nPasscode: YYY")
  const codeMatch = trimmed.match(/room\s*code\s*[:=-]\s*([a-zA-Z0-9_\s-]{3,40})/i);
  const passMatch = trimmed.match(/passcode\s*[:=-]\s*([a-zA-Z0-9_\s-]{4,32})/i);
  if (codeMatch && passMatch) {
    const r = roomNameToRoomCode(codeMatch[1].split(/\r?\n/)[0] ?? '');
    const p = sanitizePasscode(passMatch[1].split(/\r?\n/)[0] ?? '');
    if (isValidRoomIdFormat(r) && isValidPasscodeFormat(p)) {
      return { roomCode: r, passcode: p };
    }
  }

  return null;
}

export function buildShareableInviteText(
  roomId: string,
  passcode: string,
  baseUrl?: string,
): string {
  const cleanRoom = roomNameToRoomCode(roomId);
  const cleanPass = sanitizePasscode(passcode);
  const lines = [
    'Together – A Christmas in Paris',
    `Room Code: ${cleanRoom}`,
    `Passcode: ${cleanPass}`,
  ];
  if (baseUrl) {
    try {
      const url = new URL(baseUrl);
      url.searchParams.set('room', cleanRoom);
      url.searchParams.set('pass', cleanPass);
      lines.push(`Join Link: ${url.toString()}`);
    } catch {
      // Omit link if baseUrl is invalid
    }
  }
  return lines.join('\n');
}


