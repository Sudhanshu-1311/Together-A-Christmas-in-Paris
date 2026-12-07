import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { AnimationState, PlayerRole } from '../types/game';
import { createContactShadowTexture } from '../world/proceduralTextures';

export interface CustomAvatarController {
  root: THREE.Group;
  role: PlayerRole;
  updateAnimation: (
    state: AnimationState,
    dt: number,
    elapsed: number,
    horizontalSpeed: number,
    verticalVelocity: number,
    airHeight?: number,
  ) => void;
  dispose: () => void;
}

/**
 * Loads a custom user-supplied GLB / GLTF / VRM 3D character model,
 * auto-normalizes its scale to authentic anime human height (~1.65m),
 * grounds its feet cleanly at y = 0, binds embedded skeletal animation clips
 * (Idle / Walk / Run / Jump / Sit / Wave) when present, and attaches a
 * floor-locked contact shadow.
 */
export async function loadCustomCharacterModel(
  url: string,
  role: PlayerRole,
  targetHeight = role === 'GIRLFRIEND' ? 1.58 : 1.7,
): Promise<CustomAvatarController> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  const root = new THREE.Group();
  root.name = `CustomCharacter_${role}`;

  const model = gltf.scene;
  model.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  // Auto-normalize height and place feet flush on y = 0
  const bounds = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);

  const rawHeight = Math.max(size.y, 0.01);
  const scale = targetHeight / rawHeight;
  model.scale.setScalar(scale);

  // Re-measure after scaling so feet sit strictly at y = 0 and X/Z centered
  const scaledBounds = new THREE.Box3().setFromObject(model);
  const scaledCenter = new THREE.Vector3();
  scaledBounds.getCenter(scaledCenter);
  model.position.set(-scaledCenter.x, -scaledBounds.min.y, -scaledCenter.z);
  root.add(model);

  // Floor-locked grounded shadow
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowGeo = new THREE.CircleGeometry(0.42, 24);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  // Optional embedded skeletal animation clips
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const clip of gltf.animations) {
    actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
  }

  let activeAction: THREE.AnimationAction | null = null;
  const pickAction = (state: AnimationState): THREE.AnimationAction | null => {
    const keywords: Record<AnimationState, string[]> = {
      idle: ['idle', 'stand', 'breath'],
      walk: ['walk', 'stroll'],
      run: ['run', 'sprint', 'jog'],
      skate: ['skate', 'glide', 'run', 'walk'],
      jump: ['jump', 'fall', 'air'],
      sit: ['sit', 'chair'],
      lie: ['lie', 'sleep', 'rest'],
      wave: ['wave', 'greet', 'hello'],
      happy_cheer: ['cheer', 'happy', 'clap', 'wave', 'idle'],
      shy_pose: ['shy', 'blush', 'idle'],
      shocked_pose: ['shock', 'surprise', 'idle'],
      kiss: ['kiss', 'hug', 'idle'],
      hold_hands: ['walk', 'idle'],
      dance: ['dance', 'waltz', 'idle'],
      ballroom_twirl: ['twirl', 'spin', 'dance', 'waltz', 'idle'],
      ballroom_tango: ['tango', 'dance', 'waltz', 'idle'],
      cook: ['cook', 'work', 'idle'],
      bath: ['sit', 'relax', 'idle'],
      skate_romance: ['skate', 'dance', 'glide', 'walk'],
      propose_kneel: ['kneel', 'propose', 'sit', 'idle'],
      propose_react: ['cheer', 'surprise', 'happy', 'idle'],
      slap_swing: ['slap', 'attack', 'wave', 'idle'],
      slap_recoil: ['hit', 'recoil', 'shock', 'idle'],
      hug: ['hug', 'embrace', 'idle'],
      forehead_kiss: ['kiss', 'hug', 'idle'],
      romantic_dip: ['dance', 'dip', 'idle'],
      stargaze: ['idle', 'stand'],
      throw_snowball: ['throw', 'attack', 'wave', 'idle'],
      dizzy: ['dizzy', 'stun', 'hit', 'idle'],
      selfie_peace: ['pose', 'wave', 'idle'],
      selfie_heart: ['pose', 'cheer', 'idle'],
      selfie_cheek_kiss: ['kiss', 'pose', 'idle'],
      selfie_hug: ['hug', 'pose', 'idle'],
      selfie_funny: ['shock', 'pose', 'idle'],
      selfie_ring: ['pose', 'cheer', 'idle'],
      back_hug: ['hug', 'embrace', 'idle'],
      cheek_kiss: ['kiss', 'hug', 'idle'],
      hand_kiss: ['bow', 'kiss', 'idle'],
      piggyback_carry: ['walk', 'carry', 'idle'],
      piggyback_ride: ['sit', 'idle'],
      pinky_promise: ['wave', 'pose', 'idle'],
      whisper_love: ['idle', 'stand'],
      sleep_chest_cuddle: ['lie', 'sleep', 'rest'],
      sleep_spooning: ['lie', 'sleep', 'rest'],
      sleep_face_to_face: ['lie', 'sleep', 'rest'],
      sleep_arm_pillow: ['lie', 'sleep', 'rest'],
      sleep_cozy_hug: ['lie', 'sleep', 'rest'],
    };
    for (const kw of keywords[state]) {
      for (const [name, action] of actions) {
        if (name.includes(kw)) return action;
      }
    }
    return actions.values().next().value ?? null;
  };

  return {
    root,
    role,
    updateAnimation(state, dt, elapsed, _horizontalSpeed, _verticalVelocity, airHeight = 0) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
      const next = pickAction(state);
      if (next && next !== activeAction) {
        next.reset().fadeIn(0.2).play();
        activeAction?.fadeOut(0.2);
        activeAction = next;
      }
      if (activeAction) {
        mixer.update(safeDt);
      } else {
        // Gentle idle breathing fallback if static GLB has no animation clips
        model.position.y =
          -scaledBounds.min.y + (state === 'walk' || state === 'run' ? Math.abs(Math.sin(elapsed * 8)) * 0.04 : 0);
      }

      const clampedAir = Math.max(0, airHeight);
      contactShadow.visible = state !== 'sit' && state !== 'lie';
      contactShadow.position.y = -clampedAir + 0.018;
      const airScale = 1 / (1 + clampedAir * 0.45);
      contactShadow.scale.set(airScale, airScale, 1);
      shadowMat.opacity = 0.52 / (1 + clampedAir * 0.85);
    },
    dispose() {
      mixer.stopAllAction();
      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    },
  };
}
