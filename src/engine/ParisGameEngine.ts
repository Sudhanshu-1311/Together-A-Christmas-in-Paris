import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  DEFAULT_CUSTOMIZATION_BY_ROLE,
  DEFAULT_SHARED_COUPLE_SYNC,
  DEFAULT_SHARED_DECORATIONS,
  DEFAULT_WORLD_STATE,
  type AABBCollider,
  type AnimationState,
  type CharacterCustomization,
  type CoupleActivityType,
  type CoupleProximityContext,
  type FacialExpression,
  type FloorSurface,
  type FurnitureAnchor,
  type GameScreen,
  type GameSettings,
  type HouseObjectStates,
  type HudSnapshot,
  type PartnerLivePresence,
  type PlayerRole,
  type SavedPlayerPosition,
  type SavedWorldState,
  type SelfiePoseId,
  type SharedCoupleSync,
  type SharedDecorations,
  type SleepPoseId,
  type TimeOfDay,
  type WeatherType,
  type WorldInteractable,
} from '../types/game';
import {
  canReleaseHoldHands,
  canRolePerformActivity,
  getActivityMeta,
  isActivityAvailableNow,
  resolveContextualInteractAction,
  SELFIE_POSES,
  SLEEP_POSES,
} from '../services/coupleActivities';
import {
  createHoldHandsReleaseSync,
  createNextCoupleSync,
  getLocalHoldHandsReleaseState,
  resolveRemoteCoupleSyncAction,
} from '../services/coupleSync';
import { normalizeYawRadians } from '../services/accountSanitizer';
import {
  isPartnerPresenceFresh,
  shouldBroadcastPresence,
  stepRemotePartnerPose,
} from '../services/partnerSync';
import { createAnimeCharacter, type AnimeCharacterRig } from '../character/animeCharacter';
import {
  activityToBallroomSequence,
  sampleBallroomTrajectories,
  type BallroomSequenceId,
} from '../character/ballroomChoreography';
import {
  loadCustomCharacterModel,
  type CustomAvatarController,
} from '../character/customModelLoader';
import {
  buildParisOpenWorld,
  PARIS_WAYPOINTS,
  PARIS_WORLD_BOUNDS,
  type ParisOpenWorld,
} from '../world/parisWorld';
import { buildParisNpcs, type ParisNpcSystem } from '../world/parisNpcs';
import {
  buildPrivateHouse,
  DEFAULT_HOUSE_STATES,
  type PrivateHouseInstance,
} from '../house/privateHouse';
import {
  createWeatherAndTimeSystem,
  type WeatherAndTimeSystem,
} from '../environment/weatherAndTime';
import { computeIndoorIllumination } from '../environment/indoorLighting';
import { InputManager } from '../controls/inputManager';
import { ThirdPersonCamera } from '../camera/thirdPersonCamera';
import {
  isPointInZone,
  isPositionClear,
  resolveCircleVsAABB,
  resolvePartnerFollowPosition,
  sampleFloorElevation,
  stepCharacterPhysics,
} from '../physics/collision';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onScreenChange: (screen: GameScreen) => void;
  onRoomStateDirty?: (payload: {
    houseStates: HouseObjectStates;
    decorations: SharedDecorations;
    worldState: SavedWorldState;
  }) => void;
  onCoupleSyncChange?: (sync: SharedCoupleSync) => void;
  onPresenceBroadcast?: (snapshot: Omit<PartnerLivePresence, 'uid' | 'displayName'>) => void;
}

const WALK_SPEED = 4.2;
const RUN_SPEED = 7.4;
const SKATE_SPEED = 7.6;
const PLAYER_RADIUS = 0.36;
const PLAYER_HEIGHT = 1.65;

const SPAWN_POS = { x: 0, y: 0, z: 6.8 };
const SPAWN_YAW = Math.PI; // Faces -Z directly toward the clear Eiffel Tower promenade

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Full Stage 2 Three.js Game Engine:
 * - Connected Paris Christmas Open World + 2-Story Private House & Garden
 * - Dynamic Weather (Clear, Snowfall, Heavy Snowfall, Rain) & Time-of-Day (Morning/Afternoon/Sunset/Night)
 * - Full ±87° vertical camera rotation + F2 Free-Look Mouse-Joystick toggle
 * - Multi-floor walkable stairs, open/closed doors, aligned sofa/bench/chair/bed anchors, and ice-skating glide
 */
