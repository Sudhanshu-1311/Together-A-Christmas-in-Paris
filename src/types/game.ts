export type PlayerRole = 'BOYFRIEND' | 'GIRLFRIEND';

export type GameScreen = 'title' | 'playing' | 'paused';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'snowfall' | 'heavy_snowfall' | 'rain';

export type FacialExpression = 'neutral' | 'happy' | 'shy' | 'shocked' | 'romantic' | 'dizzy';

export type SleepPoseId =
  | 'sleep_chest_cuddle'
  | 'sleep_spooning'
  | 'sleep_face_to_face'
  | 'sleep_arm_pillow'
  | 'sleep_cozy_hug';

export type CoupleActivityType =
  | 'none'
  | 'kiss'
  | 'hug'
  | 'back_hug'
  | 'cheek_kiss'
  | 'hand_kiss'
  | 'forehead_kiss'
  | 'piggyback'
  | 'pinky_promise'
  | 'whisper_love'
  | 'romantic_dip'
  | 'stargaze'
  | 'hold_hands'
  | 'walk_together'
  | 'sit_together'
  | 'dance'
  | 'ballroom_twirl'
  | 'ballroom_tango'
  | 'cook_together'
  | 'watch_tv_together'
  | 'sleep_together'
  | 'bath_together'
  | 'ice_skate_together'
  | 'propose'
  | 'slap_bf';

export type SelfiePoseId =
  | 'selfie_peace'
  | 'selfie_heart'
  | 'selfie_cheek_kiss'
  | 'selfie_hug'
  | 'selfie_funny'
  | 'selfie_ring';

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'skate'
  | 'jump'
  | 'sit'
  | 'lie'
  | 'sleep_chest_cuddle'
  | 'sleep_spooning'
  | 'sleep_face_to_face'
  | 'sleep_arm_pillow'
  | 'sleep_cozy_hug'
  | 'wave'
  | 'happy_cheer'
  | 'shy_pose'
  | 'shocked_pose'
  | 'kiss'
  | 'hug'
  | 'back_hug'
  | 'cheek_kiss'
  | 'hand_kiss'
  | 'forehead_kiss'
  | 'piggyback_carry'
  | 'piggyback_ride'
  | 'pinky_promise'
  | 'whisper_love'
  | 'romantic_dip'
  | 'stargaze'
  | 'hold_hands'
  | 'dance'
  | 'ballroom_twirl'
  | 'ballroom_tango'
  | 'cook'
  | 'bath'
  | 'skate_romance'
  | 'propose_kneel'
  | 'propose_react'
  | 'slap_swing'
  | 'slap_recoil'
  | 'throw_snowball'
  | 'dizzy'
  | 'selfie_peace'
  | 'selfie_heart'
  | 'selfie_cheek_kiss'
  | 'selfie_hug'
  | 'selfie_funny'
  | 'selfie_ring';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABBCollider {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  solid: boolean;
}

export interface FloorSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Base floor elevation in meters */
  elevation: number;
  /** Optional ramp slope: interpolates from startY to endY along rampAxis */
  rampAxis?: 'x' | 'z';
  rampStartY?: number;
  rampEndY?: number;
}

