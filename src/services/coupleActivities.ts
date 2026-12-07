import type {
  CoupleActivityType,
  CoupleProximityContext,
  FacialExpression,
  InteractableKind,
  PlayerRole,
  SelfiePoseId,
  SleepPoseId,
} from '../types/game';

export type ActivityRequirement =
  | 'anytime'
  | 'near_partner'
  | 'near_seat'
  | 'near_kitchen'
  | 'near_bathroom'
  | 'near_bed'
  | 'near_tv'
  | 'near_ice_rink';

export interface CoupleActivityMeta {
  id: Exclude<CoupleActivityType, 'none'>;
  label: string;
  shortLabel: string;
  description: string;
  allowedRole: 'BOTH' | PlayerRole;
  requirement: ActivityRequirement;
  /** False for world-object activities that trigger directly via contextual E prompts instead of the Love menu */
  showInLoveMenu: boolean;
  cooldownMs: number;
  allowMovement: boolean;
  requiresMutualRelease?: boolean;
  defaultPlayerExpression: FacialExpression;
  defaultPartnerExpression: FacialExpression;
  burstKind: 'heart' | 'gold_heart' | 'comic_star' | 'ice_sparkle';
}

export interface SleepPoseMeta {
  id: SleepPoseId;
  label: string;
  shortLabel: string;
  description: string;
}

export const SLEEP_POSES: readonly SleepPoseMeta[] = [
  {
    id: 'sleep_chest_cuddle',
    label: 'Head on Chest',
    shortLabel: 'Chest Cuddle',
    description: 'She rests her head gently on his chest while he wraps his arm around her',
  },
  {
    id: 'sleep_spooning',
    label: 'Warm Spooning',
    shortLabel: 'Spooning',
    description: 'Curled close together side-by-side with a protective embrace from behind',
  },
  {
    id: 'sleep_face_to_face',
    label: 'Face to Face',
    shortLabel: 'Face to Face',
    description: 'Foreheads close together looking peacefully into each other’s eyes',
  },
  {
    id: 'sleep_arm_pillow',
    label: 'Arm Pillow',
    shortLabel: 'Arm Pillow',
    description: 'Cozy head nestled softly on his outstretched arm pillow',
  },
  {
    id: 'sleep_cozy_hug',
    label: 'Cozy Bed Hug',
    shortLabel: 'Cozy Hug',
    description: 'Tangled closely together in a snuggly winter blanket hug',
  },
];

export const SELFIE_POSES: readonly {
  id: SelfiePoseId;
  label: string;
  playerExpression: FacialExpression;
  partnerExpression: FacialExpression;
}[] = [
  { id: 'selfie_peace', label: 'Smile & Peace', playerExpression: 'happy', partnerExpression: 'happy' },
  { id: 'selfie_heart', label: 'Heart Hands', playerExpression: 'romantic', partnerExpression: 'romantic' },
  { id: 'selfie_cheek_kiss', label: 'Cheek Kiss', playerExpression: 'romantic', partnerExpression: 'shy' },
  { id: 'selfie_hug', label: 'Warm Hug', playerExpression: 'happy', partnerExpression: 'romantic' },
  { id: 'selfie_funny', label: 'Funny Shocked', playerExpression: 'shocked', partnerExpression: 'shocked' },
  { id: 'selfie_ring', label: 'Ring Sparkle', playerExpression: 'romantic', partnerExpression: 'happy' },
];