export class ParisGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envTexture: THREE.Texture | null = null;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private world: ParisOpenWorld;
  private house: PrivateHouseInstance;
  private npcs: ParisNpcSystem;
  private weatherSystem: WeatherAndTimeSystem;

  private allColliders: AABBCollider[];
  private allFloorSurfaces: FloorSurface[];
  private allAnchors: FurnitureAnchor[];
  private allInteractables: WorldInteractable[];

  private playerRig: AnimeCharacterRig;
  private customPlayerAvatar: CustomAvatarController | null = null;
  private partnerPreviewRig: AnimeCharacterRig;

  private input: InputManager;
  private camRig: ThirdPersonCamera;

  private screen: GameScreen = 'title';
  private role: PlayerRole = 'GIRLFRIEND';
  private settings: GameSettings;

  // Player physics & state
  private position = { ...SPAWN_POS };
  private velocity = { x: 0, y: 0, z: 0 };
  private yaw = SPAWN_YAW;
  private grounded = true;
  private animation: AnimationState = 'idle';
  private expression: FacialExpression = 'neutral';
  private partnerExpression: FacialExpression = 'neutral';
  private activeCoupleActivity: CoupleActivityType = 'none';
  private activeBallroomPhrase: string | null = null;
  private lastBallroomPhrase: string | null = null;
  private activeSleepPose: SleepPoseId = 'sleep_chest_cuddle';
  private preferredSeatAnchorId: string | null = null;
  private ballroomBaseYaw = 0;
  private activityTimer = 0;
  private activityAnchorCenter = { x: 0, y: 0, z: 0 };
  private soloEmote: AnimationState | null = null;
  private soloEmoteTimer = 0;
  private seatedAnchorId: string | null = null;
  private seatedPosture: 'sit' | 'lie' = 'sit';
  private partnerSeated = false;
  private partnerAnim: AnimationState = 'idle';
  private partnerSpeed = 0;
  private waveTimer = 0;
  private freeLookMode = false;
  private isIndoors = false;
  private onIceRink = false;

  // Mutual Hold-Hands release tracking (unlinks ONLY once both confirm, survives sitting/cooking/E/WASD!)
  private holdHandsReleaseState = { playerRequested: false, partnerAgreed: false };
  private handHoldPersistent = false;

  // Live 2-player Firestore presence + authoritative coupleSync coordination state
  private localUserUid = '';
  private sharedCoupleSync: SharedCoupleSync = { ...DEFAULT_SHARED_COUPLE_SYNC };
  private lastAppliedCoupleSyncSeq = 0;
  private remotePartner: PartnerLivePresence | null = null;
  private remotePartnerLastMs = 0;
  private remotePartnerCustSig = '';
  private isApplyingRemoteActivity = false;
  private lastCameraPitchDeg = Number.NaN;
  private lastHudSignature = '';
  private lastHudPushMs = 0;
  private lastIndoorsLightingState: boolean | null = null;
  private lastHorizontalSpeed = 0;
  private lastPresenceSentMs = 0;
  private lastPresenceSent = {
    x: Number.NaN,
    y: Number.NaN,
    z: Number.NaN,
    yaw: Number.NaN,
    anim: '',
    expr: '',
    act: '',
    sleep: '',
    item: '',
    release: false,
    custSig: '',
  };

  // Clean Couple Selfie Mode state
  private selfieMode: { active: boolean; pose: SelfiePoseId; hideAllUi: boolean } = {
    active: false,
    pose: 'selfie_peace',
    hideAllUi: false,
  };
  private selfieCamPos = new THREE.Vector3();
  private selfieCamLookAt = new THREE.Vector3();

  // Interactive Snowball Fight + Dizzy (Chakkar) state
  private snowballHits = 0;
  private playerThrowTimer = 0;
  private playerDizzyTimer = 0;
  private partnerDizzyTimer = 0;
  private partnerReturnThrowTimer = 0;
  private snowballs: Array<{
    mesh: THREE.Mesh;
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    fromPlayer: boolean;
    life: number;
  }> = [];
  private snowballGeo: THREE.SphereGeometry | null = null;
  private snowballMat: THREE.MeshStandardMaterial | null = null;

  // Lightweight 3D romantic/comic emote particles (hearts, golden sparkles, slap stars)
  private emoteParticles: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
  }> = [];
  private emoteParticleGeo: THREE.OctahedronGeometry | null = null;
  private emoteParticleMats: Record<'heart' | 'gold_heart' | 'comic_star' | 'ice_sparkle', THREE.MeshBasicMaterial> | null = null;
  private burstSpawnAccum = 0;

  // Interactive world & house state
  private customization: CharacterCustomization = { ...DEFAULT_CUSTOMIZATION_BY_ROLE.GIRLFRIEND };
  private houseStates: HouseObjectStates = { ...DEFAULT_HOUSE_STATES };
  private decorations: SharedDecorations = { ...DEFAULT_SHARED_DECORATIONS };
  private treeLightsOn = true;
  private lampsOn = true;
  private holdingItem: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box' = 'none';
  private parkSnowmanStage = 1;
  private statusToast: string | null = null;
  private toastTimer = 0;
  private isRunning = false;

  // Loop & lifecycle
  private running = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudSyncAccum = 0;
  private contextLost = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialRole: PlayerRole,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.role = initialRole;
    this.settings = { ...initialSettings };
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.scene = new THREE.Scene();

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.15, 260);

    const startLow = this.settings.graphicsQuality === 'low';
    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !startLow,
        powerPreference: startLow ? 'default' : 'high-performance',
      });
    } catch {
      this.renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'default',
      });
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !startLow;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // GPU Post-Processing Anime Bloom is initialized lazily only on Medium/High graphics
    if (!this.isSoftwareGl && !startLow) {
      this.ensureComposer();
    }

    // Studio RoomEnvironment reflection map (guarded so low-end GPUs never fail startup)
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTexture;
      pmrem.dispose();
    } catch {
      this.envTexture = null;
    }

    // Dynamic 3-Point Paris Lighting Rig (driven by WeatherAndTimeSystem)
    this.hemiLight = new THREE.HemisphereLight('#7d9ed8', '#293247', 0.85);
    this.hemiLight.position.set(0, 50, 0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#cddcf8', 1.45);
    this.keyLight.position.set(18, 30, 18);
    this.keyLight.castShadow = !this.isSoftwareGl && !startLow;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const d = 38;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#6f97e6', 0.52);
    this.rimLight.position.set(-22, 16, -28);
    this.scene.add(this.rimLight);

    // 1. Weather & Time-of-Day System
    this.weatherSystem = createWeatherAndTimeSystem(
      this.scene,
      this.renderer,
      this.hemiLight,
      this.keyLight,
      this.rimLight,
    );
    this.scene.add(this.weatherSystem.group);

    // 2. Full Connected Paris Christmas Open World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildParisOpenWorld(maxAniso);
    this.scene.add(this.world.group);

    // 3. Interactive 2-Story Private House & Garden (with high-anisotropy anime textures)
    this.house = buildPrivateHouse(maxAniso);
    this.scene.add(this.house.group);

    // 4. Living Parisian NPCs strolling boulevards & ice-skating
    this.npcs = buildParisNpcs();
    this.scene.add(this.npcs.group);

    // Unified physics & interaction registries
    this.allColliders = [...this.world.colliders, ...this.house.colliders];
    this.allFloorSurfaces = [...this.house.floorSurfaces];
    this.allAnchors = [...this.world.anchors, ...this.house.anchors];
    this.allInteractables = [...this.world.interactables, ...this.house.interactables];

    this.applyQualitySettings(this.settings.graphicsQuality);

    // Playable anime avatar & partner preview avatar
    this.playerRig = createAnimeCharacter(this.role);
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    this.scene.add(this.playerRig.root);

    const partnerRole: PlayerRole = this.role === 'GIRLFRIEND' ? 'BOYFRIEND' : 'GIRLFRIEND';
    this.partnerPreviewRig = createAnimeCharacter(partnerRole);
    this.partnerPreviewRig.root.position.set(-1.6, 0, 5.2);
    this.partnerPreviewRig.root.rotation.y = 0.78;
    this.scene.add(this.partnerPreviewRig.root);

    // Camera & Input
    this.camRig = new ThirdPersonCamera();
    this.camRig.resetBehindPlayer(this.yaw);

    this.input = new InputManager({
      onPauseToggle: () => {
        if (this.screen === 'playing') this.setScreen('paused');
        else if (this.screen === 'paused') this.setScreen('playing');
      },
      onTitleStart: () => {
        if (this.screen === 'title') this.startGame();
      },
      onFreeLookChange: (active) => {
        this.freeLookMode = active;
        this.showToast(
          active
            ? 'F2 Mouse Look ON · Move mouse to rotate camera (Press F2 to unlock)'
            : 'F2 Mouse Look OFF',
        );
        this.pushHudSnapshot();
      },
      isPlaying: () => this.screen === 'playing',
      isTitle: () => this.screen === 'title',
    });
    this.input.setSensitivities(
      this.settings.cameraSensitivity,
      this.settings.controlSensitivity,
    );
    this.input.attach(this.renderer.domElement);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Immediate first frame so Title Screen is never blank
    this.camRig.updateTitleTour(this.camera, 0, 0.016);
    if (!this.isSoftwareGl && this.settings.graphicsQuality !== 'low') {
      this.renderer.compile(this.scene, this.camera);
    }
    this.renderer.render(this.scene, this.camera);

    this.pushHudSnapshot();
  }

  /**
   * Loads a custom user-supplied .glb / .gltf / .vrm 3D character model as the active avatar.
   */
  async loadCustomAvatar(url: string): Promise<void> {
    const loaded = await loadCustomCharacterModel(url, this.role);
    if (this.customPlayerAvatar) {
      this.scene.remove(this.customPlayerAvatar.root);
      this.customPlayerAvatar.dispose();
    }
    this.customPlayerAvatar = loaded;
    this.playerRig.root.visible = false;
    loaded.root.position.set(this.position.x, this.position.y, this.position.z);
    loaded.root.rotation.y = this.yaw;
    this.scene.add(loaded.root);
    this.showToast('Custom 3D character model loaded!');
    this.pushHudSnapshot();
  }

  startLoop(): void {
    if (this.running) return;
    this.running = true;
    this.lastTimestamp = performance.now();
    this.tick();
  }

  startGame(): void {
    this.setScreen('playing');
    this.input.clearAll();
    this.camRig.resetBehindPlayer(this.yaw);
    this.camRig.updateGameplay(this.camera, this.position, false, this.allColliders, 0.016);
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this.showToast('Welcome to Paris · Open Love for couple activities & expressions');
    this.pushHudSnapshot();
  }

  setScreen(next: GameScreen): void {
    this.screen = next;
    document.body.dataset.state = next;
    if (next !== 'playing') {
      this.input.setFreeLook(false);
      this.input.clearAll();
    }
    this.callbacks.onScreenChange(next);
    this.pushHudSnapshot();
  }

  setRole(nextRole: PlayerRole, nextCustomization?: CharacterCustomization): void {
    const resolvedCustomization = nextCustomization
      ? { ...nextCustomization }
      : { ...DEFAULT_CUSTOMIZATION_BY_ROLE[nextRole] };
    const sameRole = nextRole === this.role;
    const sameCustomization =
      this.customization.hairColor === resolvedCustomization.hairColor &&
      this.customization.coatColor === resolvedCustomization.coatColor &&
      this.customization.scarfColor === resolvedCustomization.scarfColor &&
      this.customization.eyeColor === resolvedCustomization.eyeColor &&
      this.customization.hairStyle === resolvedCustomization.hairStyle;

    if (sameRole && sameCustomization) {
      return;
    }

    this.role = nextRole;
    this.customization = resolvedCustomization;

    this.scene.remove(this.playerRig.root);
    this.playerRig.dispose();
    this.playerRig = createAnimeCharacter(this.role, this.customization);
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    this.playerRig.setHeldItem(this.holdingItem);
    this.playerRig.root.visible = !this.customPlayerAvatar;
    this.scene.add(this.playerRig.root);

    if (!sameRole) {
      const prevPartnerPos = this.partnerPreviewRig.root.position.clone();
      const prevPartnerRotY = this.partnerPreviewRig.root.rotation.y;
      this.scene.remove(this.partnerPreviewRig.root);
      this.partnerPreviewRig.dispose();
      const partnerRole: PlayerRole = this.role === 'GIRLFRIEND' ? 'BOYFRIEND' : 'GIRLFRIEND';
      this.partnerPreviewRig = createAnimeCharacter(partnerRole);
      this.partnerPreviewRig.root.position.copy(prevPartnerPos);
      this.partnerPreviewRig.root.rotation.y = prevPartnerRotY;
      this.scene.add(this.partnerPreviewRig.root);
    }

    if (this.activeCoupleActivity !== 'none' && !canRolePerformActivity(this.role, this.activeCoupleActivity)) {
      this.stopCoupleActivity(true, true);
    }

    const isBath = this.activeCoupleActivity === 'bath_together';
    this.playerRig.setBathAttire(isBath);
    this.partnerPreviewRig.setBathAttire(isBath);
    this.playerRig.setExpression(this.expression);
    this.partnerPreviewRig.setExpression(this.partnerExpression);
    this.pushHudSnapshot();
  }

  setExpression(next: FacialExpression): void {
    this.expression = next;
    this.playerRig.setExpression(next);
    const labels: Record<FacialExpression, string> = {
      neutral: 'Neutral',
      happy: 'Happy',
      shy: 'Shy',
      shocked: 'Shocked',
      romantic: 'Romantic',
      dizzy: 'Dizzy',
    };
    this.showToast(`Expression: ${labels[next]}`);
    this.pushHudSnapshot();
  }

  triggerSoloEmote(emote: 'wave' | 'happy_cheer' | 'shy_pose' | 'shocked_pose' | 'dance'): void {
    if (this.screen !== 'playing') return;
    if (this.activeCoupleActivity !== 'none') {
      this.stopCoupleActivity(true);
    }
    this.seatedAnchorId = null;
    this.soloEmote = emote;
    this.soloEmoteTimer = emote === 'dance' ? 6.0 : 2.8;

    if (emote === 'happy_cheer') {
      this.expression = 'happy';
      this.playerRig.setExpression('happy');
      this.spawnEmoteBurst('gold_heart', this.position, 6);
    } else if (emote === 'shy_pose') {
      this.expression = 'shy';
      this.playerRig.setExpression('shy');
      this.spawnEmoteBurst('heart', this.position, 4);
    } else if (emote === 'shocked_pose') {
      this.expression = 'shocked';
      this.playerRig.setExpression('shocked');
      this.spawnEmoteBurst('comic_star', this.position, 5);
    } else if (emote === 'dance') {
      this.expression = 'romantic';
      this.playerRig.setExpression('romantic');
      this.spawnEmoteBurst('gold_heart', this.position, 5);
    } else {
      this.expression = 'happy';
      this.playerRig.setExpression('happy');
    }
    this.pushHudSnapshot();
  }

  private applyIndoorLightingBudget(): void {
    const isUpperFloor = this.position.y >= 3.0;
    const budget = computeIndoorIllumination(
      this.houseStates,
      this.weatherSystem.getTimeOfDay(),
      isUpperFloor,
      this.house.getOpenWindowRatio(),
    );
    this.weatherSystem.setIndoorLightLevel(budget.level);
  }

  private applySleepPoseLayout(): void {
    const bedL = this.allAnchors.find((a) => a.id === 'bed_left');
    const bedR = this.allAnchors.find((a) => a.id === 'bed_right');
    const centerX = bedL && bedR ? (bedL.seatPosition.x + bedR.seatPosition.x) * 0.5 : 1.8;
    const bedY = bedL ? bedL.seatPosition.y : 4.42;
    const bedZ = bedL ? bedL.seatPosition.z : 37.35;
    const bedYaw = bedL ? bedL.facingYaw : Math.PI;

    // Close cuddly couple mattress coordinates (Boyfriend on West -X, Girlfriend on East +X)
    const offsets: Record<SleepPoseId, { bfDx: number; bfDz: number; gfDx: number; gfDz: number }> = {
      sleep_chest_cuddle: { bfDx: -0.22, bfDz: 0.07, gfDx: 0.11, gfDz: -0.02 },
      sleep_spooning: { bfDx: -0.18, bfDz: 0.05, gfDx: 0.13, gfDz: -0.01 },
      sleep_face_to_face: { bfDx: -0.23, bfDz: 0.02, gfDx: 0.22, gfDz: 0.02 },
      sleep_arm_pillow: { bfDx: -0.26, bfDz: 0.07, gfDx: 0.13, gfDz: 0.0 },
      sleep_cozy_hug: { bfDx: -0.18, bfDz: 0.03, gfDx: 0.16, gfDz: 0.01 },
    };

    const o = offsets[this.activeSleepPose];
    const bfPos = { x: centerX + o.bfDx, y: bedY, z: bedZ + o.bfDz };
    const gfPos = { x: centerX + o.gfDx, y: bedY, z: bedZ + o.gfDz };

    if (this.role === 'BOYFRIEND') {
      this.position = { ...bfPos };
      this.partnerPreviewRig.root.position.set(gfPos.x, gfPos.y, gfPos.z);
    } else {
      this.position = { ...gfPos };
      this.partnerPreviewRig.root.position.set(bfPos.x, bfPos.y, bfPos.z);
    }
    this.yaw = bedYaw;
    this.partnerPreviewRig.root.rotation.y = bedYaw;
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    this.animation = this.activeSleepPose;
    this.partnerAnim = this.activeSleepPose;
  }

  setSleepPose(pose: SleepPoseId): void {
    this.activeSleepPose = pose;
    if (this.activeCoupleActivity === 'sleep_together') {
      this.applySleepPoseLayout();
      for (let i = 0; i < 6; i++) {
        this.playerRig.updateAnimation(this.activeSleepPose, 0.05, this.elapsed + i * 0.05, 0, 0, 0);
        this.partnerPreviewRig.updateAnimation(this.activeSleepPose, 0.05, this.elapsed + i * 0.05, 0, 0, 0);
      }
      const meta = SLEEP_POSES.find((p) => p.id === pose);
      if (meta) {
        this.showToast(`Sleep Pose: ${meta.label}`);
      }
      if (!this.isApplyingRemoteActivity) {
        this.emitCoupleSync(
          createNextCoupleSync(this.sharedCoupleSync, {
            activity: 'sleep_together',
            sleepPose: pose,
            anchorId: 'bed_left',
            centerX: 1.78,
            centerY: 4.42,
            centerZ: 37.35,
            baseYaw: Math.PI,
            startedByUid: this.localUserUid,
          }),
        );
      }
      if (!this.contextLost) {
        this.renderFrame();
      }
    }
    this.pushHudSnapshot(true);
  }

  computeProximityContext(): CoupleProximityContext {
    const px = this.partnerPreviewRig.root.position.x;
    const py = this.partnerPreviewRig.root.position.y;
    const pz = this.partnerPreviewRig.root.position.z;
    const partnerDistance = Math.hypot(
      this.position.x - px,
      (this.position.y - py) * 1.4,
      this.position.z - pz,
    );

    const nearPartner =
      partnerDistance <= 3.6 ||
      this.activeCoupleActivity === 'hold_hands' ||
      this.activeCoupleActivity === 'walk_together' ||
      this.activeCoupleActivity === 'piggyback' ||
      activityToBallroomSequence(this.activeCoupleActivity) !== null;

    let nearSeatAnchor: FurnitureAnchor | null = null;
    let bestSeatDistSq = 3.8 * 3.8;
    for (const anchor of this.allAnchors) {
      if (anchor.kind === 'bed') continue;
      if (Math.abs(anchor.seatPosition.y - this.position.y) > 1.5) continue;
      const dx = this.position.x - anchor.seatPosition.x;
      const dz = this.position.z - anchor.seatPosition.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestSeatDistSq) {
        bestSeatDistSq = dSq;
        nearSeatAnchor = anchor;
      }
    }

    const nearKitchen =
      this.position.y < 1.5 &&
      Math.hypot(this.position.x - 6.0, this.position.z - 32.2) <= 4.2;

    const nearBathroom =
      this.position.y < 1.5 &&
      Math.hypot(this.position.x - 6.7, this.position.z - 38.6) <= 3.8;

    const nearBed =
      this.position.y >= 2.8 &&
      Math.hypot(this.position.x - 1.8, this.position.z - 37.35) <= 4.6;

    const nearLivingTv =
      this.position.y < 1.5 &&
      Math.hypot(this.position.x - -1.2, this.position.z - 35.6) <= 5.0;

    const rink = this.world.iceRinkZone;
    const nearIceRink =
      this.position.y < 0.8 &&
      this.position.x >= rink.minX - 4.5 &&
      this.position.x <= rink.maxX + 4.5 &&
      this.position.z >= rink.minZ - 4.5 &&
      this.position.z <= rink.maxZ + 4.5;

    const canThrowSnowball = !this.isIndoors && !this.selfieMode.active;

    return {
      partnerDistance,
      nearPartner,
      nearKitchen,
      nearBathroom,
      nearBed,
      nearLivingTv,
      nearIceRink,
      nearSeatLabel: nearSeatAnchor ? nearSeatAnchor.label : null,
      nearSeatAnchorId: nearSeatAnchor ? nearSeatAnchor.id : null,
      canThrowSnowball,
    };
  }

  private findClearActivitySpot(
    baseX: number,
    baseY: number,
    baseZ: number,
    clearRadius = 0.95,
  ): { x: number; y: number; z: number } {
    if (isPositionClear({ x: baseX, y: baseY, z: baseZ }, clearRadius, PLAYER_HEIGHT, this.allColliders)) {
      return { x: baseX, y: baseY, z: baseZ };
    }
    const rings = [1.25, 1.85, 2.45];
    for (const r of rings) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const cx = baseX + Math.cos(ang) * r;
        const cz = baseZ + Math.sin(ang) * r;
        const floorY = sampleFloorElevation(cx, cz, baseY, this.allFloorSurfaces);
        if (Math.abs(floorY - baseY) > 0.35) continue;
        if (isPositionClear({ x: cx, y: floorY, z: cz }, clearRadius, PLAYER_HEIGHT, this.allColliders)) {
          return { x: cx, y: floorY, z: cz };
        }
      }
    }
    return { x: baseX, y: baseY, z: baseZ };
  }

  private placeCoupleOnSeat(anchor: FurnitureAnchor): void {
    if (anchor.kind === 'sofa') {
      const sofaL = this.allAnchors.find((a) => a.id === 'sofa_left');
      const sofaR = this.allAnchors.find((a) => a.id === 'sofa_right');
      const primary = anchor.id === 'sofa_right' && sofaR ? sofaR : sofaL ?? anchor;
      const secondary = primary.id === 'sofa_left' ? sofaR : sofaL;
      this.position = { ...primary.seatPosition };
      this.yaw = primary.facingYaw;
      this.seatedAnchorId = primary.id;
      this.seatedPosture = 'sit';
      if (secondary) {
        this.partnerPreviewRig.root.position.set(
          secondary.seatPosition.x,
          secondary.seatPosition.y,
          secondary.seatPosition.z,
        );
        this.partnerPreviewRig.root.rotation.y = secondary.facingYaw;
        this.partnerSeated = true;
      }
      return;
    }

    if (anchor.kind === 'chair') {
      let sibling: FurnitureAnchor | null = null;
      let bestDist = 2.8;
      for (const a of this.allAnchors) {
        if (a.kind !== 'chair' || a.id === anchor.id) continue;
        if (Math.abs(a.seatPosition.y - anchor.seatPosition.y) > 0.8) continue;
        const d = Math.hypot(
          a.seatPosition.x - anchor.seatPosition.x,
          a.seatPosition.z - anchor.seatPosition.z,
        );
        if (d < bestDist) {
          bestDist = d;
          sibling = a;
        }
      }
      this.position = { ...anchor.seatPosition };
      this.yaw = anchor.facingYaw;
      this.seatedAnchorId = anchor.id;
      this.seatedPosture = 'sit';
      if (sibling) {
        this.partnerPreviewRig.root.position.set(
          sibling.seatPosition.x,
          sibling.seatPosition.y,
          sibling.seatPosition.z,
        );
        this.partnerPreviewRig.root.rotation.y = sibling.facingYaw;
        this.partnerSeated = true;
      } else {
        const latX = Math.cos(anchor.facingYaw);
        const latZ = -Math.sin(anchor.facingYaw);
        this.partnerPreviewRig.root.position.set(
          anchor.seatPosition.x + latX * 0.62,
          anchor.seatPosition.y,
          anchor.seatPosition.z + latZ * 0.62,
        );
        this.partnerPreviewRig.root.rotation.y = anchor.facingYaw;
        this.partnerSeated = true;
      }
      return;
    }

    // Bench: seat player and partner side-by-side along the bench's true lateral axis
    const latX = Math.cos(anchor.facingYaw);
    const latZ = -Math.sin(anchor.facingYaw);
    const side = this.role === 'GIRLFRIEND' ? 1 : -1;
    this.position = {
      x: anchor.seatPosition.x + latX * (0.35 * side),
      y: anchor.seatPosition.y,
      z: anchor.seatPosition.z + latZ * (0.35 * side),
    };
    this.yaw = anchor.facingYaw;
    this.seatedAnchorId = anchor.id;
    this.seatedPosture = 'sit';
    this.partnerPreviewRig.root.position.set(
      anchor.seatPosition.x - latX * (0.35 * side),
      anchor.seatPosition.y,
      anchor.seatPosition.z - latZ * (0.35 * side),
    );
    this.partnerPreviewRig.root.rotation.y = anchor.facingYaw;
    this.partnerSeated = true;
  }

  callPartnerHere(): void {
    if (this.screen !== 'playing') return;
    const forwardX = Math.sin(this.yaw);
    const forwardZ = Math.cos(this.yaw);
    const targetX = this.position.x + forwardX * 1.45;
    const targetZ = this.position.z + forwardZ * 1.45;
    const spot = this.findClearActivitySpot(targetX, this.position.y, targetZ, 0.52);
    this.partnerPreviewRig.root.position.set(spot.x, spot.y, spot.z);
    this.partnerPreviewRig.root.rotation.y = Math.atan2(
      this.position.x - spot.x,
      this.position.z - spot.z,
    );
    this.partnerDizzyTimer = 0;
    this.partnerExpression = 'happy';
    this.partnerPreviewRig.setExpression('happy');
    this.spawnEmoteBurst('heart', spot, 5);
    this.showToast('Your partner walked right over to join you!');
    this.pushHudSnapshot();
  }

  requestReleaseHoldHands(): void {
    if (this.activeCoupleActivity !== 'hold_hands' && this.activeCoupleActivity !== 'walk_together') {
      return;
    }

    if (this.isRemotePartnerOnline() && this.callbacks.onCoupleSyncChange) {
      const { nextSync, bothAgreed } = createHoldHandsReleaseSync(
        this.sharedCoupleSync,
        this.role,
        this.localUserUid,
      );
      this.emitCoupleSync(nextSync);
      if (bothAgreed) {
        this.handHoldPersistent = false;
        this.isApplyingRemoteActivity = true;
        try {
          this.stopCoupleActivity(false, true, true);
        } finally {
          this.isApplyingRemoteActivity = false;
        }
        this.showToast('Both of you agreed to let go of hands');
      } else {
        this.holdHandsReleaseState = getLocalHoldHandsReleaseState(nextSync, this.role);
        this.showToast('You asked to let go — waiting for partner to also agree!');
        this.pushHudSnapshot(true);
      }
      this.emitPresenceIfNeeded(true);
      return;
    }

    this.holdHandsReleaseState.playerRequested = true;
    if (canReleaseHoldHands(this.holdHandsReleaseState.playerRequested, this.holdHandsReleaseState.partnerAgreed)) {
      this.handHoldPersistent = false;
      this.stopCoupleActivity(false, true, true);
      this.showToast('Both of you agreed to let go of hands');
    } else {
      this.showToast('You asked to let go — waiting for partner to also agree!');
      this.pushHudSnapshot(true);
    }
    this.emitPresenceIfNeeded(true);
  }

  confirmPartnerReleaseHoldHands(): void {
    if (this.activeCoupleActivity !== 'hold_hands' && this.activeCoupleActivity !== 'walk_together') {
      return;
    }
    this.holdHandsReleaseState.partnerAgreed = true;
    if (canReleaseHoldHands(this.holdHandsReleaseState.playerRequested, this.holdHandsReleaseState.partnerAgreed)) {
      this.handHoldPersistent = false;
      this.stopCoupleActivity(false, true, true);
      this.showToast('Both of you agreed to let go of hands');
    } else {
      this.showToast('Partner is ready to let go — tap "You: Let Go" to release!');
      this.pushHudSnapshot(true);
    }
    this.emitPresenceIfNeeded(true);
  }

  throwSnowball(): void {
    if (this.screen !== 'playing' || this.selfieMode.active) return;
    if (this.isIndoors) {
      this.showToast('Step outside into snowy Paris to throw snowballs!');
      this.pushHudSnapshot();
      return;
    }
    if (this.seatedAnchorId) {
      const anchor = this.allAnchors.find((a) => a.id === this.seatedAnchorId);
      if (anchor) this.position = { ...anchor.exitPosition };
      this.seatedAnchorId = null;
    }
    if (
      this.activeCoupleActivity !== 'none' &&
      this.activeCoupleActivity !== 'hold_hands' &&
      this.activeCoupleActivity !== 'walk_together'
    ) {
      this.stopCoupleActivity(true, true);
    }

    const px = this.partnerPreviewRig.root.position.x;
    const py = this.partnerPreviewRig.root.position.y;
    const pz = this.partnerPreviewRig.root.position.z;
    const dx = px - this.position.x;
    const dz = pz - this.position.z;
    const dist = Math.hypot(dx, dz);

    let aimX = Math.sin(this.yaw);
    let aimZ = Math.cos(this.yaw);
    let speed = 13.5;
    let vy = 3.2;

    if (dist > 0.35 && dist <= 22) {
      aimX = dx / dist;
      aimZ = dz / dist;
      this.yaw = Math.atan2(aimX, aimZ);
      const flightTime = Math.max(0.24, Math.min(1.05, dist / 14.5));
      speed = dist / flightTime;
      const startY = this.position.y + 1.38;
      const targetY = py + 1.32;
      vy = (targetY - startY + 0.5 * 11.5 * flightTime * flightTime) / flightTime;
    }

    this.spawnSnowballProjectile(
      this.position.x + aimX * 0.45,
      this.position.y + 1.38,
      this.position.z + aimZ * 0.45,
      aimX * speed,
      vy,
      aimZ * speed,
      true,
    );
    this.playerThrowTimer = 0.48;
    this.showToast('Threw a snowball!');
    this.pushHudSnapshot();
  }

  private spawnSnowballProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    fromPlayer: boolean,
  ): void {
    if (!this.snowballGeo) {
      this.snowballGeo = new THREE.SphereGeometry(0.11, 10, 8);
      this.snowballMat = new THREE.MeshStandardMaterial({
        color: '#f5fbff',
        roughness: 0.72,
        emissive: '#cce4ff',
        emissiveIntensity: 0.25,
      });
    }
    const mesh = new THREE.Mesh(this.snowballGeo, this.snowballMat!);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.snowballs.push({ mesh, x, y, z, vx, vy, vz, fromPlayer, life: 0 });
  }

  private updateSnowballs(dt: number): void {
    const gravity = -11.5;
    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const b = this.snowballs[i];
      b.life += dt;
      b.vy += gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.life > 2.6 || b.y <= 0.08;

      if (!remove && b.fromPlayer) {
        const px = this.partnerPreviewRig.root.position.x;
        const py = this.partnerPreviewRig.root.position.y + 1.15;
        const pz = this.partnerPreviewRig.root.position.z;
        const hitDist = Math.hypot(b.x - px, (b.y - py) * 0.65, b.z - pz);
        if (hitDist < 0.76) {
          remove = true;
          this.snowballHits += 1;
          this.partnerDizzyTimer = 3.6;
          this.partnerReturnThrowTimer = 4.2;
          this.partnerExpression = 'dizzy';
          this.partnerPreviewRig.setExpression('dizzy');
          this.partnerAnim = 'dizzy';
          this.spawnEmoteBurst('ice_sparkle', { x: px, y: py + 0.15, z: pz }, 10);
          this.spawnEmoteBurst('comic_star', { x: px, y: py + 0.35, z: pz }, 9);
          this.showToast(`Direct snowball hit! Partner got dizzy (Chakkar)! Hits: ${this.snowballHits}`);
          this.pushHudSnapshot();
        }
      } else if (!remove && !b.fromPlayer) {
        const hitDist = Math.hypot(
          b.x - this.position.x,
          (b.y - (this.position.y + 1.15)) * 0.65,
          b.z - this.position.z,
        );
        if (hitDist < 0.72) {
          remove = true;
          this.playerDizzyTimer = 2.4;
          this.expression = 'dizzy';
          this.playerRig.setExpression('dizzy');
          this.spawnEmoteBurst('ice_sparkle', this.position, 8);
          this.spawnEmoteBurst('comic_star', this.position, 8);
          this.showToast('Splash! Partner threw a snowball back — you feel dizzy!');
          this.pushHudSnapshot();
        }
      }

      if (remove) {
        if (b.y <= 0.1) {
          this.spawnEmoteBurst('ice_sparkle', { x: b.x, y: 0.1, z: b.z }, 4);
        }
        this.scene.remove(b.mesh);
        this.snowballs.splice(i, 1);
      }
    }
  }

  enterSelfieMode(): void {
    if (this.screen !== 'playing') return;
    const proximity = this.computeProximityContext();
    if (!proximity.nearPartner) {
      this.showToast('Walk close to your partner (or tap Call Partner Here) to take a couple selfie!');
      this.pushHudSnapshot();
      return;
    }

    if (this.activeCoupleActivity !== 'none') {
      this.stopCoupleActivity(true, true);
    }
    this.playerRig.setBathAttire(false);
    this.partnerPreviewRig.setBathAttire(false);
    if (this.seatedAnchorId) {
      const anchor = this.allAnchors.find((a) => a.id === this.seatedAnchorId);
      if (anchor) this.position = { ...anchor.exitPosition };
      this.seatedAnchorId = null;
    }

    this.input.setFreeLook(false);
    this.soloEmote = null;
    this.soloEmoteTimer = 0;
    this.partnerDizzyTimer = 0;
    this.playerDizzyTimer = 0;
    for (const p of this.emoteParticles) {
      this.scene.remove(p.mesh);
    }
    this.emoteParticles.length = 0;
    for (const b of this.snowballs) {
      this.scene.remove(b.mesh);
    }
    this.snowballs.length = 0;

    // Choose a clean open camera direction facing the couple without wall obstruction
    const baseSpot = this.findClearActivitySpot(this.position.x, this.position.y, this.position.z, 0.72);
    let bestFacingYaw = this.yaw;
    for (let k = 0; k < 4; k++) {
      const candYaw = this.yaw + k * (Math.PI / 2);
      const testCamX = baseSpot.x + Math.sin(candYaw) * 2.15;
      const testCamZ = baseSpot.z + Math.cos(candYaw) * 2.15;
      if (isPositionClear({ x: testCamX, y: baseSpot.y, z: testCamZ }, 0.35, 1.5, this.allColliders)) {
        bestFacingYaw = candYaw;
        break;
      }
    }

    const fwdX = Math.sin(bestFacingYaw);
    const fwdZ = Math.cos(bestFacingYaw);
    const rightX = Math.cos(bestFacingYaw);
    const rightZ = -Math.sin(bestFacingYaw);

    // Boyfriend stands on local -X (-0.27m), Girlfriend stands on local +X (+0.27m)
    const playerSide = this.role === 'GIRLFRIEND' ? 1 : -1;
    this.position = {
      x: baseSpot.x + rightX * (0.27 * playerSide),
      y: baseSpot.y,
      z: baseSpot.z + rightZ * (0.27 * playerSide),
    };
    this.yaw = bestFacingYaw;
    this.partnerPreviewRig.root.position.set(
      baseSpot.x - rightX * (0.27 * playerSide),
      baseSpot.y,
      baseSpot.z - rightZ * (0.27 * playerSide),
    );
    this.partnerPreviewRig.root.rotation.y = bestFacingYaw;

    this.selfieCamPos.set(
      baseSpot.x + fwdX * 2.05,
      baseSpot.y + 1.38,
      baseSpot.z + fwdZ * 2.05,
    );
    this.selfieCamLookAt.set(baseSpot.x, baseSpot.y + 1.24, baseSpot.z);

    this.selfieMode = {
      active: true,
      pose: 'selfie_peace',
      hideAllUi: false,
    };
    this.setSelfiePose('selfie_peace');
    this.showToast('Couple Selfie Mode — pick poses or tap Pure Screen for zero UI!');
    this.pushHudSnapshot();
  }

  setSelfiePose(pose: SelfiePoseId): void {
    if (!this.selfieMode.active) return;
    this.selfieMode.pose = pose;
    const poseMeta = SELFIE_POSES.find((p) => p.id === pose);
    if (poseMeta) {
      this.expression = poseMeta.playerExpression;
      this.partnerExpression = poseMeta.partnerExpression;
      this.playerRig.setExpression(this.expression);
      this.partnerPreviewRig.setExpression(this.partnerExpression);
    }

    if (pose === 'selfie_ring') {
      if (this.role === 'BOYFRIEND') {
        this.holdingItem = 'ring_box';
        this.playerRig.setHeldItem('ring_box');
      } else {
        this.partnerPreviewRig.setHeldItem('ring_box');
      }
    } else {
      if (this.holdingItem === 'ring_box') {
        this.holdingItem = 'none';
        this.playerRig.setHeldItem('none');
      }
      this.partnerPreviewRig.setHeldItem('none');
    }

    this.animation = pose;
    this.partnerAnim = pose;
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;

    for (let i = 0; i < 6; i++) {
      this.playerRig.updateAnimation(pose, 0.05, this.elapsed + i * 0.05, 0, 0, 0);
      this.partnerPreviewRig.updateAnimation(pose, 0.05, this.elapsed + i * 0.05, 0, 0, 0);
    }
    this.camera.position.copy(this.selfieCamPos);
    this.camera.lookAt(this.selfieCamLookAt);
    if (!this.contextLost) {
      this.renderFrame();
    }
    this.pushHudSnapshot();
  }

  toggleSelfieHideUi(): void {
    if (!this.selfieMode.active) return;
    this.selfieMode.hideAllUi = !this.selfieMode.hideAllUi;
    this.pushHudSnapshot();
  }

  exitSelfieMode(): void {
    if (!this.selfieMode.active) return;
    this.selfieMode.active = false;
    this.selfieMode.hideAllUi = false;
    if (this.holdingItem === 'ring_box') {
      this.holdingItem = 'none';
      this.playerRig.setHeldItem('none');
    }
    this.partnerPreviewRig.setHeldItem('none');
    this.expression = 'neutral';
    this.partnerExpression = 'neutral';
    this.playerRig.setExpression('neutral');
    this.partnerPreviewRig.setExpression('neutral');
    this.animation = 'idle';
    this.partnerAnim = 'idle';
    this.camRig.resetBehindPlayer(this.yaw);
    this.pushHudSnapshot();
  }

  captureCleanSelfieDataUrl(): string | null {
    if (this.contextLost) return null;
    this.renderer.render(this.scene, this.camera);
    try {
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  private applyBallroomFloorFrame(seqId: BallroomSequenceId, timeSec: number, emitHudOnPhraseChange: boolean): void {
    const floor = sampleBallroomTrajectories(seqId, timeSec);
    const cosB = Math.cos(this.ballroomBaseYaw);
    const sinB = Math.sin(this.ballroomBaseYaw);

    const leadWx = this.activityAnchorCenter.x + floor.leadX * cosB + floor.leadZ * sinB;
    const leadWz = this.activityAnchorCenter.z - floor.leadX * sinB + floor.leadZ * cosB;
    const leadWYaw = floor.leadYaw + this.ballroomBaseYaw;

    const followWx = this.activityAnchorCenter.x + floor.followX * cosB + floor.followZ * sinB;
    const followWz = this.activityAnchorCenter.z - floor.followX * sinB + floor.followZ * cosB;
    const followWYaw = floor.followYaw + this.ballroomBaseYaw;

    if (this.role === 'BOYFRIEND') {
      this.position.x = leadWx;
      this.position.y = this.activityAnchorCenter.y;
      this.position.z = leadWz;
      this.yaw = leadWYaw;
      this.partnerPreviewRig.root.position.set(followWx, this.activityAnchorCenter.y, followWz);
      this.partnerPreviewRig.root.rotation.y = followWYaw;
      if (this.expression !== floor.leadExpression) {
        this.expression = floor.leadExpression;
        this.playerRig.setExpression(this.expression);
      }
      if (this.partnerExpression !== floor.followExpression) {
        this.partnerExpression = floor.followExpression;
        this.partnerPreviewRig.setExpression(this.partnerExpression);
      }
    } else {
      this.position.x = followWx;
      this.position.y = this.activityAnchorCenter.y;
      this.position.z = followWz;
      this.yaw = followWYaw;
      this.partnerPreviewRig.root.position.set(leadWx, this.activityAnchorCenter.y, leadWz);
      this.partnerPreviewRig.root.rotation.y = leadWYaw;
      if (this.expression !== floor.followExpression) {
        this.expression = floor.followExpression;
        this.playerRig.setExpression(this.expression);
      }
      if (this.partnerExpression !== floor.leadExpression) {
        this.partnerExpression = floor.leadExpression;
        this.partnerPreviewRig.setExpression(this.partnerExpression);
      }
    }

    this.activeBallroomPhrase = floor.phraseLabel;
    if (floor.phraseLabel !== this.lastBallroomPhrase) {
      this.lastBallroomPhrase = floor.phraseLabel;
      if (floor.highlightBurst) {
        this.spawnEmoteBurst(floor.highlightBurst, this.activityAnchorCenter, 4);
      }
      if (emitHudOnPhraseChange) {
        this.pushHudSnapshot();
      }
    }
  }

  startCoupleActivity(activity: CoupleActivityType, remoteSync?: SharedCoupleSync): void {
    if (activity === 'none') {
      this.stopCoupleActivity(false, true);
      return;
    }
    if (this.selfieMode.active) {
      this.exitSelfieMode();
    }
    const isRemoteTrigger = Boolean(remoteSync);
    if (!isRemoteTrigger && !canRolePerformActivity(this.role, activity)) {
      if (activity === 'propose') {
        this.showToast('Only Boyfriend can propose!');
      } else if (activity === 'slap_bf') {
        this.showToast('Only Girlfriend can slap Boyfriend!');
      }
      this.pushHudSnapshot(true);
      return;
    }

    const meta = getActivityMeta(activity);
    if (!meta) return;

    const proximity = this.computeProximityContext();
    if (!isRemoteTrigger && !isActivityAvailableNow(this.role, activity, proximity)) {
      const hintMap: Record<typeof meta.requirement, string> = {
        anytime: '',
        near_partner: 'Walk close to your partner (or tap Call Partner Here) first!',
        near_seat: 'Walk close to any bench, sofa, café table, or dining chair to sit together!',
        near_kitchen: 'Walk into the House Kitchen near the stove to cook together!',
        near_bathroom: 'Walk into the House Bathroom to enjoy a warm bath together!',
        near_bed: 'Go upstairs next to the 2nd Floor Bedroom bed to sleep together!',
        near_tv: 'Walk near the Living Room Sofa & TV to watch TV together!',
        near_ice_rink: 'Walk near the Patinoire de Paris Ice Rink to skate together!',
      };
      this.showToast(hintMap[meta.requirement] || 'Walk closer first!');
      this.pushHudSnapshot(true);
      return;
    }

    if (remoteSync) {
      if (remoteSync.anchorId) {
        this.preferredSeatAnchorId = remoteSync.anchorId;
      }
      if (activity === 'sleep_together') {
        this.activeSleepPose = remoteSync.sleepPose;
      }
    }

    const wasBallroom = activityToBallroomSequence(this.activeCoupleActivity) !== null;
    this.soloEmote = null;
    this.soloEmoteTimer = 0;
    this.seatedAnchorId = null;
    this.partnerSeated = false;
    this.partnerDizzyTimer = 0;
    this.playerDizzyTimer = 0;
    this.velocity = { x: 0, y: 0, z: 0 };
    this.grounded = true;
    this.activeCoupleActivity = activity;
    if (activity === 'hold_hands' || activity === 'walk_together') {
      this.handHoldPersistent = true;
    }
    this.activeBallroomPhrase = null;
    this.lastBallroomPhrase = null;
    this.activityTimer = 0;
    this.burstSpawnAccum = 0;
    this.holdHandsReleaseState = remoteSync
      ? getLocalHoldHandsReleaseState(remoteSync, this.role)
      : { playerRequested: false, partnerAgreed: false };

    // Clear ring box unless proposing
    if (this.holdingItem === 'ring_box' && activity !== 'propose') {
      this.holdingItem = 'none';
      this.playerRig.setHeldItem('none');
    }

    // Apply modest PG-13 bath attire (undergarments/swimwear) ONLY during bath_together, and restore winter coats for everything else
    const isBathActivity = activity === 'bath_together';
    this.playerRig.setBathAttire(isBathActivity);
    this.partnerPreviewRig.setBathAttire(isBathActivity);

    const swappedRoleMirror =
      (activity === 'propose' && this.role === 'GIRLFRIEND') ||
      (activity === 'slap_bf' && this.role === 'BOYFRIEND');
    this.expression = swappedRoleMirror ? meta.defaultPartnerExpression : meta.defaultPlayerExpression;
    this.partnerExpression = swappedRoleMirror ? meta.defaultPlayerExpression : meta.defaultPartnerExpression;
    this.playerRig.setExpression(this.expression);
    this.partnerPreviewRig.setExpression(this.partnerExpression);

    const placeFaceToFaceClear = (dist: number) => {
      const baseX = remoteSync ? remoteSync.centerX : this.position.x;
      const baseY = remoteSync ? remoteSync.centerY : this.position.y;
      const baseZ = remoteSync ? remoteSync.centerZ : this.position.z;
      const spot = remoteSync
        ? { x: baseX, y: baseY, z: baseZ }
        : this.findClearActivitySpot(baseX, baseY, baseZ, 0.72);
      this.position = { ...spot };
      let bestYaw = remoteSync ? normalizeYawRadians(remoteSync.baseYaw + Math.PI, this.yaw) : this.yaw;
      if (!remoteSync) {
        for (let k = 0; k < 4; k++) {
          const candYaw = this.yaw + k * (Math.PI / 2);
          const px = spot.x + Math.sin(candYaw) * dist;
          const pz = spot.z + Math.cos(candYaw) * dist;
          if (isPositionClear({ x: px, y: spot.y, z: pz }, 0.34, PLAYER_HEIGHT, this.allColliders)) {
            bestYaw = candYaw;
            break;
          }
        }
      }
      this.yaw = bestYaw;
      this.partnerPreviewRig.root.position.set(
        spot.x + Math.sin(bestYaw) * dist,
        spot.y,
        spot.z + Math.cos(bestYaw) * dist,
      );
      this.partnerPreviewRig.root.rotation.y = bestYaw + Math.PI;
    };

    const forwardX = Math.sin(this.yaw);
    const forwardZ = Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const partnerSide = this.role === 'GIRLFRIEND' ? -1 : 1;

    switch (activity) {
      case 'propose': {
        const isProposer = this.role === 'BOYFRIEND';
        if (isProposer) {
          this.holdingItem = 'ring_box';
          this.playerRig.setHeldItem('ring_box');
        } else {
          this.partnerPreviewRig.setHeldItem('ring_box');
        }
        placeFaceToFaceClear(0.92);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.85;
        this.camRig.snapToCurrentAngle();
        this.animation = isProposer ? 'propose_kneel' : 'propose_react';
        this.partnerAnim = isProposer ? 'propose_react' : 'propose_kneel';
        this.spawnEmoteBurst('gold_heart', this.position, 12);
        this.showToast(
          isProposer
            ? 'Will you marry me? Girlfriend is shocked and thrilled!'
            : 'Your Boyfriend is proposing to you with a diamond ring!',
        );
        break;
      }

      case 'slap_bf': {
        const isSlapper = this.role === 'GIRLFRIEND';
        placeFaceToFaceClear(0.72);
        this.camRig.yaw = this.yaw - Math.PI * 0.48;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.65;
        this.camRig.snapToCurrentAngle();
        this.animation = isSlapper ? 'slap_swing' : 'slap_recoil';
        this.partnerAnim = isSlapper ? 'slap_recoil' : 'slap_swing';
        this.spawnEmoteBurst('comic_star', {
          x: this.partnerPreviewRig.root.position.x,
          y: this.partnerPreviewRig.root.position.y + 0.25,
          z: this.partnerPreviewRig.root.position.z,
        }, 10);
        this.showToast(
          isSlapper
            ? 'Slap! Boyfriend got a playful anime cheek slap!'
            : 'Ouch! Girlfriend gave you a playful anime cheek slap!',
        );
        break;
      }

      case 'kiss': {
        placeFaceToFaceClear(0.52);
        this.camRig.yaw = this.yaw - Math.PI * 0.48;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.55;
        this.camRig.snapToCurrentAngle();
        this.animation = 'kiss';
        this.partnerAnim = 'kiss';
        this.spawnEmoteBurst('heart', this.position, 10);
        this.showToast('Sharing a romantic kiss in Paris');
        break;
      }

      case 'hug': {
        placeFaceToFaceClear(0.42);
        this.camRig.yaw = this.yaw - Math.PI * 0.45;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.55;
        this.camRig.snapToCurrentAngle();
        this.animation = 'hug';
        this.partnerAnim = 'hug';
        this.spawnEmoteBurst('heart', this.position, 10);
        this.showToast('Wrapped in a warm winter embrace');
        break;
      }

      case 'back_hug': {
        const spot = this.findClearActivitySpot(this.position.x, this.position.y, this.position.z, 0.72);
        this.position = { ...spot };
        const bfBehindSign = this.role === 'BOYFRIEND' ? 1 : -1;
        // Boyfriend hugs Girlfriend warmly from behind!
        this.partnerPreviewRig.root.position.set(
          spot.x + forwardX * (0.34 * bfBehindSign),
          spot.y,
          spot.z + forwardZ * (0.34 * bfBehindSign),
        );
        this.partnerPreviewRig.root.rotation.y = this.yaw;
        this.camRig.yaw = this.yaw - Math.PI * 0.44;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.55;
        this.camRig.snapToCurrentAngle();
        this.animation = 'back_hug';
        this.partnerAnim = 'back_hug';
        this.spawnEmoteBurst('heart', this.position, 10);
        this.showToast('Warm romantic back hug with chin resting on shoulder');
        break;
      }

      case 'cheek_kiss': {
        placeFaceToFaceClear(0.48);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.5;
        this.camRig.snapToCurrentAngle();
        this.animation = 'cheek_kiss';
        this.partnerAnim = 'cheek_kiss';
        this.spawnEmoteBurst('heart', this.position, 10);
        this.showToast('Sweet affectionate cheek kiss!');
        break;
      }

      case 'forehead_kiss': {
        placeFaceToFaceClear(0.48);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.5;
        this.camRig.snapToCurrentAngle();
        this.animation = 'forehead_kiss';
        this.partnerAnim = 'forehead_kiss';
        this.spawnEmoteBurst('heart', this.position, 10);
        this.showToast('A tender forehead kiss under the Paris lights');
        break;
      }

      case 'hand_kiss': {
        placeFaceToFaceClear(0.66);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.14;
        this.camRig.distance = 2.65;
        this.camRig.snapToCurrentAngle();
        this.animation = 'hand_kiss';
        this.partnerAnim = 'hand_kiss';
        this.spawnEmoteBurst('gold_heart', this.position, 10);
        this.showToast('A gallant Parisian hand kiss!');
        break;
      }

      case 'piggyback': {
        this.partnerPreviewRig.root.position.set(
          this.position.x - forwardX * 0.24,
          this.position.y + 0.48,
          this.position.z - forwardZ * 0.24,
        );
        this.partnerPreviewRig.root.rotation.y = this.yaw;
        this.animation = 'piggyback_carry';
        this.partnerAnim = 'piggyback_ride';
        this.spawnEmoteBurst('heart', this.position, 9);
        this.showToast('Piggyback Ride! Walk around Paris together!');
        break;
      }

      case 'pinky_promise': {
        placeFaceToFaceClear(0.62);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.55;
        this.camRig.snapToCurrentAngle();
        this.animation = 'pinky_promise';
        this.partnerAnim = 'pinky_promise';
        this.spawnEmoteBurst('gold_heart', this.position, 10);
        this.showToast('Pinky Promise — forever together in Paris!');
        break;
      }

      case 'whisper_love': {
        placeFaceToFaceClear(0.46);
        this.camRig.yaw = this.yaw - Math.PI * 0.46;
        this.camRig.pitch = 0.12;
        this.camRig.distance = 2.5;
        this.camRig.snapToCurrentAngle();
        this.animation = 'whisper_love';
        this.partnerAnim = 'whisper_love';
        this.spawnEmoteBurst('heart', this.position, 9);
        this.showToast('Whispering sweet romantic nothings');
        break;
      }

      case 'dance':
      case 'ballroom_twirl':
      case 'ballroom_tango':
      case 'romantic_dip': {
        const seqId = activityToBallroomSequence(activity)!;
        if (remoteSync) {
          this.activityAnchorCenter = {
            x: remoteSync.centerX,
            y: remoteSync.centerY,
            z: remoteSync.centerZ,
          };
          this.ballroomBaseYaw = remoteSync.baseYaw;
        } else if (!wasBallroom) {
          // Pick a wide collider-free ballroom floor spot so spins, strides & dips never clip benches/walls
          const midX = (this.position.x + this.partnerPreviewRig.root.position.x) * 0.5;
          const midZ = (this.position.z + this.partnerPreviewRig.root.position.z) * 0.5;
          this.activityAnchorCenter = this.findClearActivitySpot(midX, this.position.y, midZ, 1.25);
          // Choose an unobstructed scenic camera orientation facing the ballroom side profile
          this.ballroomBaseYaw = 0;
          for (let k = 0; k < 4; k++) {
            const candYaw = k * (Math.PI / 2);
            const testCamX = this.activityAnchorCenter.x + Math.sin(candYaw + 0.14) * 3.35;
            const testCamZ = this.activityAnchorCenter.z + Math.cos(candYaw + 0.14) * 3.35;
            if (
              isPositionClear(
                { x: testCamX, y: this.activityAnchorCenter.y, z: testCamZ },
                0.4,
                1.6,
                this.allColliders,
              )
            ) {
              this.ballroomBaseYaw = candYaw;
              break;
            }
          }
        }
        this.applyBallroomFloorFrame(seqId, 0, false);
        this.camRig.yaw = this.ballroomBaseYaw + 0.14;
        this.camRig.pitch = 0.14;
        this.camRig.distance = 3.35;
        this.camRig.snapToCurrentAngle();
        this.animation = activity;
        this.partnerAnim = activity;
        this.statusToast = null;
        this.toastTimer = 0;
        this.spawnEmoteBurst('gold_heart', this.activityAnchorCenter, 5);
        break;
      }

      case 'stargaze': {
        const follow = resolvePartnerFollowPosition({
          playerPos: this.position,
          playerYaw: this.yaw,
          currentPartnerPos: {
            x: this.position.x + rightX * (0.44 * partnerSide),
            y: this.position.y,
            z: this.position.z + rightZ * (0.44 * partnerSide),
          },
          partnerSide,
          preferredSpacing: 0.44,
          colliders: this.allColliders,
          floorSurfaces: this.allFloorSurfaces,
          dt: 0.05,
        });
        this.partnerPreviewRig.root.position.set(follow.position.x, follow.position.y, follow.position.z);
        this.partnerPreviewRig.root.rotation.y = this.yaw;
        this.camRig.yaw = this.yaw + Math.PI * 0.85;
        this.camRig.pitch = 0.08;
        this.camRig.distance = 2.75;
        this.camRig.snapToCurrentAngle();
        this.animation = 'stargaze';
        this.partnerAnim = 'stargaze';
        this.spawnEmoteBurst('heart', this.position, 8);
        this.showToast('Leaning gently on each other watching the Paris winter sky');
        break;
      }

      case 'hold_hands':
      case 'walk_together': {
        // Collision-safe side-by-side holding-hands placement (never overlaps walls or furniture)
        const follow = resolvePartnerFollowPosition({
          playerPos: this.position,
          playerYaw: this.yaw,
          currentPartnerPos: {
            x: this.position.x + rightX * (0.54 * partnerSide),
            y: this.position.y,
            z: this.position.z + rightZ * (0.54 * partnerSide),
          },
          partnerSide,
          preferredSpacing: 0.54,
          colliders: this.allColliders,
          floorSurfaces: this.allFloorSurfaces,
          dt: 0.05,
        });
        this.partnerPreviewRig.root.position.set(follow.position.x, follow.position.y, follow.position.z);
        this.partnerPreviewRig.root.rotation.y = this.yaw;
        this.animation = 'hold_hands';
        this.partnerAnim = 'hold_hands';
        this.spawnEmoteBurst('heart', this.position, 7);
        this.showToast(
          activity === 'walk_together'
            ? 'Walking hand-in-hand · Press E near seats, bed, stove, bath, coffee, or ice rink to do it together!'
            : 'Holding hands · Press E near any shared activity to do it together!',
        );
        break;
      }

      case 'sit_together': {
        const chosenAnchorId = this.preferredSeatAnchorId ?? proximity.nearSeatAnchorId;
        this.preferredSeatAnchorId = null;
        const nearestAnchor = chosenAnchorId
          ? this.allAnchors.find((a) => a.id === chosenAnchorId)
          : null;
        if (nearestAnchor) {
          this.placeCoupleOnSeat(nearestAnchor);
          this.isIndoors = isPointInZone(this.position.x, this.position.z, this.house.indoorZone);
          this.applyIndoorLightingBudget();
          this.camRig.resetBehindPlayer(this.yaw + Math.PI * 0.72);
          this.camRig.distance = 3.5;
          this.spawnEmoteBurst('heart', this.position, 8);
          this.showToast(`Sitting closely together on ${nearestAnchor.label}`);
        }
        break;
      }

      case 'cook_together': {
        this.position = { x: 5.95, y: 0, z: 31.85 };
        this.yaw = Math.PI / 2;
        this.partnerPreviewRig.root.position.set(5.95, 0, 32.72);
        this.partnerPreviewRig.root.rotation.y = Math.PI / 2;
        this.isIndoors = true;
        this.houseStates.stoveCooking = true;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.notifyRoomDirty();
        this.camRig.yaw = -Math.PI * 0.65;
        this.camRig.pitch = 0.16;
        this.camRig.distance = 3.4;
        this.spawnEmoteBurst('heart', this.position, 8);
        this.showToast('Cooking Christmas treats together in the kitchen');
        break;
      }

      case 'watch_tv_together': {
        const sofaL = this.allAnchors.find((a) => a.id === 'sofa_left');
        if (sofaL) this.placeCoupleOnSeat(sofaL);
        this.isIndoors = true;
        this.houseStates.tvOn = true;
        this.houseStates.fireplaceOn = true;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.notifyRoomDirty();
        this.camRig.yaw = Math.PI + 0.35;
        this.camRig.pitch = 0.16;
        this.camRig.distance = 3.7;
        this.spawnEmoteBurst('heart', this.position, 8);
        this.showToast('Cuddling on the sofa watching TV together');
        break;
      }

      case 'sleep_together': {
        this.seatedAnchorId = 'bed_left';
        this.seatedPosture = 'lie';
        this.partnerSeated = true;
        this.isIndoors = true;
        this.applySleepPoseLayout();
        this.applyIndoorLightingBudget();
        this.camRig.yaw = Math.PI - 0.42;
        this.camRig.pitch = 0.46;
        this.camRig.distance = 3.35;
        this.camRig.snapToCurrentAngle();
        const poseMeta = SLEEP_POSES.find((p) => p.id === this.activeSleepPose);
        this.spawnEmoteBurst('heart', { x: 1.8, y: 4.42, z: 37.35 }, 8);
        this.showToast(
          `Sleeping closely (${poseMeta?.label ?? 'Head on Chest'}) · Drag up/down to rotate camera or switch sleep poses!`,
        );
        break;
      }

      case 'bath_together': {
        this.position = { x: 6.42, y: 0, z: 38.45 };
        this.yaw = 0.55;
        this.partnerPreviewRig.root.position.set(7.02, 0, 38.78);
        this.partnerPreviewRig.root.rotation.y = -2.55;
        this.isIndoors = true;
        this.houseStates.showerOn = true;
        this.houseStates.bathroomDoorOpen = false;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.notifyRoomDirty();
        this.camRig.yaw = -0.7;
        this.camRig.pitch = 0.16;
        this.camRig.distance = 2.65;
        this.spawnEmoteBurst('heart', this.position, 9);
        this.showToast('Enjoying a warm cozy steam bath together');
        break;
      }

      case 'ice_skate_together': {
        this.activityAnchorCenter = { x: 29.0, y: 0, z: -7.0 };
        this.position = { x: 29.0 + 3.2, y: 0, z: -7.0 };
        this.yaw = 0;
        this.isIndoors = false;
        this.onIceRink = true;
        this.partnerPreviewRig.root.position.set(29.0 + 2.62, 0, -7.0);
        this.partnerPreviewRig.root.rotation.y = 0;
        this.camRig.yaw = 0.32;
        this.camRig.pitch = 0.18;
        this.camRig.distance = 4.4;
        this.camRig.snapToCurrentAngle();
        this.animation = 'skate_romance';
        this.partnerAnim = 'skate_romance';
        this.spawnEmoteBurst('ice_sparkle', this.position, 12);
        this.showToast('Romantic pairs figure-skating on Patinoire de Paris!');
        break;
      }
    }

    if (
      activity === 'cook_together' ||
      activity === 'watch_tv_together' ||
      activity === 'sleep_together' ||
      activity === 'bath_together' ||
      activity === 'sit_together'
    ) {
      this.camRig.snapToCurrentAngle();
      if (activity === 'cook_together') {
        this.animation = 'cook';
        this.partnerAnim = 'cook';
      } else if (activity === 'watch_tv_together' || activity === 'sit_together') {
        this.animation = 'sit';
        this.partnerAnim = 'sit';
      } else if (activity === 'sleep_together') {
        this.animation = this.activeSleepPose;
        this.partnerAnim = this.activeSleepPose;
      } else if (activity === 'bath_together') {
        this.animation = 'bath';
        this.partnerAnim = 'bath';
      }
    }

    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;

    const isBallroom = activityToBallroomSequence(activity) !== null;
    const isSleep = activity === 'sleep_together';
    // Warm-up pose and snap camera immediately so frame 1 displays the exact couple scene with zero lag
    for (let i = 0; i < 6; i++) {
      const sampleTime = isBallroom ? 0 : this.elapsed + i * 0.05;
      this.playerRig.updateAnimation(this.animation, 0.05, sampleTime, 0, 0, 0);
      this.partnerPreviewRig.updateAnimation(this.partnerAnim, 0.05, sampleTime, 0, 0, 0);
    }
    this.camRig.updateGameplay(
      this.camera,
      isBallroom
        ? this.activityAnchorCenter
        : isSleep
          ? { x: 1.78, y: 4.42, z: 37.35 }
          : this.position,
      false,
      this.allColliders,
      0.016,
      isSleep ? { anchorHeightOffset: 0.42, floorClearOffset: -0.22, isLying: true } : undefined,
    );
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }

    if (!this.isApplyingRemoteActivity) {
      const syncCenter = isBallroom
        ? this.activityAnchorCenter
        : isSleep
          ? { x: 1.78, y: 4.42, z: 37.35 }
          : this.position;
      this.emitCoupleSync(
        createNextCoupleSync(this.sharedCoupleSync, {
          activity,
          sleepPose: this.activeSleepPose,
          anchorId: this.seatedAnchorId ?? '',
          centerX: syncCenter.x,
          centerY: syncCenter.y,
          centerZ: syncCenter.z,
          baseYaw: isBallroom ? this.ballroomBaseYaw : this.yaw,
          startedByUid: this.localUserUid,
        }),
      );
    }

    this.pushHudSnapshot(true);
    this.emitPresenceIfNeeded(true);
  }

  private resumePersistentHoldHands(toastMsg?: string): void {
    const partnerSide: -1 | 1 = this.role === 'GIRLFRIEND' ? -1 : 1;
    const follow = resolvePartnerFollowPosition({
      playerPos: this.position,
      playerYaw: this.yaw,
      currentPartnerPos: {
        x: this.partnerPreviewRig.root.position.x,
        y: this.partnerPreviewRig.root.position.y,
        z: this.partnerPreviewRig.root.position.z,
      },
      partnerSide,
      preferredSpacing: 0.54,
      partnerRadius: 0.34,
      partnerHeight: PLAYER_HEIGHT,
      colliders: this.allColliders,
      floorSurfaces: this.allFloorSurfaces,
      dt: 0.5,
    });
    this.partnerPreviewRig.root.position.set(follow.position.x, follow.position.y, follow.position.z);
    this.partnerPreviewRig.root.rotation.y = this.yaw;

    this.seatedAnchorId = null;
    this.seatedPosture = 'sit';
    this.partnerSeated = false;
    this.preferredSeatAnchorId = null;
    this.activeCoupleActivity = 'hold_hands';
    this.handHoldPersistent = true;
    this.activeBallroomPhrase = null;
    this.lastBallroomPhrase = null;
    this.activityTimer = 0;
    this.holdHandsReleaseState = { playerRequested: false, partnerAgreed: false };
    this.animation = 'hold_hands';
    this.partnerAnim = 'hold_hands';
    this.expression = 'romantic';
    this.partnerExpression = 'romantic';
    this.playerRig.setExpression('romantic');
    this.partnerPreviewRig.setExpression('romantic');
    if (toastMsg) {
      this.showToast(toastMsg);
    }
    if (!this.isApplyingRemoteActivity) {
      this.emitCoupleSync(
        createNextCoupleSync(this.sharedCoupleSync, {
          activity: 'hold_hands',
          sleepPose: this.activeSleepPose,
          anchorId: '',
          centerX: this.position.x,
          centerY: this.position.y,
          centerZ: this.position.z,
          baseYaw: this.yaw,
          startedByUid: this.localUserUid,
        }),
      );
    }
    this.pushHudSnapshot(true);
    this.emitPresenceIfNeeded(true);
  }

  stopCoupleActivity(silent = false, force = false, releaseHands = false): void {
    if (this.activeCoupleActivity === 'none') return;

    const prevActivity = this.activeCoupleActivity;
    if (releaseHands) {
      this.handHoldPersistent = false;
    }

    // Hold hands / Walk together strictly stays linked until BOTH partners agree!
    if (prevActivity === 'hold_hands' || prevActivity === 'walk_together') {
      if (
        !force &&
        !canReleaseHoldHands(this.holdHandsReleaseState.playerRequested, this.holdHandsReleaseState.partnerAgreed)
      ) {
        this.requestReleaseHoldHands();
        return;
      }
      this.handHoldPersistent = false;
    }

    // Immediately restore winter outfits if exiting bath_together
    this.playerRig.setBathAttire(false);
    this.partnerPreviewRig.setBathAttire(false);

    if (this.seatedAnchorId) {
      const anchor = this.allAnchors.find((a) => a.id === this.seatedAnchorId);
      if (anchor) {
        this.position = { ...anchor.exitPosition };
        this.yaw = anchor.facingYaw;
      }
      this.seatedAnchorId = null;
      this.seatedPosture = 'sit';
    }
    this.partnerSeated = false;
    this.preferredSeatAnchorId = null;
    if (this.holdingItem === 'ring_box') {
      this.holdingItem = 'none';
      this.playerRig.setHeldItem('none');
    }
    // If ending piggyback, set partner cleanly on the floor behind/beside player with solid collision check
    if (prevActivity === 'piggyback') {
      const safeSpot = this.findClearActivitySpot(
        this.position.x - Math.sin(this.yaw) * 0.85,
        this.position.y,
        this.position.z - Math.cos(this.yaw) * 0.85,
        0.45,
      );
      this.partnerPreviewRig.root.position.set(safeSpot.x, safeSpot.y, safeSpot.z);
    }

    // If the couple was holding hands before sitting / cooking / sleeping / bathing,
    // standing up or moving with WASD/E resumes holding hands seamlessly without separating!
    if (
      this.handHoldPersistent &&
      !releaseHands &&
      prevActivity !== 'hold_hands' &&
      prevActivity !== 'walk_together'
    ) {
      this.resumePersistentHoldHands(silent ? undefined : 'Still holding hands!');
      return;
    }

    this.activeCoupleActivity = 'none';
    this.activeBallroomPhrase = null;
    this.lastBallroomPhrase = null;
    this.activityTimer = 0;
    this.holdHandsReleaseState = { playerRequested: false, partnerAgreed: false };
    this.partnerAnim = 'idle';
    this.partnerExpression = 'neutral';
    this.partnerPreviewRig.setExpression('neutral');
    if (!silent) {
      this.showToast('Ended couple activity');
    }
    if (!this.isApplyingRemoteActivity) {
      this.emitCoupleSync(
        createNextCoupleSync(this.sharedCoupleSync, {
          activity: 'none',
          sleepPose: this.activeSleepPose,
          anchorId: '',
          centerX: this.position.x,
          centerY: this.position.y,
          centerZ: this.position.z,
          baseYaw: this.yaw,
          startedByUid: this.localUserUid,
        }),
      );
    }
    this.pushHudSnapshot(true);
    this.emitPresenceIfNeeded(true);
  }

  private spawnEmoteBurst(
    kind: 'heart' | 'gold_heart' | 'comic_star' | 'ice_sparkle',
    origin: { x: number; y: number; z: number },
    count: number,
  ): void {
    if (!this.emoteParticleGeo) {
      this.emoteParticleGeo = new THREE.OctahedronGeometry(0.065, 0);
      this.emoteParticleMats = {
        heart: new THREE.MeshBasicMaterial({ color: '#ff5d8f' }),
        gold_heart: new THREE.MeshBasicMaterial({ color: '#ffd166' }),
        comic_star: new THREE.MeshBasicMaterial({ color: '#ffe047' }),
        ice_sparkle: new THREE.MeshBasicMaterial({ color: '#9ee8ff' }),
      };
    }
    const mat = this.emoteParticleMats![kind];
    for (let i = 0; i < count; i++) {
      if (this.emoteParticles.length >= 42) {
        const oldest = this.emoteParticles.shift();
        if (oldest) this.scene.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(this.emoteParticleGeo, mat);
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      const spread = kind === 'gold_heart' ? 0.58 + Math.random() * 0.42 : 0.28 + Math.random() * 0.5;
      mesh.position.set(
        origin.x + Math.cos(angle) * spread,
        origin.y + (kind === 'gold_heart' ? 1.55 : 1.35) + Math.random() * 0.42,
        origin.z + Math.sin(angle) * spread,
      );
      if (kind === 'comic_star') {
        mesh.scale.set(1.25, 1.25, 0.45);
      } else {
        mesh.scale.set(1.0, 1.25, 0.65);
      }
      this.scene.add(mesh);
      this.emoteParticles.push({
        mesh,
        vx: Math.cos(angle) * (kind === 'comic_star' ? 1.2 : 0.35),
        vy: kind === 'comic_star' ? 0.95 + Math.random() * 0.5 : 0.65 + Math.random() * 0.45,
        vz: Math.sin(angle) * (kind === 'comic_star' ? 1.2 : 0.35),
        life: 0,
        maxLife: kind === 'comic_star' ? 0.95 : 1.75,
      });
    }
  }

  private updateEmoteParticles(dt: number): void {
    for (let i = this.emoteParticles.length - 1; i >= 0; i--) {
      const p = this.emoteParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.emoteParticles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.y += dt * 3.4;
      const remain = 1 - p.life / p.maxLife;
      const s = Math.max(0.05, remain);
      p.mesh.scale.setScalar(s);
    }
  }

  setCustomization(nextCustomization: CharacterCustomization): void {
    this.setRole(this.role, nextCustomization);
  }

  applyDecorations(nextDecorations: SharedDecorations, emitDirty = true): void {
    this.decorations = { ...nextDecorations };
    this.house.applyDecorations(this.decorations);
    if (emitDirty) this.notifyRoomDirty();
  }

  applyPersistedRoomState(payload: {
    houseStates: HouseObjectStates;
    decorations: SharedDecorations;
    worldState: SavedWorldState;
  }): void {
    this.houseStates = { ...payload.houseStates };
    this.house.applyStates(this.houseStates);

    this.decorations = { ...payload.decorations };
    this.house.applyDecorations(this.decorations);

    this.treeLightsOn = payload.worldState.treeLightsOn;
    this.world.setTreeLightsOn(this.treeLightsOn);
    this.lampsOn = payload.worldState.lampsOn;
    this.world.setLampsOn(this.lampsOn);
    this.parkSnowmanStage = payload.worldState.parkSnowmanStage;
    this.world.setParkSnowmanStage(this.parkSnowmanStage);
    this.weatherSystem.setTimeOfDay(payload.worldState.timeOfDay);
    this.weatherSystem.setWeather(payload.worldState.weather);
    this.applyIndoorLightingBudget();
    this.pushHudSnapshot();
  }

  resetRoomLocallyToDefaults(): void {
    this.handHoldPersistent = false;
    if (this.activeCoupleActivity !== 'none') {
      this.stopCoupleActivity(true, true, true);
    }
    this.applyPersistedRoomState({
      houseStates: { ...DEFAULT_HOUSE_STATES },
      decorations: { ...DEFAULT_SHARED_DECORATIONS },
      worldState: { ...DEFAULT_WORLD_STATE },
    });
    this.showToast('Private room reset to fresh defaults!');
    this.pushHudSnapshot();
  }

  private isRemotePartnerOnline(): boolean {
    return isPartnerPresenceFresh(this.remotePartner, this.remotePartnerLastMs, Date.now());
  }

  /**
   * Immediately publishes the local player's current position, animation, and couple state.
   * Called when joining/loading a room, when a partner connects, when entering gameplay,
   * and on periodic keepalive heartbeats (even while paused in menus!).
   */
  broadcastPresenceNow(): void {
    this.lastPresenceSent.x = Number.NaN;
    this.lastPresenceSentMs = 0;
    this.emitPresenceIfNeeded(true);
  }

  setLocalUserUid(uid: string): void {
    this.localUserUid = uid;
  }

  resetCoupleSyncState(): void {
    this.sharedCoupleSync = { ...DEFAULT_SHARED_COUPLE_SYNC };
    this.lastAppliedCoupleSyncSeq = 0;
  }

  private emitCoupleSync(next: SharedCoupleSync): void {
    this.sharedCoupleSync = next;
    this.lastAppliedCoupleSyncSeq = next.seq;
    this.callbacks.onCoupleSyncChange?.(next);
  }

  /**
   * Authoritative 2-device couple activity coordinator driven by rooms/{roomId}.coupleSync.
   * Ensures starting, switching pose/sequence, or stopping ANY couple activity on one device
   * takes effect immediately on the partner's device with zero ping-pong!
   */
  applyRemoteCoupleSync(remote: SharedCoupleSync): void {
    const action = resolveRemoteCoupleSyncAction(
      remote,
      this.lastAppliedCoupleSyncSeq,
      this.activeCoupleActivity,
      this.activeSleepPose,
    );
    if (action.kind === 'ignore') {
      if (remote.seq >= this.sharedCoupleSync.seq) {
        this.sharedCoupleSync = { ...remote };
      }
      return;
    }

    this.lastAppliedCoupleSyncSeq = action.seq;
    this.sharedCoupleSync = { ...remote };

    this.isApplyingRemoteActivity = true;
    try {
      if (action.kind === 'stop') {
        this.handHoldPersistent = false;
        this.holdHandsReleaseState = { playerRequested: false, partnerAgreed: false };
        if (this.activeCoupleActivity !== 'none') {
          this.stopCoupleActivity(true, true, true);
          this.showToast('Partner ended the couple activity');
        }
        this.pushHudSnapshot(true);
      } else if (action.kind === 'update_hold_release') {
        const prevAgreed = this.holdHandsReleaseState.partnerAgreed;
        const nextRelease = getLocalHoldHandsReleaseState(remote, this.role);
        this.holdHandsReleaseState = nextRelease;
        if (!prevAgreed && nextRelease.partnerAgreed) {
          const pName = this.remotePartner?.displayName || 'Partner';
          this.showToast(`${pName} wants to let go — tap "You: Let Go" to release!`);
        }
        this.pushHudSnapshot(true);
      } else if (action.kind === 'update_pose') {
        this.setSleepPose(action.sleepPose);
      } else if (action.kind === 'start') {
        if (this.screen === 'playing') {
          this.startCoupleActivity(action.sync.activity, action.sync);
        }
      }
    } finally {
      this.isApplyingRemoteActivity = false;
    }
  }

  applyRemotePartnerPresence(partner: PartnerLivePresence | null): void {
    const wasOnline = this.isRemotePartnerOnline();
    this.remotePartner = partner;
    this.remotePartnerLastMs = partner ? Date.now() : 0;

    if (!partner) {
      this.remotePartnerCustSig = '';
      this.pushHudSnapshot(true);
      return;
    }

    // Apply partner's live outfit customization whenever it changes
    const cust = partner.customization;
    const custSig = `${partner.role}:${cust.hairColor}:${cust.coatColor}:${cust.scarfColor}:${cust.eyeColor}:${cust.hairStyle}`;
    if (custSig !== this.remotePartnerCustSig) {
      this.remotePartnerCustSig = custSig;
      const prevPos = this.partnerPreviewRig.root.position.clone();
      const prevRotY = this.partnerPreviewRig.root.rotation.y;
      this.scene.remove(this.partnerPreviewRig.root);
      this.partnerPreviewRig.dispose();
      this.partnerPreviewRig = createAnimeCharacter(partner.role, cust);
      this.partnerPreviewRig.root.position.copy(prevPos);
      this.partnerPreviewRig.root.rotation.y = prevRotY;
      this.scene.add(this.partnerPreviewRig.root);
    }

    // First fresh connection: place partner immediately at their real live coordinates
    if (!wasOnline) {
      this.partnerPreviewRig.root.position.set(partner.x, partner.y, partner.z);
      this.partnerPreviewRig.root.rotation.y = normalizeYawRadians(partner.yaw, 0);
      const dist = Math.hypot(this.position.x - partner.x, this.position.z - partner.z);
      const areaLabel = this.resolveAreaForCoords(partner.x, partner.y, partner.z);
      this.showToast(
        dist > 4.5
          ? `${partner.displayName} is live at ${areaLabel} (${Math.round(dist)}m) · Tap Partner!`
          : `${partner.displayName} is live right next to you!`,
      );
      this.pushHudSnapshot(true);
    }

    this.partnerPreviewRig.setHeldItem(partner.holdingItem);
    this.partnerPreviewRig.setBathAttire(partner.activeCoupleActivity === 'bath_together');
    this.partnerExpression = partner.expression;
    this.partnerPreviewRig.setExpression(partner.expression);
  }

  teleportToPartner(): void {
    const target = this.remotePartner
      ? { x: this.remotePartner.x, y: this.remotePartner.y, z: this.remotePartner.z, yaw: this.remotePartner.yaw }
      : {
          x: this.partnerPreviewRig.root.position.x,
          y: this.partnerPreviewRig.root.position.y,
          z: this.partnerPreviewRig.root.position.z,
          yaw: this.partnerPreviewRig.root.rotation.y,
        };

    const spot = this.findClearActivitySpot(
      target.x - Math.sin(target.yaw) * 0.95,
      target.y,
      target.z - Math.cos(target.yaw) * 0.95,
      0.55,
    );
    this.seatedAnchorId = null;
    this.position = { ...spot };
    this.yaw = Math.atan2(target.x - spot.x, target.z - spot.z);
    this.velocity = { x: 0, y: 0, z: 0 };
    this.grounded = true;
    this.isIndoors = isPointInZone(this.position.x, this.position.z, this.house.indoorZone);
    this.weatherSystem.setIndoors(this.isIndoors);
    this.applyIndoorLightingBudget();
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    this.camRig.resetBehindPlayer(this.yaw);
    this.camRig.updateGameplay(this.camera, this.position, false, this.allColliders, 0.016);
    this.showToast(
      this.remotePartner ? `Joined ${this.remotePartner.displayName}!` : 'Walked over to your partner!',
    );
    this.pushHudSnapshot();
    this.broadcastPresenceNow();
  }

  private emitPresenceIfNeeded(force = false): void {
    if (!this.callbacks.onPresenceBroadcast) return;
    if (this.screen !== 'playing' && !force) return;

    const now = Date.now();
    const elapsedMs = now - this.lastPresenceSentMs;
    const cust = this.customization;
    const custSig = `${cust.hairColor}:${cust.coatColor}:${cust.scarfColor}:${cust.eyeColor}:${cust.hairStyle}`;
    const last = this.lastPresenceSent;
    const wrappedYaw = normalizeYawRadians(this.yaw, 0);

    const stateChanged =
      this.animation !== last.anim ||
      this.expression !== last.expr ||
      this.activeCoupleActivity !== last.act ||
      this.activeSleepPose !== last.sleep ||
      this.holdingItem !== last.item ||
      this.holdHandsReleaseState.playerRequested !== last.release ||
      custSig !== last.custSig;

    const moved =
      Number.isNaN(last.x) ||
      Math.hypot(this.position.x - last.x, this.position.z - last.z) > 0.04 ||
      Math.abs(this.position.y - last.y) > 0.04 ||
      Math.abs(shortestAngleDelta(last.yaw || 0, wrappedYaw)) > 0.05;

    if (
      !shouldBroadcastPresence({
        force,
        elapsedMs,
        moved,
        stateChanged,
      })
    ) {
      return;
    }

    this.lastPresenceSentMs = now;
    this.lastPresenceSent = {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: wrappedYaw,
      anim: this.animation,
      expr: this.expression,
      act: this.activeCoupleActivity,
      sleep: this.activeSleepPose,
      item: this.holdingItem,
      release: this.holdHandsReleaseState.playerRequested,
      custSig,
    };

    const horizSpeed = Math.max(this.lastHorizontalSpeed, Math.hypot(this.velocity.x, this.velocity.z));
    this.callbacks.onPresenceBroadcast({
      role: this.role,
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: wrappedYaw,
      speed: horizSpeed,
      animation: this.animation,
      expression: this.expression,
      activeCoupleActivity: this.activeCoupleActivity,
      sleepPose: this.activeSleepPose,
      holdingItem: this.holdingItem,
      customization: { ...this.customization },
      holdHandsReleaseRequested: this.holdHandsReleaseState.playerRequested,
      heartbeatMs: now,
    });
  }

  applySavedPosition(saved: SavedPlayerPosition): void {
    this.seatedAnchorId = null;
    this.position = { x: saved.x, y: saved.y, z: saved.z };
    this.yaw = saved.yaw;
    this.velocity = { x: 0, y: 0, z: 0 };
    this.grounded = true;
    this.animation = 'idle';
    this.isIndoors = isPointInZone(this.position.x, this.position.z, this.house.indoorZone);
    this.weatherSystem.setIndoors(this.isIndoors);
    this.applyIndoorLightingBudget();
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    this.camRig.resetBehindPlayer(this.yaw);
    this.camRig.updateGameplay(this.camera, this.position, false, this.allColliders, 0.016);
    if (!this.contextLost) {
      this.renderFrame();
    }
    this.pushHudSnapshot();
  }

  getSavedPosition(): SavedPlayerPosition {
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      yaw: this.yaw,
    };
  }

  getPersistableRoomPayload(): {
    houseStates: HouseObjectStates;
    decorations: SharedDecorations;
    worldState: SavedWorldState;
  } {
    return {
      houseStates: { ...this.houseStates },
      decorations: { ...this.decorations },
      worldState: {
        timeOfDay: this.weatherSystem.getTimeOfDay(),
        weather: this.weatherSystem.getWeather(),
        treeLightsOn: this.treeLightsOn,
        lampsOn: this.lampsOn,
        parkSnowmanStage: this.parkSnowmanStage,
      },
    };
  }

  private notifyRoomDirty(): void {
    this.callbacks.onRoomStateDirty?.(this.getPersistableRoomPayload());
  }

  setTimeOfDay(time: TimeOfDay): void {
    this.weatherSystem.setTimeOfDay(time);
    this.applyIndoorLightingBudget();
    this.showToast(`Time of day: ${time.charAt(0).toUpperCase() + time.slice(1)}`);
    this.notifyRoomDirty();
    this.pushHudSnapshot();
  }

  setWeather(weather: WeatherType): void {
    this.weatherSystem.setWeather(weather);
    const labelMap: Record<WeatherType, string> = {
      clear: 'Clear Sky',
      snowfall: 'Gentle Snowfall',
      heavy_snowfall: 'Heavy Snowfall',
      rain: 'Paris Winter Rain',
    };
    this.showToast(`Weather: ${labelMap[weather]}`);
    this.notifyRoomDirty();
    this.pushHudSnapshot();
  }

  toggleFreeLook(): void {
    if (this.screen !== 'playing') return;
    this.input.toggleFreeLook();
  }

  travelToWaypoint(waypointId: string): void {
    const wp = PARIS_WAYPOINTS.find((w) => w.id === waypointId);
    if (!wp) return;
    const keepHands = this.handHoldPersistent;
    if (this.activeCoupleActivity !== 'none' && !keepHands) {
      this.stopCoupleActivity(true, true, true);
    } else if (
      this.activeCoupleActivity !== 'none' &&
      this.activeCoupleActivity !== 'hold_hands' &&
      this.activeCoupleActivity !== 'walk_together'
    ) {
      this.stopCoupleActivity(true, false, false);
    }
    this.playerRig.setBathAttire(false);
    this.partnerPreviewRig.setBathAttire(false);
    this.seatedAnchorId = null;
    this.position = { ...wp.position };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.yaw = wp.yaw;
    this.grounded = true;
    this.animation = keepHands ? 'hold_hands' : 'idle';
    this.isIndoors = isPointInZone(this.position.x, this.position.z, this.house.indoorZone);
    this.weatherSystem.setIndoors(this.isIndoors);
    this.applyIndoorLightingBudget();
    this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
    this.playerRig.root.rotation.y = this.yaw;
    if (keepHands) {
      this.resumePersistentHoldHands();
    }
    this.camRig.resetBehindPlayer(this.yaw);
    this.camRig.updateGameplay(this.camera, this.position, false, this.allColliders, 0.016);
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }
    this.showToast(`Arrived at ${wp.name}`);
    this.pushHudSnapshot();
    this.emitPresenceIfNeeded(true);
  }

  resetPosition(): void {
    this.travelToWaypoint('eiffel');
  }

  updateSettings(next: GameSettings): void {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = { ...next };
    this.input.setSensitivities(next.cameraSensitivity, next.controlSensitivity);
    if (qualityChanged) {
      this.applyQualitySettings(next.graphicsQuality);
    }
  }

  setVirtualJoystick(x: number, y: number): void {
    this.input.setJoystickVector(x, y);
  }

  setMobileRun(running: boolean): void {
    this.input.setMobileRun(running);
  }

  triggerJump(): void {
    this.input.triggerJump();
  }

  triggerInteract(): void {
    if (this.screen !== 'playing' || this.selfieMode.active) return;
    const nearby = this.findNearestInteractable();
    if (this.seatedAnchorId) {
      this.handleInteract(nearby);
    } else if (
      this.activeCoupleActivity !== 'none' &&
      this.activeCoupleActivity !== 'hold_hands' &&
      this.activeCoupleActivity !== 'walk_together' &&
      this.activeCoupleActivity !== 'piggyback'
    ) {
      this.stopCoupleActivity(false, false, false);
    } else {
      this.handleInteract(nearby);
    }
    if (!this.contextLost) {
      this.renderFrame();
    }
  }

  triggerHoldHandsShortcut(): void {
    if (this.screen !== 'playing' || this.selfieMode.active) return;
    if (
      this.activeCoupleActivity === 'hold_hands' ||
      this.activeCoupleActivity === 'walk_together'
    ) {
      this.requestReleaseHoldHands();
    } else {
      this.startCoupleActivity('hold_hands');
    }
    if (!this.contextLost) {
      this.renderFrame();
    }
  }

  triggerWave(): void {
    this.triggerHoldHandsShortcut();
  }

  private ensureComposer(): void {
    if (this.isSoftwareGl || this.composer) return;
    try {
      const width = Math.max(this.container.clientWidth, 1);
      const height = Math.max(this.container.clientHeight, 1);
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.36, 0.58, 0.84);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }
  }

  private applyQualitySettings(quality: GameSettings['graphicsQuality']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
    } else {
      const cap = quality === 'low' ? 1 : quality === 'medium' ? 1.25 : 1.5;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      this.renderer.shadowMap.enabled = quality !== 'low';
      if (this.keyLight) {
        this.keyLight.castShadow = quality !== 'low';
      }
      if (quality !== 'low') {
        this.ensureComposer();
      }
    }
    this.weatherSystem?.setQuality(quality);
  }

  private renderFrame(): void {
    if (this.contextLost) return;
    if (this.composer && this.settings.graphicsQuality !== 'low') {
      try {
        this.composer.render();
      } catch {
        this.composer = null;
        this.bloomPass = null;
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private handleResize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(width, height);
    this.renderFrame();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private showToast(msg: string): void {
    this.statusToast = msg;
    this.toastTimer = 3.0;
  }

  private findNearestInteractable(): WorldInteractable | null {
    const handInHand =
      this.activeCoupleActivity === 'hold_hands' || this.activeCoupleActivity === 'walk_together';
    const pdx = this.position.x - this.partnerPreviewRig.root.position.x;
    const pdz = this.position.z - this.partnerPreviewRig.root.position.z;
    const pdy = Math.abs(this.position.y - this.partnerPreviewRig.root.position.y);
    const preferSharedCouple = handInHand || (Math.hypot(pdx, pdz) <= 3.6 && pdy < 1.5);

    let bestShared: WorldInteractable | null = null;
    let bestSharedDistSq = Infinity;
    let bestAny: WorldInteractable | null = null;
    let bestAnyDistSq = Infinity;

    for (const item of this.allInteractables) {
      const dy = Math.abs(this.position.y - item.position.y);
      if (dy > 1.75) continue;
      const dx = this.position.x - item.position.x;
      const dz = this.position.z - item.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > item.radius * item.radius) continue;

      if (dSq < bestAnyDistSq) {
        bestAnyDistSq = dSq;
        bestAny = item;
      }

      const isSharedCoupleObject =
        item.kind === 'cook_stove' ||
        item.kind === 'toggle_shower' ||
        item.kind === 'sit' ||
        item.kind === 'lie' ||
        item.kind === 'toggle_tv' ||
        item.kind === 'ice_skate_rink' ||
        item.kind === 'coffee_drink' ||
        item.kind === 'warm_drink';

      if (preferSharedCouple && isSharedCoupleObject) {
        // Inside the kitchen counter zone (x >= 4.45), always prioritize Cooking Together over adjacent dining chairs
        const effectiveDistSq =
          item.kind === 'cook_stove' && this.position.x >= 4.45 ? dSq * 0.25 : dSq;
        if (effectiveDistSq < bestSharedDistSq) {
          bestSharedDistSq = effectiveDistSq;
          bestShared = item;
        }
      }
    }

    // When holding hands or near partner, prefer shared couple activities (like Kitchen Cooking!)
    // over overlapping secondary toggles (like nearby Kitchen Window or Fridge)
    if (bestShared) {
      return bestShared;
    }
    return bestAny;
  }

  private handleInteract(nearby: WorldInteractable | null): void {
    // Stand up from bench, chair, sofa, or bed cleanly at verified exit anchor
    if (this.seatedAnchorId) {
      if (
        this.activeCoupleActivity === 'sit_together' ||
        this.activeCoupleActivity === 'watch_tv_together' ||
        this.activeCoupleActivity === 'sleep_together'
      ) {
        this.stopCoupleActivity(true, false, false);
      } else {
        const anchor = this.allAnchors.find((a) => a.id === this.seatedAnchorId);
        if (anchor) {
          this.position = { ...anchor.exitPosition };
          this.yaw = anchor.facingYaw;
        }
        this.seatedAnchorId = null;
        this.seatedPosture = 'sit';
        if (this.handHoldPersistent) {
          this.resumePersistentHoldHands('Stood up — still holding hands!');
          return;
        }
      }
      this.animation = this.handHoldPersistent ? 'hold_hands' : 'idle';
      this.showToast(this.handHoldPersistent ? 'Stood up — still holding hands!' : 'Stood up');
      this.pushHudSnapshot();
      return;
    }

    if (!nearby) return;

    // Contextual Shared Couple Activities via E prompt!
    // Whenever holding hands OR standing near your partner, pressing E on a shared object does it TOGETHER!
    const handInHand =
      this.activeCoupleActivity === 'hold_hands' || this.activeCoupleActivity === 'walk_together';
    const prox = this.computeProximityContext();
    const shared = resolveContextualInteractAction(nearby.kind, handInHand, prox.nearPartner);

    if (shared.activity === 'share_coffee') {
      const nextItem = this.holdingItem === 'coffee' ? 'none' : 'coffee';
      this.holdingItem = nextItem;
      this.playerRig.setHeldItem(nextItem);
      this.partnerPreviewRig.setHeldItem(nextItem);
      if (nextItem === 'coffee') {
        this.expression = 'happy';
        this.partnerExpression = 'happy';
        this.playerRig.setExpression('happy');
        this.partnerPreviewRig.setExpression('happy');
        this.spawnEmoteBurst('heart', this.position, 8);
        this.showToast('Sharing fresh Café au Lait together!');
      } else {
        this.showToast('Both put down your coffee cups');
      }
      this.pushHudSnapshot();
      return;
    }

    if (shared.activity === 'share_cocoa') {
      const nextItem = this.holdingItem === 'cocoa' ? 'none' : 'cocoa';
      this.holdingItem = nextItem;
      this.playerRig.setHeldItem(nextItem);
      this.partnerPreviewRig.setHeldItem(nextItem);
      if (nextItem === 'cocoa') {
        this.expression = 'happy';
        this.partnerExpression = 'romantic';
        this.playerRig.setExpression('happy');
        this.partnerPreviewRig.setExpression('romantic');
        this.spawnEmoteBurst('heart', this.position, 8);
        this.showToast('Sharing warm Parisian Chocolat Chaud together!');
      } else {
        this.showToast('Both put down your hot chocolate');
      }
      this.pushHudSnapshot();
      return;
    }

    if (shared.activity) {
      if (shared.activity === 'sit_together' && nearby.anchorId) {
        this.preferredSeatAnchorId = nearby.anchorId;
      }
      this.startCoupleActivity(shared.activity);
      return;
    }

    switch (nearby.kind) {
      case 'sit':
      case 'lie': {
        if (!nearby.anchorId) break;
        const anchor = this.allAnchors.find((a) => a.id === nearby.anchorId);
        if (anchor) {
          this.seatedAnchorId = anchor.id;
          this.seatedPosture = nearby.kind === 'lie' ? 'lie' : 'sit';
          this.position = { ...anchor.seatPosition };
          this.velocity = { x: 0, y: 0, z: 0 };
          this.yaw = anchor.facingYaw;
          this.grounded = true;
          this.animation = this.seatedPosture;
          if (this.seatedPosture === 'lie') {
            this.camRig.yaw = Math.PI - 0.42;
            this.camRig.pitch = 0.46;
            this.camRig.distance = 3.35;
            this.camRig.snapToCurrentAngle();
          }
          this.showToast(
            this.seatedPosture === 'lie'
              ? `Resting on ${anchor.label} · Drag camera vertically or horizontally`
              : `Relaxing on ${anchor.label}`,
          );
        }
        break;
      }

      case 'ice_skate_rink': {
        this.position = { x: 29.0, y: 0, z: -7.0 };
        this.velocity = { x: 0, y: 0, z: 0 };
        this.onIceRink = true;
        this.showToast('Gliding on Patinoire de Paris Ice Rink! Bring partner close to skate together.');
        break;
      }

      case 'toggle_tree_lights': {
        if (nearby.targetId === 'house') {
          this.houseStates.houseTreeLightsOn = !this.houseStates.houseTreeLightsOn;
          this.house.applyStates(this.houseStates);
          this.applyIndoorLightingBudget();
          this.showToast(
            this.houseStates.houseTreeLightsOn
              ? 'Indoor Christmas Tree lit'
              : 'Indoor Christmas Tree dimmed',
          );
        } else {
          this.treeLightsOn = !this.treeLightsOn;
          this.world.setTreeLightsOn(this.treeLightsOn);
          this.showToast(
            this.treeLightsOn
              ? 'Grand Christmas Tree glowing'
              : 'Grand Christmas Tree dimmed',
          );
        }
        break;
      }

      case 'toggle_lamps': {
        this.lampsOn = !this.lampsOn;
        this.world.setLampsOn(this.lampsOn);
        this.showToast(this.lampsOn ? 'Paris streetlamps lit' : 'Paris streetlamps dimmed');
        break;
      }

      case 'warm_drink': {
        this.holdingItem = this.holdingItem === 'cocoa' ? 'none' : 'cocoa';
        this.playerRig.setHeldItem(this.holdingItem);
        this.showToast(
          this.holdingItem === 'cocoa'
            ? 'Warm Parisian Chocolat Chaud in hand'
            : 'Put down hot chocolate',
        );
        break;
      }

      case 'coffee_drink': {
        this.holdingItem = this.holdingItem === 'coffee' ? 'none' : 'coffee';
        this.playerRig.setHeldItem(this.holdingItem);
        this.showToast(
          this.holdingItem === 'coffee'
            ? 'Fresh Café au Lait served'
            : 'Put down coffee cup',
        );
        break;
      }

      case 'market_gift': {
        this.holdingItem = this.holdingItem === 'gift' ? 'none' : 'gift';
        this.playerRig.setHeldItem(this.holdingItem);
        this.showToast(
          this.holdingItem === 'gift'
            ? 'Picked up a wrapped Parisian Christmas gift'
            : 'Tucked gift away',
        );
        break;
      }

      case 'snowman_build': {
        if (nearby.targetId === 'garden') {
          this.houseStates.gardenSnowmanStage = (this.houseStates.gardenSnowmanStage % 3) + 1;
          this.house.applyStates(this.houseStates);
          this.showToast(`Garden Snowman Stage ${this.houseStates.gardenSnowmanStage}/3`);
        } else {
          this.parkSnowmanStage = (this.parkSnowmanStage % 3) + 1;
          this.world.setParkSnowmanStage(this.parkSnowmanStage);
          this.showToast(
            this.parkSnowmanStage === 3
              ? 'Park Snowman complete with scarf & hat!'
              : `Building Park Snowman (${this.parkSnowmanStage}/3)`,
          );
        }
        break;
      }

      case 'snowball_throw': {
        this.throwSnowball();
        break;
      }

      case 'toggle_door': {
        if (nearby.targetId === 'front') {
          this.houseStates.frontDoorOpen = !this.houseStates.frontDoorOpen;
          this.showToast(this.houseStates.frontDoorOpen ? 'Front door opened' : 'Front door closed');
        } else if (nearby.targetId === 'bathroom') {
          this.houseStates.bathroomDoorOpen = !this.houseStates.bathroomDoorOpen;
          this.showToast(
            this.houseStates.bathroomDoorOpen ? 'Bathroom door opened' : 'Bathroom door closed',
          );
        } else if (nearby.targetId === 'balcony') {
          this.houseStates.balconyDoorOpen = !this.houseStates.balconyDoorOpen;
          this.showToast(
            this.houseStates.balconyDoorOpen
              ? 'Balcony French doors opened'
              : 'Balcony French doors closed (private)',
          );
        }
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        break;
      }

      case 'toggle_curtains': {
        this.houseStates.curtainsOpen = !this.houseStates.curtainsOpen;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.showToast(this.houseStates.curtainsOpen ? 'Curtains opened' : 'Curtains drawn');
        break;
      }

      case 'toggle_window': {
        const winId = nearby.targetId || 'gf_north_e';
        const isOpen = this.house.toggleWindow(winId);
        const winLabel = this.house.getWindowLabel(winId);
        this.houseStates.windowsOpen = this.house.getOpenWindowRatio() > 0;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.showToast(
          isOpen
            ? `${winLabel} opened to crisp Paris air`
            : `${winLabel} closed (private shutters sealed)`,
        );
        break;
      }

      case 'toggle_house_lights': {
        if (nearby.targetId === 'bedroom') {
          this.houseStates.bedroomLightsOn = !this.houseStates.bedroomLightsOn;
          this.showToast(
            this.houseStates.bedroomLightsOn ? '2nd floor lights ON' : '2nd floor lights OFF',
          );
        } else {
          this.houseStates.livingLightsOn = !this.houseStates.livingLightsOn;
          this.showToast(
            this.houseStates.livingLightsOn ? 'Living room lights ON' : 'Living room lights OFF',
          );
        }
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        break;
      }

      case 'toggle_tv': {
        this.houseStates.tvOn = !this.houseStates.tvOn;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.showToast(this.houseStates.tvOn ? 'Living room TV ON' : 'Living room TV OFF');
        break;
      }

      case 'toggle_fireplace': {
        this.houseStates.fireplaceOn = !this.houseStates.fireplaceOn;
        this.house.applyStates(this.houseStates);
        this.applyIndoorLightingBudget();
        this.showToast(
          this.houseStates.fireplaceOn ? 'Fireplace crackling warmly' : 'Fireplace extinguished',
        );
        break;
      }

      case 'toggle_fridge': {
        this.houseStates.fridgeOpen = !this.houseStates.fridgeOpen;
        this.house.applyStates(this.houseStates);
        this.showToast(
          this.houseStates.fridgeOpen ? 'Refrigerator opened' : 'Refrigerator closed',
        );
        break;
      }

      case 'cook_stove': {
        this.houseStates.stoveCooking = !this.houseStates.stoveCooking;
        this.house.applyStates(this.houseStates);
        this.showToast(
          this.houseStates.stoveCooking
            ? 'Baking warm Christmas treats on the stove'
            : 'Stove turned off',
        );
        break;
      }

      case 'toggle_shower': {
        this.houseStates.showerOn = !this.houseStates.showerOn;
        this.house.applyStates(this.houseStates);
        this.showToast(this.houseStates.showerOn ? 'Warm shower running' : 'Shower turned off');
        break;
      }

      case 'toggle_wardrobe': {
        this.houseStates.wardrobeOpen = !this.houseStates.wardrobeOpen;
        this.house.applyStates(this.houseStates);
        this.showToast(this.houseStates.wardrobeOpen ? 'Wardrobe opened' : 'Wardrobe closed');
        break;
      }

      case 'water_garden': {
        this.houseStates.gardenWaterLevel = (this.houseStates.gardenWaterLevel % 3) + 1;
        this.house.applyStates(this.houseStates);
        this.showToast(
          this.houseStates.gardenWaterLevel === 3
            ? 'Garden flowers in full winter bloom!'
            : `Watered garden flowers (Bloom ${this.houseStates.gardenWaterLevel}/3)`,
        );
        break;
      }
    }

    if (
      nearby.kind !== 'sit' &&
      nearby.kind !== 'lie' &&
      nearby.kind !== 'warm_drink' &&
      nearby.kind !== 'coffee_drink' &&
      nearby.kind !== 'market_gift' &&
      nearby.kind !== 'snowball_throw' &&
      nearby.kind !== 'ice_skate_rink'
    ) {
      this.notifyRoomDirty();
    }

    this.pushHudSnapshot();
  }

  private stepSimulation(dt: number, realDt = dt): void {
    this.elapsed += dt;

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.statusToast = null;
        this.pushHudSnapshot();
      }
    }

    if (this.screen !== 'paused') {
      this.weatherSystem.update(dt, this.elapsed, this.position.x, this.position.z);
      this.world.update(
        dt,
        this.elapsed,
        this.weatherSystem.getNightGlowFactor(),
        this.weatherSystem.getWetnessFactor(),
      );
      this.house.update(dt, this.elapsed);
      this.npcs.update(
        dt,
        this.elapsed,
        this.position,
        this.allColliders,
        this.partnerPreviewRig.root.position,
        this.isIndoors,
      );
    }

    if (this.screen === 'title') {
      this.playerRig.updateAnimation('idle', dt, this.elapsed, 0, 0);
      this.partnerPreviewRig.updateAnimation('wave', dt, this.elapsed, 0, 0);
      this.camRig.updateTitleTour(this.camera, this.elapsed, dt);
      return;
    }

    if (this.screen === 'paused') {
      return;
    }

    // Couple Selfie Mode: keep clean portrait framing and animate both couple poses softly
    if (this.selfieMode.active) {
      this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
      this.playerRig.root.rotation.y = this.yaw;
      this.playerRig.updateAnimation(this.selfieMode.pose, dt, this.elapsed, 0, 0, 0);
      this.partnerPreviewRig.updateAnimation(this.selfieMode.pose, dt, this.elapsed + 0.18, 0, 0, 0);
      this.updateEmoteParticles(dt);
      this.camera.position.copy(this.selfieCamPos);
      this.camera.lookAt(this.selfieCamLookAt);
      this.playerRig.head.visible = true;
      return;
    }

    // Active Gameplay Step
    const frame = this.input.sample(dt);
    this.camRig.applyInput(frame.lookDeltaX, frame.lookDeltaY, frame.zoomDelta);
    const pitchDeg = Math.round((-this.camRig.pitch * 180) / Math.PI);
    if (pitchDeg !== this.lastCameraPitchDeg) {
      this.lastCameraPitchDeg = pitchDeg;
      document.body.dataset.cameraPitch = String(pitchDeg);
    }

    const nearby = this.findNearestInteractable();
    if (frame.interactJustPressed) {
      if (this.seatedAnchorId) {
        this.handleInteract(nearby);
      } else if (
        this.activeCoupleActivity !== 'none' &&
        this.activeCoupleActivity !== 'hold_hands' &&
        this.activeCoupleActivity !== 'walk_together' &&
        this.activeCoupleActivity !== 'piggyback'
      ) {
        this.stopCoupleActivity(false, false, false);
      } else {
        this.handleInteract(nearby);
      }
    }
    if (frame.waveJustPressed) {
      if (
        this.activeCoupleActivity === 'hold_hands' ||
        this.activeCoupleActivity === 'walk_together'
      ) {
        this.requestReleaseHoldHands();
      } else {
        this.startCoupleActivity('hold_hands');
      }
    }

    const hasMoveInput = Math.hypot(frame.forward, frame.right) > 0.08;
    const activeMeta = getActivityMeta(this.activeCoupleActivity);

    // Standing up / moving with WASD or Jump exits temporary activities while KEEPING hold_hands if active!
    if (
      this.activeCoupleActivity !== 'none' &&
      activeMeta &&
      !activeMeta.allowMovement &&
      (hasMoveInput || frame.jumpJustPressed)
    ) {
      this.stopCoupleActivity(true, false, false);
    }

    // Intentionally moving or jumping stands up cleanly from furniture (and resumes holding hands if linked!)
    if (this.seatedAnchorId && (hasMoveInput || frame.jumpJustPressed)) {
      const anchor = this.allAnchors.find((a) => a.id === this.seatedAnchorId);
      if (anchor) {
        this.position = { ...anchor.exitPosition };
        this.yaw = anchor.facingYaw;
      }
      this.seatedAnchorId = null;
      this.seatedPosture = 'sit';
      if (this.handHoldPersistent) {
        this.resumePersistentHoldHands('Stood up — still holding hands!');
      }
    }

    // Detect indoors vs outdoors & ice-skating rink (cull outdoor/indoor lights cleanly!)
    this.isIndoors = isPointInZone(this.position.x, this.position.z, this.house.indoorZone);
    if (this.isIndoors !== this.lastIndoorsLightingState) {
      this.lastIndoorsLightingState = this.isIndoors;
      this.weatherSystem.setIndoors(this.isIndoors);
      this.world.setIndoors(this.isIndoors);
      this.house.setIndoors(this.isIndoors);
      this.applyIndoorLightingBudget();
    } else if (this.isIndoors) {
      this.applyIndoorLightingBudget();
    }
    this.onIceRink =
      this.position.y < 0.35 &&
      isPointInZone(this.position.x, this.position.z, this.world.iceRinkZone);

    let horizontalSpeed = 0;
    const isStaticCouple =
      this.activeCoupleActivity !== 'none' &&
      this.activeCoupleActivity !== 'hold_hands' &&
      this.activeCoupleActivity !== 'walk_together' &&
      this.activeCoupleActivity !== 'piggyback';

    if (isStaticCouple) {
      const activeSeqId = activityToBallroomSequence(this.activeCoupleActivity);
      // Advance ballroom choreography at true 1:1 musical tempo even on low-FPS mobile or software WebGL
      this.activityTimer += activeSeqId !== null ? realDt : dt;
      this.burstSpawnAccum += activeSeqId !== null ? realDt : dt;
      this.isRunning = false;

      if (this.activeCoupleActivity === 'propose') {
        const isProposer = this.role === 'BOYFRIEND';
        this.animation = isProposer ? 'propose_kneel' : 'propose_react';
        this.partnerAnim = isProposer ? 'propose_react' : 'propose_kneel';
        // Girlfriend shifts from shocked -> happy/shy joyfully after 1.6s!
        if (this.activityTimer > 1.6) {
          if (isProposer && this.partnerExpression === 'shocked') {
            this.partnerExpression = 'happy';
            this.partnerPreviewRig.setExpression('happy');
          } else if (!isProposer && this.expression === 'shocked') {
            this.expression = 'happy';
            this.playerRig.setExpression('happy');
          }
        }
        if (this.burstSpawnAccum > 0.85) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('gold_heart', this.position, 4);
        }
      } else if (this.activeCoupleActivity === 'slap_bf') {
        const isSlapper = this.role === 'GIRLFRIEND';
        this.animation = isSlapper ? 'slap_swing' : 'slap_recoil';
        this.partnerAnim = isSlapper ? 'slap_recoil' : 'slap_swing';
        if (this.activityTimer > 1.35) {
          this.stopCoupleActivity(true, true, false);
          this.partnerAnim = 'shy_pose';
          this.animation = 'idle';
        }
      } else if (this.activeCoupleActivity === 'kiss') {
        this.animation = 'kiss';
        this.partnerAnim = 'kiss';
        if (this.burstSpawnAccum > 0.9) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'hug') {
        this.animation = 'hug';
        this.partnerAnim = 'hug';
        if (this.burstSpawnAccum > 0.95) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'back_hug') {
        this.animation = 'back_hug';
        this.partnerAnim = 'back_hug';
        if (this.burstSpawnAccum > 0.95) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'cheek_kiss') {
        this.animation = 'cheek_kiss';
        this.partnerAnim = 'cheek_kiss';
        if (this.burstSpawnAccum > 0.9) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'forehead_kiss') {
        this.animation = 'forehead_kiss';
        this.partnerAnim = 'forehead_kiss';
        if (this.burstSpawnAccum > 0.95) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'hand_kiss') {
        this.animation = 'hand_kiss';
        this.partnerAnim = 'hand_kiss';
        if (this.burstSpawnAccum > 1.0) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('gold_heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'pinky_promise') {
        this.animation = 'pinky_promise';
        this.partnerAnim = 'pinky_promise';
        if (this.burstSpawnAccum > 1.0) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('gold_heart', this.position, 3);
        }
      } else if (this.activeCoupleActivity === 'whisper_love') {
        this.animation = 'whisper_love';
        this.partnerAnim = 'whisper_love';
        if (this.burstSpawnAccum > 1.05) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 3);
        }
      } else if (activityToBallroomSequence(this.activeCoupleActivity) !== null) {
        const seqId = activityToBallroomSequence(this.activeCoupleActivity)!;
        this.applyBallroomFloorFrame(seqId, this.activityTimer, true);
        this.animation = this.activeCoupleActivity as AnimationState;
        this.partnerAnim = this.activeCoupleActivity as AnimationState;
        if (this.burstSpawnAccum > 2.2) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('gold_heart', this.activityAnchorCenter, 2);
        }
      } else if (this.activeCoupleActivity === 'stargaze') {
        this.animation = 'stargaze';
        this.partnerAnim = 'stargaze';
        if (this.burstSpawnAccum > 1.25) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 2);
        }
      } else if (this.activeCoupleActivity === 'ice_skate_together') {
        // Realistic pairs figure-skating elliptical carving spiral on Patinoire de Paris!
        const orbitAngle = this.activityTimer * 0.72;
        const outerRx = 3.6;
        const outerRz = 2.6;
        const innerRx = 3.02;
        const innerRz = 2.04;
        const px = this.activityAnchorCenter.x + Math.cos(orbitAngle) * outerRx;
        const pz = this.activityAnchorCenter.z + Math.sin(orbitAngle) * outerRz;
        const tx = -Math.sin(orbitAngle) * outerRx;
        const tz = Math.cos(orbitAngle) * outerRz;
        const tangentYaw = Math.atan2(tx, tz);
        this.position.x = px;
        this.position.z = pz;
        this.yaw = tangentYaw;
        this.partnerPreviewRig.root.position.set(
          this.activityAnchorCenter.x + Math.cos(orbitAngle) * innerRx,
          0,
          this.activityAnchorCenter.z + Math.sin(orbitAngle) * innerRz,
        );
        this.partnerPreviewRig.root.rotation.y = tangentYaw;
        this.animation = 'skate_romance';
        this.partnerAnim = 'skate_romance';
        horizontalSpeed = 3.8;
        if (this.burstSpawnAccum > 0.7) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('ice_sparkle', this.position, 4);
          this.spawnEmoteBurst('heart', this.partnerPreviewRig.root.position, 2);
        }
      } else if (this.activeCoupleActivity === 'cook_together') {
        this.animation = 'cook';
        this.partnerAnim = 'cook';
        if (this.burstSpawnAccum > 1.3) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 2);
        }
      } else if (this.activeCoupleActivity === 'bath_together') {
        this.animation = 'bath';
        this.partnerAnim = 'bath';
        if (this.burstSpawnAccum > 1.2) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 2);
        }
      } else if (this.activeCoupleActivity === 'sleep_together') {
        this.animation = this.activeSleepPose;
        this.partnerAnim = this.activeSleepPose;
        if (this.burstSpawnAccum > 1.6) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', { x: 1.8, y: 4.42, z: 37.35 }, 2);
        }
      } else if (
        this.activeCoupleActivity === 'sit_together' ||
        this.activeCoupleActivity === 'watch_tv_together'
      ) {
        this.animation = 'sit';
        this.partnerAnim = 'sit';
        if (this.burstSpawnAccum > 1.5) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 2);
        }
      }
    } else if (this.seatedAnchorId) {
      this.animation = this.seatedPosture;
      this.isRunning = false;
    } else {
      const forwardX = -Math.sin(this.camRig.yaw);
      const forwardZ = -Math.cos(this.camRig.yaw);
      const rightX = Math.cos(this.camRig.yaw);
      const rightZ = -Math.sin(this.camRig.yaw);

      const moveDirX = forwardX * frame.forward + rightX * frame.right;
      const moveDirZ = forwardZ * frame.forward + rightZ * frame.right;
      const moveMag = Math.min(1, Math.hypot(moveDirX, moveDirZ));

      this.isRunning = frame.running && moveMag > 0.1;
      const baseSpeed = this.onIceRink
        ? SKATE_SPEED
        : this.isRunning
          ? RUN_SPEED
          : WALK_SPEED;
      const targetSpeed = baseSpeed * moveMag;
      const desiredVx = moveMag > 0.01 ? (moveDirX / moveMag) * targetSpeed : 0;
      const desiredVz = moveMag > 0.01 ? (moveDirZ / moveMag) * targetSpeed : 0;

      const physicsOut = stepCharacterPhysics({
        position: this.position,
        velocity: this.velocity,
        grounded: this.grounded,
        desiredVx,
        desiredVz,
        jumpRequested: frame.jumpJustPressed,
        dt,
        playerRadius: PLAYER_RADIUS,
        playerHeight: PLAYER_HEIGHT,
        colliders: this.allColliders,
        worldBounds: PARIS_WORLD_BOUNDS,
        floorSurfaces: this.allFloorSurfaces,
        onIce: this.onIceRink,
      });

      if (frame.jumpJustPressed && !physicsOut.grounded) {
        this.input.consumeJumpBuffer();
      }

      const dx = physicsOut.position.x - this.position.x;
      const dz = physicsOut.position.z - this.position.z;
      horizontalSpeed = dt > 1e-4 ? Math.hypot(dx, dz) / dt : 0;

      this.position = physicsOut.position;
      this.velocity = physicsOut.velocity;
      this.grounded = physicsOut.grounded;

      // Solid player-vs-NPC separation so player never passes through walking Parisians!
      if (this.position.y < 1.2) {
        const npcPositions = this.npcs.getNpcPositions();
        for (let i = 0; i < npcPositions.length; i++) {
          const np = npcPositions[i];
          const ndx = this.position.x - np.x;
          const ndz = this.position.z - np.z;
          const nDistSq = ndx * ndx + ndz * ndz;
          const minSep = 0.74;
          if (nDistSq < minSep * minSep && nDistSq > 1e-6) {
            const nDist = Math.sqrt(nDistSq);
            const push = minSep - nDist;
            this.position.x += (ndx / nDist) * push;
            this.position.z += (ndz / nDist) * push;
          }
        }
      }

      // Solid player-vs-partner separation when walking freely so characters NEVER overlap!
      if (this.activeCoupleActivity === 'none') {
        const pp = this.partnerPreviewRig.root.position;
        if (Math.abs(this.position.y - pp.y) < 1.1) {
          const pdx = this.position.x - pp.x;
          const pdz = this.position.z - pp.z;
          const pDistSq = pdx * pdx + pdz * pdz;
          const minBodySep = 0.66;
          if (pDistSq < minBodySep * minBodySep && pDistSq > 1e-6) {
            const pDist = Math.sqrt(pDistSq);
            const push = minBodySep - pDist;
            this.position.x += (pdx / pDist) * push;
            this.position.z += (pdz / pDist) * push;
            // Guard pushed player against solid walls/furniture
            for (let i = 0; i < this.allColliders.length; i++) {
              const box = this.allColliders[i];
              if (!box.solid) continue;
              if (this.position.y + PLAYER_HEIGHT <= box.minY + 0.06 || this.position.y >= box.maxY - 0.06) continue;
              const res = resolveCircleVsAABB(this.position.x, this.position.z, PLAYER_RADIUS, box);
              if (res.collided) {
                this.position.x = res.x;
                this.position.z = res.z;
              }
            }
          }
        }
      }

      if (moveMag > 0.08) {
        this.waveTimer = 0;
        this.soloEmote = null;
        this.soloEmoteTimer = 0;
        const targetYaw = Math.atan2(moveDirX, moveDirZ);
        const deltaAngle = shortestAngleDelta(this.yaw, targetYaw);
        this.yaw += deltaAngle * (1 - Math.exp(-12 * dt));
      }

      const handInHand =
        this.activeCoupleActivity === 'hold_hands' || this.activeCoupleActivity === 'walk_together';
      const isPiggyback = this.activeCoupleActivity === 'piggyback';

      if (this.playerThrowTimer > 0) {
        this.playerThrowTimer = Math.max(0, this.playerThrowTimer - dt);
        this.animation = 'throw_snowball';
      } else if (this.playerDizzyTimer > 0) {
        this.playerDizzyTimer = Math.max(0, this.playerDizzyTimer - dt);
        this.animation = 'dizzy';
        if (this.playerDizzyTimer <= 0 && this.expression === 'dizzy') {
          this.expression = 'neutral';
          this.playerRig.setExpression('neutral');
        }
      } else if (isPiggyback) {
        this.animation = 'piggyback_carry';
      } else if (!this.grounded) {
        this.animation = 'jump';
      } else if (handInHand && this.onIceRink && horizontalSpeed > 0.35) {
        this.animation = 'skate_romance';
      } else if (handInHand) {
        this.animation = 'hold_hands';
      } else if (this.onIceRink && horizontalSpeed > 0.45) {
        this.animation = 'skate';
      } else if (horizontalSpeed > 5.0) {
        this.animation = 'run';
      } else if (horizontalSpeed > 0.35) {
        this.animation = 'walk';
      } else if (this.soloEmote && this.soloEmoteTimer > 0) {
        this.soloEmoteTimer = Math.max(0, this.soloEmoteTimer - dt);
        this.animation = this.soloEmote;
        if (this.soloEmoteTimer <= 0) {
          this.soloEmote = null;
        }
      } else if (this.waveTimer > 0) {
        this.waveTimer = Math.max(0, this.waveTimer - dt);
        this.animation = 'wave';
      } else {
        this.animation = 'idle';
      }

      // Partner walks/skates with FULL solid collision + narrow stair/doorway single-file fallback!
      // When paired live online and standing still while partner walks, let partner lead smoothly too!
      if (handInHand) {
        const rp = this.isRemotePartnerOnline() ? this.remotePartner : null;
        const remoteGap = rp
          ? Math.hypot(
              rp.x - this.partnerPreviewRig.root.position.x,
              rp.z - this.partnerPreviewRig.root.position.z,
            )
          : 0;
        const remoteLeading =
          rp !== null &&
          horizontalSpeed <= 0.08 &&
          (rp.speed > 0.2 || remoteGap > 0.35);

        if (remoteLeading && rp) {
          const k = 1 - Math.exp(-10 * dt);
          this.partnerPreviewRig.root.position.x += (rp.x - this.partnerPreviewRig.root.position.x) * k;
          this.partnerPreviewRig.root.position.y += (rp.y - this.partnerPreviewRig.root.position.y) * k;
          this.partnerPreviewRig.root.position.z += (rp.z - this.partnerPreviewRig.root.position.z) * k;
          this.partnerPreviewRig.root.rotation.y +=
            shortestAngleDelta(this.partnerPreviewRig.root.rotation.y, rp.yaw) * k;

          const mySide: -1 | 1 = this.role === 'GIRLFRIEND' ? 1 : -1;
          const followMe = resolvePartnerFollowPosition({
            playerPos: { x: rp.x, y: rp.y, z: rp.z },
            playerYaw: rp.yaw,
            currentPartnerPos: this.position,
            partnerSide: mySide,
            preferredSpacing: 0.54,
            partnerRadius: PLAYER_RADIUS,
            partnerHeight: PLAYER_HEIGHT,
            colliders: this.allColliders,
            floorSurfaces: this.allFloorSurfaces,
            dt,
          });
          this.position = { ...followMe.position };
          this.yaw += shortestAngleDelta(this.yaw, rp.yaw) * k;
          horizontalSpeed = rp.speed;
          this.partnerSpeed = rp.speed;
          this.partnerAnim =
            this.onIceRink && rp.speed > 0.35
              ? 'skate_romance'
              : 'hold_hands';
        } else {
          const partnerSide: -1 | 1 = this.role === 'GIRLFRIEND' ? -1 : 1;
          const follow = resolvePartnerFollowPosition({
            playerPos: this.position,
            playerYaw: this.yaw,
            currentPartnerPos: {
              x: this.partnerPreviewRig.root.position.x,
              y: this.partnerPreviewRig.root.position.y,
              z: this.partnerPreviewRig.root.position.z,
            },
            partnerSide,
            preferredSpacing: 0.54,
            partnerRadius: 0.34,
            partnerHeight: PLAYER_HEIGHT,
            colliders: this.allColliders,
            floorSurfaces: this.allFloorSurfaces,
            dt,
          });
          this.partnerPreviewRig.root.position.set(
            follow.position.x,
            follow.position.y,
            follow.position.z,
          );
          const followK = 1 - Math.exp(-11 * dt);
          this.partnerPreviewRig.root.rotation.y +=
            shortestAngleDelta(this.partnerPreviewRig.root.rotation.y, this.yaw) * followK;
          this.partnerSpeed = horizontalSpeed;
          this.partnerAnim =
            this.onIceRink && horizontalSpeed > 0.35
              ? 'skate_romance'
              : follow.mode === 'single_file' && horizontalSpeed > 0.35
                ? 'walk'
                : 'hold_hands';
        }

        this.burstSpawnAccum += dt;
        if (this.burstSpawnAccum > 1.45) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst(this.onIceRink ? 'ice_sparkle' : 'heart', this.position, 2);
        }
      } else if (isPiggyback) {
        const backX = this.position.x - Math.sin(this.yaw) * 0.24;
        const backZ = this.position.z - Math.cos(this.yaw) * 0.24;
        this.partnerPreviewRig.root.position.set(backX, this.position.y + 0.48, backZ);
        this.partnerPreviewRig.root.rotation.y = this.yaw;
        this.partnerSpeed = horizontalSpeed;
        this.partnerAnim = 'piggyback_ride';
        this.burstSpawnAccum += dt;
        if (this.burstSpawnAccum > 1.4) {
          this.burstSpawnAccum = 0;
          this.spawnEmoteBurst('heart', this.position, 2);
        }
      }
    }

    this.lastHorizontalSpeed = horizontalSpeed;

    // Compute exact height above ground/floor so jump shadow stays strictly grounded on the floor!
    const groundFloorY = sampleFloorElevation(
      this.position.x,
      this.position.z,
      this.position.y,
      this.allFloorSurfaces,
    );
    const airHeight = Math.max(0, this.position.y - groundFloorY);

    const activeBallroomSeq = activityToBallroomSequence(this.activeCoupleActivity);
    const playerAnimTime = activeBallroomSeq !== null ? this.activityTimer : this.elapsed;
    const animStepDt = activeBallroomSeq !== null ? Math.min(realDt, 0.14) : dt;

    if (this.customPlayerAvatar) {
      this.customPlayerAvatar.root.position.set(this.position.x, this.position.y, this.position.z);
      this.customPlayerAvatar.root.rotation.y = this.yaw;
      this.customPlayerAvatar.updateAnimation(
        this.animation,
        animStepDt,
        playerAnimTime,
        horizontalSpeed,
        this.velocity.y,
        airHeight,
      );
    } else {
      this.playerRig.root.position.set(this.position.x, this.position.y, this.position.z);
      this.playerRig.root.rotation.y = this.yaw;
      this.playerRig.updateAnimation(
        this.animation,
        animStepDt,
        playerAnimTime,
        horizontalSpeed,
        this.velocity.y,
        airHeight,
      );
    }

    // Tick Partner Dizzy (Chakkar) & playful return snowball!
    if (this.partnerDizzyTimer > 0) {
      this.partnerDizzyTimer = Math.max(0, this.partnerDizzyTimer - dt);
      this.partnerAnim = 'dizzy';
      this.partnerSpeed = 0;
      if (this.partnerDizzyTimer <= 0 && this.partnerExpression === 'dizzy') {
        this.partnerExpression = 'happy';
        this.partnerPreviewRig.setExpression('happy');
      }
    } else if (this.partnerReturnThrowTimer > 0) {
      this.partnerReturnThrowTimer = Math.max(0, this.partnerReturnThrowTimer - dt);
      if (this.partnerReturnThrowTimer <= 0 && !this.isIndoors && this.activeCoupleActivity === 'none') {
        const px = this.partnerPreviewRig.root.position.x;
        const py = this.partnerPreviewRig.root.position.y;
        const pz = this.partnerPreviewRig.root.position.z;
        const dx = this.position.x - px;
        const dz = this.position.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6 && dist < 18) {
          const ft = Math.max(0.32, Math.min(1.0, dist / 12.5));
          const vx = dx / ft;
          const vz = dz / ft;
          const vy = (this.position.y + 1.3 - (py + 1.35) + 0.5 * 11.5 * ft * ft) / ft;
          this.partnerPreviewRig.root.rotation.y = Math.atan2(dx, dz);
          this.spawnSnowballProjectile(px, py + 1.35, pz, vx, vy, vz, false);
          this.showToast('Watch out! Partner threw a snowball back!');
          this.pushHudSnapshot();
        }
      }
    }

    // Update living Partner: REAL live multiplayer interpolation when online, else solo companion
    if (this.activeCoupleActivity === 'none' && this.partnerDizzyTimer <= 0) {
      const rp = this.isRemotePartnerOnline() ? this.remotePartner : null;
      if (rp) {
        const pp = this.partnerPreviewRig.root.position;
        const stepped = stepRemotePartnerPose(
          { x: pp.x, y: pp.y, z: pp.z },
          this.partnerPreviewRig.root.rotation.y,
          rp,
          dt,
        );
        pp.set(stepped.position.x, stepped.position.y, stepped.position.z);
        this.partnerPreviewRig.root.rotation.y = stepped.yaw;
        this.partnerAnim = stepped.animation;
        this.partnerSpeed = stepped.speed;
        this.partnerExpression = rp.expression;
        this.partnerPreviewRig.setExpression(rp.expression);
      } else {
        if (!this.partnerSeated) {
          const pp = this.partnerPreviewRig.root.position;
          for (let i = 0; i < this.allColliders.length; i++) {
            const box = this.allColliders[i];
            if (!box.solid) continue;
            if (pp.y + PLAYER_HEIGHT <= box.minY + 0.06 || pp.y >= box.maxY - 0.06) continue;
            const res = resolveCircleVsAABB(pp.x, pp.z, 0.34, box);
            if (res.collided) {
              pp.x = res.x;
              pp.z = res.z;
            }
          }
        }
        const pdx = this.position.x - this.partnerPreviewRig.root.position.x;
        const pdz = this.position.z - this.partnerPreviewRig.root.position.z;
        const pDist = Math.hypot(pdx, pdz);
        if (pDist < 8.5) {
          const lookYaw = Math.atan2(pdx, pdz);
          this.partnerPreviewRig.root.rotation.y +=
            shortestAngleDelta(this.partnerPreviewRig.root.rotation.y, lookYaw) *
            (1 - Math.exp(-5 * dt));
        }
        this.partnerAnim = pDist < 4.0 ? 'wave' : 'idle';
        this.partnerSpeed = 0;
      }
    }

    const partnerAnimTime =
      activeBallroomSeq !== null || this.activeCoupleActivity === 'slap_bf'
        ? this.activityTimer
        : this.elapsed + 0.35;

    this.partnerPreviewRig.updateAnimation(
      this.partnerAnim,
      animStepDt,
      partnerAnimTime,
      this.partnerSpeed,
      0,
    );

    this.updateSnowballs(dt);
    this.updateEmoteParticles(dt);

    const isLyingCamera =
      this.activeCoupleActivity === 'sleep_together' ||
      (this.seatedAnchorId !== null && this.seatedPosture === 'lie');

    this.camRig.updateGameplay(
      this.camera,
      activeBallroomSeq !== null
        ? this.activityAnchorCenter
        : this.activeCoupleActivity === 'sleep_together'
          ? { x: 1.78, y: 4.42, z: 37.35 }
          : this.position,
      this.isRunning || this.onIceRink,
      this.allColliders,
      dt,
      isLyingCamera
        ? { anchorHeightOffset: 0.42, floorClearOffset: -0.22, isLying: true }
        : undefined,
    );

    // Extra anti-clipping safeguard: if squeezed into an ultra-tight corner (<0.72m), hide player head only so hair never fills screen
    const headTooClose = this.camRig.lastCameraDistance < 0.72;
    this.playerRig.head.visible = !headTooClose;

    this.emitPresenceIfNeeded(false);

    this.hudSyncAccum += realDt;
    if (this.hudSyncAccum >= 0.18) {
      this.hudSyncAccum = 0;
      this.pushHudSnapshot(false);
    }
  }

  private resolveAreaForCoords(x: number, y: number, z: number): string {
    const indoors = isPointInZone(x, z, this.house.indoorZone);
    if (indoors) {
      if (y >= 3.2) {
        return z < 28.2
          ? 'Private House · Eiffel Balcony'
          : 'Private House · 2nd Floor Bedroom';
      }
      if (x > 2.2 && z > 34.8) return 'Private House · Bathroom';
      if (x > 2.0) return 'Private House · Kitchen & Dining';
      return 'Private House · Living Room';
    }
    if (y >= 3.2 && z >= 24 && z <= 28.5) {
      return 'Private House · Eiffel Balcony';
    }
    if (isPointInZone(x, z, this.house.gardenZone)) {
      return 'Private House · Winter Garden';
    }
    if (x >= -15 && x <= 15 && z >= 21 && z <= 30.5) {
      return 'Private House · Front Courtyard';
    }
    for (const zone of this.world.districtZones) {
      if (isPointInZone(x, z, zone)) {
        return zone.label;
      }
    }
    return 'Place de Noël · Paris Boulevard';
  }

  private resolveActiveArea(): string {
    return this.resolveAreaForCoords(this.position.x, this.position.y, this.position.z);
  }

  private pushHudSnapshot(force = true): void {
    const pitchDeg = Math.round((-this.camRig.pitch * 180) / Math.PI);
    if (pitchDeg !== this.lastCameraPitchDeg) {
      this.lastCameraPitchDeg = pitchDeg;
      document.body.dataset.cameraPitch = String(pitchDeg);
    }
    const nearby = this.findNearestInteractable();
    const seatedAnchor = this.seatedAnchorId
      ? this.allAnchors.find((a) => a.id === this.seatedAnchorId)
      : null;
    const proximity = this.computeProximityContext();
    const handInHand =
      this.activeCoupleActivity === 'hold_hands' || this.activeCoupleActivity === 'walk_together';

    let dynamicActionVerb = nearby?.actionVerb ?? '';
    if (nearby) {
      if (nearby.kind === 'toggle_window') {
        const isOpen = this.house.isWindowOpen(nearby.targetId || 'gf_north_e');
        dynamicActionVerb = isOpen ? 'Close Window (Private)' : 'Open Window';
      } else if (nearby.kind === 'toggle_door' && nearby.targetId === 'balcony') {
        dynamicActionVerb = this.houseStates.balconyDoorOpen
          ? 'Close Balcony Doors (Private)'
          : 'Open Balcony Doors';
      } else if (nearby.kind === 'toggle_house_lights') {
        const isOn =
          nearby.targetId === 'bedroom'
            ? this.houseStates.bedroomLightsOn
            : this.houseStates.livingLightsOn;
        dynamicActionVerb = isOn ? 'Turn Off' : 'Turn On';
      } else {
        const shared = resolveContextualInteractAction(nearby.kind, handInHand, proximity.nearPartner);
        if (shared.actionVerb) {
          dynamicActionVerb = shared.actionVerb;
        }
      }
    }

    const remoteOnline = this.isRemotePartnerOnline();
    const partnerPos = this.partnerPreviewRig.root.position;
    const partnerDist = Math.hypot(
      this.position.x - partnerPos.x,
      this.position.z - partnerPos.z,
    );
    const activeArea = this.resolveActiveArea();

    // Dirty-diff visible HUD signature to eliminate redundant 15/sec React re-renders on mobile!
    const sig = [
      this.screen,
      this.role,
      activeArea,
      this.isIndoors ? 1 : 0,
      this.onIceRink ? 1 : 0,
      this.activeCoupleActivity,
      this.activeBallroomPhrase ?? '',
      this.activeSleepPose,
      this.freeLookMode ? 1 : 0,
      nearby ? `${nearby.id}:${dynamicActionVerb}` : '',
      seatedAnchor ? seatedAnchor.id : '',
      this.weatherSystem.getTimeOfDay(),
      this.weatherSystem.getWeather(),
      this.holdingItem,
      this.statusToast ?? '',
      this.isRunning ? 1 : 0,
      proximity.nearPartner ? 1 : 0,
      proximity.canThrowSnowball ? 1 : 0,
      proximity.nearKitchen ? 1 : 0,
      proximity.nearBathroom ? 1 : 0,
      proximity.nearBed ? 1 : 0,
      proximity.nearLivingTv ? 1 : 0,
      proximity.nearIceRink ? 1 : 0,
      proximity.nearSeatAnchorId ?? '',
      this.holdHandsReleaseState.playerRequested ? 1 : 0,
      this.holdHandsReleaseState.partnerAgreed ? 1 : 0,
      this.selfieMode.active ? `${this.selfieMode.pose}:${this.selfieMode.hideAllUi ? 1 : 0}` : '',
      this.snowballHits,
      remoteOnline ? `${this.remotePartner?.displayName ?? ''}:${Math.round(partnerDist)}` : '',
    ].join('|');

    const nowMs = Date.now();
    if (!force && sig === this.lastHudSignature && nowMs - this.lastHudPushMs < 650) {
      return;
    }
    this.lastHudSignature = sig;
    this.lastHudPushMs = nowMs;

    const partnerAreaLabel = remoteOnline
      ? this.resolveAreaForCoords(partnerPos.x, partnerPos.y, partnerPos.z)
      : '';

    this.callbacks.onHudUpdate({
      screen: this.screen,
      role: this.role,
      activeArea,
      isIndoors: this.isIndoors,
      onIceRink: this.onIceRink,
      animation: this.animation,
      expression: this.expression,
      activeCoupleActivity: this.activeCoupleActivity,
      activeBallroomPhrase: this.activeBallroomPhrase,
      activeSleepPose: this.activeSleepPose,
      position: { ...this.position },
      freeLookMode: this.freeLookMode,
      nearbyInteractable: nearby
        ? {
            id: nearby.id,
            label: nearby.label,
            actionVerb: dynamicActionVerb,
            kind: nearby.kind,
          }
        : null,
      seatedLabel: seatedAnchor ? seatedAnchor.label : null,
      timeOfDay: this.weatherSystem.getTimeOfDay(),
      weather: this.weatherSystem.getWeather(),
      treeLightsOn: this.treeLightsOn,
      lampsOn: this.lampsOn,
      holdingItem: this.holdingItem,
      parkSnowmanStage: this.parkSnowmanStage,
      gardenWaterLevel: this.houseStates.gardenWaterLevel,
      statusToast: this.statusToast,
      isRunning: this.isRunning,
      proximity,
      holdHandsReleaseState: { ...this.holdHandsReleaseState },
      selfieMode: { ...this.selfieMode },
      snowballHits: this.snowballHits,
      onlinePartner: {
        active: remoteOnline,
        displayName: this.remotePartner?.displayName ?? '',
        distance: partnerDist,
        areaLabel: partnerAreaLabel,
      },
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!this.running) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = () => {
    if (!this.running) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const realDt = Math.min(Math.max(rawDt, 0.001), 0.45);

    if (!this.contextLost) {
      this.stepSimulation(dt, realDt);
      this.renderFrame();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.input.detach();

    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.emoteParticleGeo?.dispose();
    if (this.emoteParticleMats) {
      Object.values(this.emoteParticleMats).forEach((m) => m.dispose());
    }
    this.snowballGeo?.dispose();
    this.snowballMat?.dispose();
    this.playerRig.dispose();
    this.customPlayerAvatar?.dispose();
    this.partnerPreviewRig.dispose();
    this.world.dispose();
    this.house.dispose();
    this.npcs.dispose();
    this.weatherSystem.dispose();
    this.envTexture?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