export interface ZoneRect {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FurnitureAnchor {
  id: string;
  label: string;
  kind: 'bench' | 'chair' | 'sofa' | 'bed';
  seatPosition: Vec3;
  facingYaw: number;
  exitPosition: Vec3;
  interactRadius: number;
}

export type InteractableKind =
  | 'sit'
  | 'lie'
  | 'toggle_tree_lights'
  | 'toggle_lamps'
  | 'warm_drink'
  | 'coffee_drink'
  | 'market_gift'
  | 'snowman_build'
  | 'snowball_throw'
  | 'toggle_door'
  | 'toggle_window'
  | 'toggle_curtains'
  | 'toggle_house_lights'
  | 'toggle_tv'
  | 'toggle_fireplace'
  | 'toggle_fridge'
  | 'cook_stove'
  | 'toggle_shower'
  | 'toggle_wardrobe'
  | 'water_garden'
  | 'ice_skate_rink';

export interface WorldInteractable {
  id: string;
  label: string;
  actionVerb: string;
  kind: InteractableKind;
  position: Vec3;
  radius: number;
  anchorId?: string;
  targetId?: string;
}

export interface HouseObjectStates {
  frontDoorOpen: boolean;
  bathroomDoorOpen: boolean;
  balconyDoorOpen: boolean;
  curtainsOpen: boolean;
  windowsOpen: boolean;
  livingLightsOn: boolean;
  bedroomLightsOn: boolean;
  tvOn: boolean;
  fireplaceOn: boolean;
  fridgeOpen: boolean;
  stoveCooking: boolean;
  showerOn: boolean;
  wardrobeOpen: boolean;
  houseTreeLightsOn: boolean;
  gardenWaterLevel: number; // 0..3
  gardenSnowmanStage: number; // 0..3
}

export interface CharacterCustomization {
  hairColor: string;
  coatColor: string;
  scarfColor: string;
  eyeColor: string;
  hairStyle: 'classic' | 'wavy' | 'short';
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  cameraSensitivity: number;
  controlSensitivity: number;
  showTouchControls: 'auto' | 'always' | 'off';
  musicVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
}

export interface SharedWorldEnvironment {
  timeOfDay: TimeOfDay;
  weather: WeatherType;
}

export interface CoupleProximityContext {
  partnerDistance: number;
  nearPartner: boolean;
  nearKitchen: boolean;
  nearBathroom: boolean;
  nearBed: boolean;
  nearLivingTv: boolean;
  nearIceRink: boolean;
  nearSeatLabel: string | null;
  nearSeatAnchorId: string | null;
  canThrowSnowball: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  role: PlayerRole;
  activeArea: string;
  isIndoors: boolean;
  onIceRink: boolean;
  animation: AnimationState;
  expression: FacialExpression;
  activeCoupleActivity: CoupleActivityType;
  activeSleepPose: SleepPoseId;
  activeBallroomPhrase: string | null;
  position: Vec3;
  freeLookMode: boolean;
  nearbyInteractable: {
    id: string;
    label: string;
    actionVerb: string;
    kind: InteractableKind;
  } | null;
  seatedLabel: string | null;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  treeLightsOn: boolean;
  lampsOn: boolean;
  holdingItem: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box';
  parkSnowmanStage: number;
  gardenWaterLevel: number;
  statusToast: string | null;
  isRunning: boolean;
  proximity: CoupleProximityContext;
  holdHandsReleaseState: {
    playerRequested: boolean;
    partnerAgreed: boolean;
  };
  selfieMode: {
    active: boolean;
    pose: SelfiePoseId;
    hideAllUi: boolean;
  };
  snowballHits: number;
  onlinePartner: {
    active: boolean;
    displayName: string;
    distance: number;
    areaLabel: string;
  };
}

export interface SharedDecorations {
  fireplaceStockings: boolean;
  roseBouquet: boolean;
  candlelightTable: boolean;
  balconyGarland: boolean;
  giftStack: boolean;
  starProjector: boolean;
}

export const DEFAULT_SHARED_DECORATIONS: SharedDecorations = {
  fireplaceStockings: true,
  roseBouquet: true,
  candlelightTable: true,
  balconyGarland: true,
  giftStack: true,
  starProjector: false,
};

export const DEFAULT_CUSTOMIZATION_BY_ROLE: Record<PlayerRole, CharacterCustomization> = {
  GIRLFRIEND: {
    hairColor: '#613c32',
    coatColor: '#f5ede4',
    scarfColor: '#c93142',
    eyeColor: '#a85a46',
    hairStyle: 'classic',
  },
  BOYFRIEND: {
    hairColor: '#282026',
    coatColor: '#272a39',
    scarfColor: '#c93142',
    eyeColor: '#5e3d36',
    hairStyle: 'short',
  },
};

export interface SavedPlayerPosition {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface SavedControlPreferences {
  cameraSensitivity: number;
  controlSensitivity: number;
  showTouchControls: 'auto' | 'always' | 'off';
}

export interface SavedWorldState {
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  treeLightsOn: boolean;
  lampsOn: boolean;
  parkSnowmanStage: number;
}

export interface UserAccountProfile {
  uid: string;
  displayName: string;
  email: string;
  role: PlayerRole;
  roomId: string;
  customization: CharacterCustomization;
  lastPosition: SavedPlayerPosition;
  preferences: SavedControlPreferences;
}

export interface SharedCoupleSync {
  activity: CoupleActivityType;
  sleepPose: SleepPoseId;
  anchorId: string;
  centerX: number;
  centerY: number;
  centerZ: number;
  baseYaw: number;
  startedByUid: string;
  seq: number;
  bfReleaseHands: boolean;
  gfReleaseHands: boolean;
}

export const DEFAULT_SHARED_COUPLE_SYNC: SharedCoupleSync = {
  activity: 'none',
  sleepPose: 'sleep_chest_cuddle',
  anchorId: '',
  centerX: 0,
  centerY: 0,
  centerZ: 6.8,
  baseYaw: 0,
  startedByUid: '',
  seq: 0,
  bfReleaseHands: false,
  gfReleaseHands: false,
};

export interface CoupleRoomData {
  roomId: string;
  roomName: string;
  creatorUid: string;
  boyfriendUid: string;
  girlfriendUid: string;
  boyfriendName: string;
  girlfriendName: string;
  passcode: string;
  joinAttemptCode: string;
  houseStates: HouseObjectStates;
  decorations: SharedDecorations;
  worldState: SavedWorldState;
  coupleSync?: SharedCoupleSync;
}

export const DEFAULT_WORLD_STATE: SavedWorldState = {
  timeOfDay: 'night',
  weather: 'snowfall',
  treeLightsOn: true,
  lampsOn: true,
  parkSnowmanStage: 1,
};

export interface PartnerLivePresence {
  uid: string;
  role: PlayerRole;
  displayName: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  animation: AnimationState;
  expression: FacialExpression;
  activeCoupleActivity: CoupleActivityType;
  sleepPose: SleepPoseId;
  holdingItem: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box';
  customization: CharacterCustomization;
  holdHandsReleaseRequested: boolean;
  heartbeatMs: number;
}