export const COUPLE_ACTIVITIES: readonly CoupleActivityMeta[] = [
  {
    id: 'propose',
    label: 'Propose to Girlfriend',
    shortLabel: 'Propose',
    description: 'Drop onto one knee with a diamond ring box anytime',
    allowedRole: 'BOYFRIEND',
    requirement: 'anytime',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shocked',
    burstKind: 'gold_heart',
  },
  {
    id: 'slap_bf',
    label: 'Slap Boyfriend',
    shortLabel: 'Slap BF',
    description: 'Playful anime cheek slap anytime, anywhere (no cooldown)',
    allowedRole: 'GIRLFRIEND',
    requirement: 'anytime',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'shy',
    defaultPartnerExpression: 'shocked',
    burstKind: 'comic_star',
  },
  {
    id: 'hold_hands',
    label: 'Hold Hands',
    shortLabel: 'Hold Hands',
    description: 'Clasp hands naturally — every E activity you do together stays synced!',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: true,
    requiresMutualRelease: true,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'happy',
    burstKind: 'heart',
  },
  {
    id: 'walk_together',
    label: 'Walk Together',
    shortLabel: 'Walk',
    description: 'Stroll hand-in-hand across Paris until both agree to let go',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: true,
    requiresMutualRelease: true,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'romantic',
    burstKind: 'heart',
  },
  {
    id: 'kiss',
    label: 'Kiss Together',
    shortLabel: 'Kiss',
    description: 'Lean in tenderly face-to-face under the Paris lights',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
  {
    id: 'hug',
    label: 'Warm Embrace (Hug)',
    shortLabel: 'Hug',
    description: 'Wrap arms closely around each other in a warm winter hug',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'romantic',
    burstKind: 'heart',
  },
  {
    id: 'back_hug',
    label: 'Romantic Back Hug',
    shortLabel: 'Back Hug',
    description: 'Wrap both arms warmly from behind and rest your chin on their shoulder',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
  {
    id: 'cheek_kiss',
    label: 'Sweet Cheek Kiss',
    shortLabel: 'Cheek Kiss',
    description: 'Playful affectionate kiss on the cheek with a shy blush',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
  {
    id: 'forehead_kiss',
    label: 'Forehead Kiss',
    shortLabel: 'Forehead',
    description: 'Gentle tender forehead kiss while blushing shyly',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
  {
    id: 'hand_kiss',
    label: 'Chivalrous Hand Kiss',
    shortLabel: 'Hand Kiss',
    description: 'Bow gallantly and kiss your partner’s hand like Parisian royalty',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shy',
    burstKind: 'gold_heart',
  },
  {
    id: 'piggyback',
    label: 'Piggyback Ride',
    shortLabel: 'Piggyback',
    description: 'Carry your partner on your back while walking around Paris!',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: true,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'happy',
    burstKind: 'heart',
  },
  {
    id: 'pinky_promise',
    label: 'Pinky Promise',
    shortLabel: 'Pinky Promise',
    description: 'Link pinkies together and make a forever promise in Paris',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'romantic',
    burstKind: 'gold_heart',
  },
  {
    id: 'whisper_love',
    label: 'Whisper Sweet Nothings',
    shortLabel: 'Whisper',
    description: 'Lean close to their ear and whisper something romantic',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
  {
    id: 'stargaze',
    label: 'Lean on Shoulder',
    shortLabel: 'Shoulder',
    description: 'Rest head gently on shoulder watching the Paris winter sky',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'romantic',
    burstKind: 'heart',
  },
  {
    id: 'dance',
    label: 'Viennese Married Couple Waltz',
    shortLabel: 'Waltz',
    description: 'Closed ballroom rise-and-fall, natural box turn & promenade sweep',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'happy',
    burstKind: 'gold_heart',
  },
  {
    id: 'ballroom_twirl',
    label: 'Underarm Twirl & Catch',
    shortLabel: 'Twirl',
    description: 'Overhead arch lift into a 360° pirouette & sweeping waist catch',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'happy',
    burstKind: 'gold_heart',
  },
  {
    id: 'ballroom_tango',
    label: 'Parisian Midnight Tango',
    shortLabel: 'Tango',
    description: 'Closed-frame stalk strides, sharp head-snap corte & tango dip',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'romantic',
    burstKind: 'gold_heart',
  },
  {
    id: 'romantic_dip',
    label: 'Wedding Finale & Dip',
    shortLabel: 'Dip',
    description: 'Sweeping half-spin entry into a deep wedding arch dip & lift-up',
    allowedRole: 'BOTH',
    requirement: 'near_partner',
    showInLoveMenu: true,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'happy',
    burstKind: 'gold_heart',
  },
  // --- Contextual World-Object Activities (Triggered directly via E near each object/zone, NOT shown in Love menu) ---
  {
    id: 'sit_together',
    label: 'Sit Together Here',
    shortLabel: 'Sit Here',
    description: 'Sit closely on this bench, sofa, café table, or dining chair',
    allowedRole: 'BOTH',
    requirement: 'near_seat',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'romantic',
    burstKind: 'heart',
  },
  {
    id: 'ice_skate_together',
    label: 'Romantic Ice Skate',
    shortLabel: 'Ice Skate',
    description: 'Realistic pairs figure-skating spiral on Patinoire de Paris',
    allowedRole: 'BOTH',
    requirement: 'near_ice_rink',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'happy',
    burstKind: 'ice_sparkle',
  },
  {
    id: 'cook_together',
    label: 'Cook Together',
    shortLabel: 'Cook',
    description: 'Prepare a warm Christmas dinner side-by-side at the stove',
    allowedRole: 'BOTH',
    requirement: 'near_kitchen',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'happy',
    defaultPartnerExpression: 'happy',
    burstKind: 'heart',
  },
  {
    id: 'watch_tv_together',
    label: 'Watch TV Together',
    shortLabel: 'Watch TV',
    description: 'Cuddle on the living room sofa by the fireplace and TV',
    allowedRole: 'BOTH',
    requirement: 'near_tv',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'happy',
    burstKind: 'heart',
  },
  {
    id: 'sleep_together',
    label: 'Sleep Together',
    shortLabel: 'Sleep',
    description: 'Cuddle closely on the bedroom bed with multiple romantic sleep poses',
    allowedRole: 'BOTH',
    requirement: 'near_bed',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'romantic',
    defaultPartnerExpression: 'romantic',
    burstKind: 'heart',
  },
  {
    id: 'bath_together',
    label: 'Bath Together',
    shortLabel: 'Bath',
    description: 'Cozy warm steam shower moment together inside the bathroom',
    allowedRole: 'BOTH',
    requirement: 'near_bathroom',
    showInLoveMenu: false,
    cooldownMs: 0,
    allowMovement: false,
    defaultPlayerExpression: 'shy',
    defaultPartnerExpression: 'shy',
    burstKind: 'heart',
  },
];

export const EMPTY_PROXIMITY: CoupleProximityContext = {
  partnerDistance: 99,
  nearPartner: false,
  nearKitchen: false,
  nearBathroom: false,
  nearBed: false,
  nearLivingTv: false,
  nearIceRink: false,
  nearSeatLabel: null,
  nearSeatAnchorId: null,
  canThrowSnowball: true,
};

export function isBallroomActivity(activity: CoupleActivityType): boolean {
  return (
    activity === 'dance' ||
    activity === 'ballroom_twirl' ||
    activity === 'ballroom_tango' ||
    activity === 'romantic_dip'
  );
}

export function getActivityMeta(activity: CoupleActivityType): CoupleActivityMeta | null {
  if (activity === 'none') return null;
  return COUPLE_ACTIVITIES.find((a) => a.id === activity) ?? null;
}

export function canRolePerformActivity(role: PlayerRole, activity: CoupleActivityType): boolean {
  if (activity === 'none') return true;
  const meta = getActivityMeta(activity);
  if (!meta) return false;
  return meta.allowedRole === 'BOTH' || meta.allowedRole === role;
}

export function getActivitiesForRole(role: PlayerRole): CoupleActivityMeta[] {
  return COUPLE_ACTIVITIES.filter((a) => a.allowedRole === 'BOTH' || a.allowedRole === role);
}

/**
 * Pure contextual proximity gate.
 */
export function isActivityAvailableNow(
  role: PlayerRole,
  activity: CoupleActivityType,
  proximity: CoupleProximityContext,
): boolean {
  if (activity === 'none') return true;
  if (!canRolePerformActivity(role, activity)) return false;
  const meta = getActivityMeta(activity);
  if (!meta) return false;

  switch (meta.requirement) {
    case 'anytime':
      return true;
    case 'near_partner':
      return proximity.nearPartner;
    case 'near_seat':
      return Boolean(proximity.nearSeatAnchorId);
    case 'near_kitchen':
      return proximity.nearKitchen;
    case 'near_bathroom':
      return proximity.nearBathroom;
    case 'near_bed':
      return proximity.nearBed;
    case 'near_tv':
      return proximity.nearLivingTv;
    case 'near_ice_rink':
      return proximity.nearIceRink;
  }
}

export function getAvailableActivities(
  role: PlayerRole,
  proximity: CoupleProximityContext,
): CoupleActivityMeta[] {
  return getActivitiesForRole(role).filter((a) => isActivityAvailableNow(role, a.id, proximity));
}

/**
 * Returns only the partner-to-partner romantic moves shown inside the Love menu.
 * Location/object activities (Sit, Sleep, Cook, Bath, Watch TV, Ice Skate) trigger via contextual E prompts!
 */
export function getLoveMenuActivities(
  role: PlayerRole,
  proximity: CoupleProximityContext,
): CoupleActivityMeta[] {
  return getAvailableActivities(role, proximity).filter((a) => a.showInLoveMenu);
}

export interface ContextualSharedAction {
  activity: CoupleActivityType | 'share_coffee' | 'share_cocoa' | null;
  actionVerb: string | null;
}

/**
 * Pure rule mapping a nearby world interactable (`E` prompt) to a shared couple activity
 * whenever the couple is holding hands (`isHandInHand`) or standing together (`nearPartner`).
 */
export function resolveContextualInteractAction(
  kind: InteractableKind,
  isHandInHand: boolean,
  nearPartner: boolean,
): ContextualSharedAction {
  const together = isHandInHand || nearPartner;
  if (!together) return { activity: null, actionVerb: null };

  switch (kind) {
    case 'sit':
      return { activity: 'sit_together', actionVerb: 'Sit Together' };
    case 'lie':
      return { activity: 'sleep_together', actionVerb: 'Sleep Together' };
    case 'cook_stove':
      return { activity: 'cook_together', actionVerb: 'Cook Together' };
    case 'toggle_shower':
      return { activity: 'bath_together', actionVerb: 'Bath Together' };
    case 'ice_skate_rink':
      return { activity: 'ice_skate_together', actionVerb: 'Ice Skate Together' };
    case 'toggle_tv':
      return isHandInHand
        ? { activity: 'watch_tv_together', actionVerb: 'Watch TV Together' }
        : { activity: null, actionVerb: null };
    case 'coffee_drink':
      return { activity: 'share_coffee', actionVerb: 'Share Coffee Together' };
    case 'warm_drink':
      return { activity: 'share_cocoa', actionVerb: 'Share Hot Cocoa Together' };
    default:
      return { activity: null, actionVerb: null };
  }
}

/**
 * Hold hands only separates once BOTH partners confirm releasing hands.
 */
export function canReleaseHoldHands(playerRequested: boolean, partnerAgreed: boolean): boolean {
  return Boolean(playerRequested && partnerAgreed);
}

