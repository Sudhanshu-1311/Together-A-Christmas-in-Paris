import * as THREE from 'three';
import type {
  AABBCollider,
  FurnitureAnchor,
  Vec3,
  WorldInteractable,
  ZoneRect,
} from '../types/game';
import type { WorldBounds } from '../physics/collision';
import {
  createCobblestoneTextures,
  createGlowHaloTexture,
  createLightPoolTexture,
  createLimestoneAshlarTexture,
  createParisFacadeTexture,
  createSlateRoofTexture,
  createSnowGroundTexture,
} from './proceduralTextures';

export const PARIS_WORLD_BOUNDS: WorldBounds = {
  minX: -56,
  maxX: 56,
  minZ: -56,
  maxZ: 54,
};

export interface DistrictWaypoint {
  id: string;
  name: string;
  subtitle: string;
  position: Vec3;
  yaw: number;
}

export const PARIS_WAYPOINTS: DistrictWaypoint[] = [
  {
    id: 'eiffel',
    name: 'Eiffel Tower Plaza',
    subtitle: 'Champ de Mars & Grand Tree',
    position: { x: 0, y: 0, z: 6.5 },
    yaw: Math.PI,
  },
  {
    id: 'market',
    name: 'Christmas Market',
    subtitle: 'Marché de Noël Stalls',
    position: { x: -24, y: 0, z: -6 },
    yaw: -Math.PI / 2,
  },
  {
    id: 'rink',
    name: 'Ice-Skating Rink',
    subtitle: 'Patinoire de Paris',
    position: { x: 20, y: 0, z: -7 },
    yaw: Math.PI / 2,
  },
  {
    id: 'park',
    name: 'Winter Park',
    subtitle: 'Snowman & Snowball Play',
    position: { x: -22, y: 0, z: 18 },
    yaw: -Math.PI * 0.7,
  },
  {
    id: 'cafe',
    name: 'Café Lumière',
    subtitle: 'Terrace Coffee & Cocoa',
    position: { x: 22, y: 0, z: 19 },
    yaw: Math.PI * 0.45,
  },
  {
    id: 'house',
    name: 'Private House',
    subtitle: 'Home, Garden & Eiffel Balcony',
    position: { x: 0, y: 0, z: 21.2 },
    yaw: 0,
  },
  {
    id: 'livingroom',
    name: 'Living Room (Indoors)',
    subtitle: 'Fireplace, Sofa & Cozy Tree',
    position: { x: 0.4, y: 0, z: 30.8 },
    yaw: -0.38,
  },
  {
    id: 'bedroom',
    name: '2nd Floor Bedroom',
    subtitle: 'Panoramic Windows & Eiffel Balcony',
    position: { x: 0.2, y: 3.8, z: 33.4 },
    yaw: Math.PI,
  },
];

export interface ParisOpenWorld {
  group: THREE.Group;
  colliders: AABBCollider[];
  anchors: FurnitureAnchor[];
  interactables: WorldInteractable[];
  iceRinkZone: ZoneRect;
  districtZones: ZoneRect[];
  setTreeLightsOn: (on: boolean) => void;
  setLampsOn: (on: boolean) => void;
  setIndoors: (indoors: boolean) => void;
  setParkSnowmanStage: (stage: number) => void;
  throwSnowball: (origin: Vec3, yaw: number) => void;
  update: (dt: number, elapsed: number, nightGlowFactor: number, wetnessFactor: number) => void;
  dispose: () => void;
}

/**
 * Full Stage 2 Connected Paris Christmas Open World:
 * - Wide-open Eiffel Tower Promenade (zero building overlaps, zero searchlight cones!)
 * - Connected Christmas Market (4 stalls + festive garlands)
 * - Functional Ice-Skating Rink (with clear entry/exit gates)
 * - Winter Park (3-stage buildable snowman + flying snowball play + benches)
 * - Parisian Café Lumière (terrace tables, aligned chairs, barista counter)
 * - Connected Paris Streets & outer Haussmann skyline cleanly beyond all playable districts
 */
export function buildParisOpenWorld(maxAnisotropy: number): ParisOpenWorld {
  const group = new THREE.Group();
  group.name = 'ParisOpenWorld';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const colliders: AABBCollider[] = [];
  const anchors: FurnitureAnchor[] = [];
  const interactables: WorldInteractable[] = [];

  // Shared materials
  const snowTex = createSnowGroundTexture(maxAnisotropy);
  textures.push(snowTex);
  const cobble = createCobblestoneTextures(maxAnisotropy);
  textures.push(cobble.map, cobble.bumpMap);

  const plazaCobbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobble.map,
      bumpMap: cobble.bumpMap,
      bumpScale: 0.032,
      color: '#bac6da',
      roughness: 0.8,
      metalness: 0.06,
    }),
  );

  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#eef4fc', roughness: 0.9 }));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3224', roughness: 0.9 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b4a33', roughness: 0.85 }));
  const woodSlatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b4228', roughness: 0.72 }));
  const castIronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1f2b29', roughness: 0.4, metalness: 0.72 }),
  );
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8f99aa', roughness: 0.86 }));
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#e4bc69', roughness: 0.28, metalness: 0.78 }),
  );

  const dummy = new THREE.Object3D();

  // =========================================================================
  // 1. EXTENDED WINTER GROUND & CONNECTED PARIS STREETS / PLAZAS
  // =========================================================================
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(190, 64)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: snowTex,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.02,
      }),
    ),
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.025;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Central Eiffel Plaza Cobblestones (y = 0)
  const centralPlaza = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(16.5, 48)), plazaCobbleMat);
  centralPlaza.rotation.x = -Math.PI / 2;
  centralPlaza.position.y = 0.0;
  centralPlaza.receiveShadow = true;
  group.add(centralPlaza);

  const addRoadStrip = (x: number, z: number, w: number, l: number) => {
    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, l)), plazaCobbleMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(x, 0.005, z);
    road.receiveShadow = true;
    group.add(road);
  };

  // North-South Grand Avenue: Eiffel Tower (-42) <-> Central Plaza <-> Private House (+28)
  addRoadStrip(0, -8, 9.2, 74);
  // West Boulevard: Central Plaza -> Christmas Market
  addRoadStrip(-23, -6, 32, 7.6);
  // East Boulevard: Central Plaza -> Ice-Skating Rink
  addRoadStrip(21, -7, 26, 7.6);
  // South-West Park Avenue
  addRoadStrip(-18, 17, 28, 5.2);
  // South-East Café Avenue
  addRoadStrip(18, 18, 28, 5.6);
  // Christmas Market Square
  addRoadStrip(-30, -6, 20, 22);
  // Café Terrace Plaza
  addRoadStrip(26, 19, 17, 15);
  // Eiffel Tower Open Courtyard Pad (wide & completely clear of buildings!)
  const eiffelPad = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(14.5, 40)), plazaCobbleMat);
  eiffelPad.rotation.x = -Math.PI / 2;
  eiffelPad.position.set(0, 0.006, -44);
  eiffelPad.receiveShadow = true;
  group.add(eiffelPad);

  // Helper to place an aligned Parisian Bench anywhere in the world
  const addParisBench = (id: string, label: string, cx: number, cz: number, facingYaw: number) => {
    const bench = new THREE.Group();
    bench.position.set(cx, 0, cz);
    bench.rotation.y = facingYaw;
    group.add(bench);

    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.56)), woodSlatMat);
    seat.position.set(0, 0.44, 0.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    bench.add(seat);

    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.44, 0.07)), woodSlatMat);
    backrest.position.set(0, 0.72, -0.22);
    backrest.rotation.x = -0.14;
    backrest.castShadow = true;
    bench.add(backrest);

    const backSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.05, 0.09)), snowCapMat);
    backSnow.position.set(0, 0.94, -0.25);
    bench.add(backSnow);

    const legGeoB = trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.56));
    const armGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.52));
    for (const side of [-0.92, 0.92]) {
      const bLeg = new THREE.Mesh(legGeoB, castIronMat);
      bLeg.position.set(side, 0.23, 0);
      bench.add(bLeg);

      const arm = new THREE.Mesh(armGeo, castIronMat);
      arm.position.set(side, 0.56, 0.02);
      bench.add(arm);
    }

    const forwardX = Math.sin(facingYaw);
    const forwardZ = Math.cos(facingYaw);
    const halfSpanX = Math.abs(Math.cos(facingYaw)) * 1.1 + Math.abs(Math.sin(facingYaw)) * 0.36;
    const halfSpanZ = Math.abs(Math.sin(facingYaw)) * 1.1 + Math.abs(Math.cos(facingYaw)) * 0.36;

    colliders.push({
      id: `collider_${id}`,
      label,
      minX: cx - halfSpanX,
      maxX: cx + halfSpanX,
      minY: 0,
      maxY: 0.98,
      minZ: cz - halfSpanZ,
      maxZ: cz + halfSpanZ,
      solid: true,
    });

    anchors.push({
      id,
      label,
      kind: 'bench',
      seatPosition: { x: cx + forwardX * 0.08, y: 0, z: cz + forwardZ * 0.08 },
      facingYaw,
      exitPosition: { x: cx + forwardX * 1.1, y: 0, z: cz + forwardZ * 1.1 },
      interactRadius: 2.35,
    });

    interactables.push({
      id: `interact_${id}`,
      label,
      actionVerb: 'Sit on Bench',
      kind: 'sit',
      position: { x: cx, y: 0, z: cz },
      radius: 2.35,
      anchorId: id,
    });
  };

  // =========================================================================
  // 2. EIFFEL TOWER AREA (Wide-open Champ de Mars, ZERO overlaps, NO searchlights!)
  // =========================================================================
  const eiffelGroup = new THREE.Group();
  eiffelGroup.position.set(0, 0, -44);
  eiffelGroup.scale.setScalar(0.84);
  group.add(eiffelGroup);

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a8845c',
      emissive: '#e8a248',
      emissiveIntensity: 0.45,
      roughness: 0.44,
      metalness: 0.62,
    }),
  );
  const eiffelGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe099',
      emissive: '#ffb84d',
      emissiveIntensity: 1.4,
      roughness: 0.25,
      metalness: 0.72,
    }),
  );

  // 4 slanted wrought-iron base legs + stone piers (each pier has its own solid collider so you can walk UNDER the arch!)
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.58, 1.45, 14.5, 8));
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(sx * 4.8, 6.6, sz * 4.8);
    leg.rotation.z = sx * 0.24;
    leg.rotation.x = -sz * 0.24;
    eiffelGroup.add(leg);

    const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.4, 2.8)), stoneMat);
    pier.position.set(sx * 6.3, 0.7, sz * 6.3);
    eiffelGroup.add(pier);

    // Individual world-space collider for each pier foot
    const wx = sx * 6.3 * 0.84;
    const wz = -44 + sz * 6.3 * 0.84;
    colliders.push({
      id: `eiffel_pier_${sx}_${sz}`,
      label: 'Eiffel Tower Pier',
      minX: wx - 1.3,
      maxX: wx + 1.3,
      minY: 0,
      maxY: 4.5,
      minZ: wz - 1.3,
      maxZ: wz + 1.3,
      solid: true,
    });
  }

  // Ornamental wrought-iron arches between legs
  for (let i = 0; i < 4; i++) {
    const arch = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.6, 0.34, 8, 22, Math.PI)),
      ironMat,
    );
    const angle = (i * Math.PI) / 2;
    arch.position.set(Math.sin(angle) * 5.2, 3.1, Math.cos(angle) * 5.2);
    arch.rotation.y = angle;
    eiffelGroup.add(arch);
  }

  // 1st Deck + golden Christmas light band
  const deck1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.8, 1.25, 9.8)), ironMat);
  deck1.position.y = 13.0;
  eiffelGroup.add(deck1);
  const deck1Light = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.1, 0.26, 10.1)), eiffelGoldMat);
  deck1Light.position.y = 13.7;
  eiffelGroup.add(deck1Light);

  // Mid tapering body + cross-band
  const midShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.2, 4.5, 14, 4)), ironMat);
  midShaft.position.y = 20.5;
  midShaft.rotation.y = Math.PI / 4;
  eiffelGroup.add(midShaft);

  // 2nd Observation Deck
  const deck2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.8, 1.05, 5.8)), ironMat);
  deck2.position.y = 27.5;
  eiffelGroup.add(deck2);
  const deck2Light = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.1, 0.24, 6.1)), eiffelGoldMat);
  deck2Light.position.y = 28.1;
  eiffelGroup.add(deck2Light);

  // Upper spire, top observation gallery & elegant antenna finial (NO searchlight cones!)
  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.58, 2.05, 22, 4)), ironMat);
  spire.position.y = 38.8;
  spire.rotation.y = Math.PI / 4;
  eiffelGroup.add(spire);

  const topDeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.15, 1.5, 8)), ironMat);
  topDeck.position.y = 50.0;
  eiffelGroup.add(topDeck);

  const topDeckGlow = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.32, 0.14, 8, 16)), eiffelGoldMat);
  topDeckGlow.rotation.x = Math.PI / 2;
  topDeckGlow.position.y = 50.6;
  eiffelGroup.add(topDeckGlow);

  const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.22, 5.4, 8)), eiffelGoldMat);
  antenna.position.y = 53.3;
  eiffelGroup.add(antenna);

  const summitStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.48, 0)), eiffelGoldMat);
  summitStar.position.y = 56.2;
  eiffelGroup.add(summitStar);

  // Soft Anime Golden Glow Halo Sprites & Ground Light Pool Textures (Makoto Shinkai bloom atmosphere!)
  const glowHaloTex = createGlowHaloTexture(
    'rgba(255, 248, 222, 0.96)',
    'rgba(255, 194, 102, 0.46)',
    'rgba(245, 138, 130, 0)',
  );
  const lightPoolTex = createLightPoolTexture();
  textures.push(glowHaloTex, lightPoolTex);

  const eiffelHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: glowHaloTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lampHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: glowHaloTex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lightPoolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: lightPoolTex,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const lightPoolGeo = trackGeo(new THREE.PlaneGeometry(7.2, 7.2));

  // Warm golden Eiffel Tower illumination aura along arches, decks & summit (NO searchlight cones!)
  for (const [hy, hs] of [
    [10, 19],
    [22, 16],
    [35, 13],
    [51, 9.5],
    [56.2, 7.5],
  ] as const) {
    const sp = new THREE.Sprite(eiffelHaloMat);
    sp.position.set(0, hy, 0);
    sp.scale.set(hs, hs, 1);
    eiffelGroup.add(sp);
  }

  // Sparkling Eiffel Christmas lights
  const eiffelSparkleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4cf',
      emissive: '#ffd573',
      emissiveIntensity: 2.2,
      roughness: 0.18,
    }),
  );
  const sparkleCount = 72;
  const eiffelSparkles = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.2, 6, 6)),
    eiffelSparkleMat,
    sparkleCount,
  );
  for (let i = 0; i < sparkleCount; i++) {
    const t = i / sparkleCount;
    const h = 4.5 + t * 44;
    const r = THREE.MathUtils.lerp(5.8, 0.72, t);
    const a = i * 2.39996;
    dummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    dummy.scale.setScalar(0.88 + (i % 3) * 0.25);
    dummy.updateMatrix();
    eiffelSparkles.setMatrixAt(i, dummy.matrix);
  }
  eiffelSparkles.computeBoundingSphere();
  eiffelGroup.add(eiffelSparkles);

  // Romantic Photo Arch framing the Eiffel Tower at (0, 0, -21) — tall & airy so Eiffel lower arch shines cleanly!
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -21);
  group.add(archGroup);
  for (const side of [-4.6, 4.6]) {
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 4.1, 10)), castIronMat);
    col.position.set(side, 2.05, 0);
    archGroup.add(col);
    colliders.push({
      id: `photo_arch_${side}`,
      label: 'Eiffel Photo Arch Pillar',
      minX: side - 0.25,
      maxX: side + 0.25,
      minY: 0,
      maxY: 4.1,
      minZ: -21.25,
      maxZ: -20.75,
      solid: true,
    });
  }
  const archGarland = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(4.6, 0.11, 8, 28, Math.PI)),
    pineMat,
  );
  archGarland.position.set(0, 4.05, 0);
  archGroup.add(archGarland);
  // Warm golden fairy lights tracing the photo arch
  const archBulbGeo = trackGeo(new THREE.SphereGeometry(0.065, 6, 6));
  for (let i = 1; i < 15; i++) {
    const ang = (i / 15) * Math.PI;
    const bulb = new THREE.Mesh(archBulbGeo, eiffelGoldMat);
    bulb.position.set(Math.cos(ang) * 4.6, 4.05 + Math.sin(ang) * 4.6, 0.08);
    archGroup.add(bulb);
  }

  // Grand Christmas Tree in Central Plaza at (-9.5, 0, -9.5)
  const treePos = new THREE.Vector3(-9.5, 0, -9.5);
  const treeGroup = new THREE.Group();
  treeGroup.position.copy(treePos);
  group.add(treeGroup);

  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.52, 1.4, 10)), trunkMat);
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  const treeGarlandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe49e',
      emissive: '#ffb84d',
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.5,
    }),
  );

  for (const tier of [
    { y: 1.95, r: 2.65, h: 2.1 },
    { y: 3.1, r: 2.25, h: 1.95 },
    { y: 4.15, r: 1.82, h: 1.8 },
    { y: 5.1, r: 1.38, h: 1.55 },
    { y: 5.95, r: 0.94, h: 1.35 },
    { y: 6.62, r: 0.52, h: 1.05 },
  ]) {
    const bough = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tier.r, tier.h, 10)), pineMat);
    bough.position.y = tier.y;
    bough.rotation.y = tier.y * 0.45;
    bough.castShadow = true;
    treeGroup.add(bough);

    // Offset rotated secondary pine layer for lush multi-pointed anime Christmas tree silhouette (NO blobby balls!)
    const boughSub = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tier.r * 0.96, tier.h * 0.92, 10)), pineMat);
    boughSub.position.y = tier.y - 0.12;
    boughSub.rotation.y = tier.y * 0.45 + Math.PI / 10;
    treeGroup.add(boughSub);

    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(tier.r * 0.82, 0.06, 6, 18)), snowCapMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = tier.y - tier.h * 0.38;
    treeGroup.add(rim);

    // Warm glowing golden tinsel garland wrapping each tier
    const garland = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(tier.r * 0.72, 0.032, 6, 20)), treeGarlandMat);
    garland.rotation.x = Math.PI / 2 + 0.14;
    garland.position.y = tier.y - tier.h * 0.18;
    treeGroup.add(garland);
  }

  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff0b2',
      emissive: '#ffc44d',
      emissiveIntensity: 2.4,
      roughness: 0.16,
      metalness: 0.72,
    }),
  );
  const treeStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.46, 0)), starMat);
  treeStar.position.y = 7.26;
  treeGroup.add(treeStar);

  // Soft anime starlight glow halo around the Christmas tree star
  const treeStarHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: glowHaloTex,
      color: '#ffe09c',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const treeStarHalo = new THREE.Sprite(treeStarHaloMat);
  treeStarHalo.position.set(0, 7.28, 0);
  treeStarHalo.scale.set(4.6, 4.6, 1);
  treeGroup.add(treeStarHalo);

  // Warm golden ground glow pool under the Christmas tree
  const treeGroundPool = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(10.5, 10.5)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: lightPoolTex,
        color: '#ffd086',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
  );
  treeGroundPool.rotation.x = -Math.PI / 2;
  treeGroundPool.position.y = 0.035;
  treeGroup.add(treeGroundPool);

  const ornamentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe6a3',
      emissive: '#ffbc5e',
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.65,
    }),
  );
  const ornamentMesh = new THREE.InstancedMesh(trackGeo(new THREE.SphereGeometry(0.105, 8, 8)), ornamentMat, 78);
  const ornamentColors = [
    new THREE.Color('#ffe088'),
    new THREE.Color('#ff708d'),
    new THREE.Color('#fff8e8'),
    new THREE.Color('#ffb566'),
    new THREE.Color('#f6b4d6'),
  ];
  for (let i = 0; i < 78; i++) {
    const t = i / 78;
    const h = 1.38 + t * 5.25;
    const r = THREE.MathUtils.lerp(2.38, 0.36, t);
    const a = i * 2.18;
    dummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.16);
    dummy.updateMatrix();
    ornamentMesh.setMatrixAt(i, dummy.matrix);
    ornamentMesh.setColorAt(i, ornamentColors[i % ornamentColors.length]);
  }
  ornamentMesh.computeBoundingSphere();
  treeGroup.add(ornamentMesh);

  const treePointLight = new THREE.PointLight('#ffca78', 16, 20, 1.8);
  treePointLight.position.set(treePos.x, 3.6, treePos.z);
  group.add(treePointLight);

  const giftPalette = ['#c6283d', '#245848', '#d4a348', '#354f85'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const dist = 1.45 + (i % 2) * 0.35;
    const gw = 0.48 + (i % 3) * 0.12;
    const gh = 0.36 + (i % 2) * 0.18;
    const gift = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gw, gh, gw)),
      trackMat(new THREE.MeshStandardMaterial({ color: giftPalette[i % giftPalette.length], roughness: 0.48 })),
    );
    gift.position.set(Math.cos(a) * dist, gh * 0.5, Math.sin(a) * dist);
    gift.rotation.y = a;
    treeGroup.add(gift);
  }

  colliders.push({
    id: 'christmas_tree',
    label: 'Grand Christmas Tree',
    minX: treePos.x - 2.1,
    maxX: treePos.x + 2.1,
    minY: 0,
    maxY: 7.4,
    minZ: treePos.z - 2.1,
    maxZ: treePos.z + 2.1,
    solid: true,
  });
  interactables.push({
    id: 'interact_tree_lights',
    label: 'Grand Christmas Tree',
    actionVerb: 'Toggle Tree Lights',
    kind: 'toggle_tree_lights',
    position: { x: treePos.x, y: 0, z: treePos.z },
    radius: 3.6,
  });

  // Central Plaza & Eiffel Promenade Benches
  addParisBench('bench_plaza_west', 'West Eiffel Bench', -6.4, 2.2, Math.PI * 0.78);
  addParisBench('bench_plaza_east', 'East Eiffel Bench', 6.4, 2.2, -Math.PI * 0.78);
  addParisBench('bench_eiffel_view', 'Eiffel Viewing Bench', 8.5, -28, -Math.PI * 0.72);

  // =========================================================================
  // 3. CHRISTMAS MARKET (West District: x = -38..-20, z = -16..+4)
  // =========================================================================
  const chaletWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5c3826', roughness: 0.84 }));
  const counterMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d8c2a3', roughness: 0.52 }));
  const awningRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#a82235', roughness: 0.74 }));
  const awningGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1e5b44', roughness: 0.76 }));
  const awningBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#274375', roughness: 0.76 }));

  const addMarketStall = (opts: {
    id: string;
    label: string;
    x: number;
    z: number;
    rotY: number;
    roofMat: THREE.Material;
    interactKind: 'warm_drink' | 'market_gift' | 'coffee_drink';
    actionVerb: string;
  }) => {
    const stall = new THREE.Group();
    stall.position.set(opts.x, 0, opts.z);
    stall.rotation.y = opts.rotY;
    group.add(stall);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 1.15, 2.2)), chaletWoodMat);
    base.position.y = 0.575;
    base.castShadow = true;
    stall.add(base);

    const counter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 0.12, 2.5)), counterMat);
    counter.position.y = 1.18;
    stall.add(counter);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.15, 1.7, 0.15));
    for (const [px, pz] of [
      [-1.65, -0.95],
      [1.65, -0.95],
      [-1.65, 0.95],
      [1.65, 0.95],
    ] as const) {
      const p = new THREE.Mesh(postGeo, chaletWoodMat);
      p.position.set(px, 2.0, pz);
      stall.add(p);
    }

    const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.9, 1.4, 4)), opts.roofMat);
    roof.position.y = 3.5;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.15, 1, 0.88);
    roof.castShadow = true;
    stall.add(roof);

    const snow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.74, 0.52, 4)), snowCapMat);
    snow.position.y = 3.96;
    snow.rotation.y = Math.PI / 4;
    snow.scale.set(1.14, 1, 0.87);
    stall.add(snow);

    // Decorative stall display props
    const propA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10)), goldTrimMat);
    propA.position.set(-0.7, 1.48, 0.2);
    stall.add(propA);
    const propB = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.45, 0.4, 0.45)),
      opts.roofMat,
    );
    propB.position.set(0.75, 1.44, 0.15);
    stall.add(propB);

    const halfX = Math.abs(Math.cos(opts.rotY)) * 2.0 + Math.abs(Math.sin(opts.rotY)) * 1.35;
    const halfZ = Math.abs(Math.sin(opts.rotY)) * 2.0 + Math.abs(Math.cos(opts.rotY)) * 1.35;

    colliders.push({
      id: `stall_${opts.id}`,
      label: opts.label,
      minX: opts.x - halfX,
      maxX: opts.x + halfX,
      minY: 0,
      maxY: 4.1,
      minZ: opts.z - halfZ,
      maxZ: opts.z + halfZ,
      solid: true,
    });

    const fx = Math.sin(opts.rotY) * 1.85;
    const fz = Math.cos(opts.rotY) * 1.85;
    interactables.push({
      id: `interact_${opts.id}`,
      label: opts.label,
      actionVerb: opts.actionVerb,
      kind: opts.interactKind,
      position: { x: opts.x + fx, y: 0, z: opts.z + fz },
      radius: 3.1,
    });
  };

  // Plaza Hot Chocolate Kiosk + 4 Christmas Market Stalls
  addMarketStall({
    id: 'plaza_cocoa',
    label: 'Chocolat Chaud Chalet',
    x: 9.8,
    z: -8.6,
    rotY: -0.5,
    roofMat: awningRedMat,
    interactKind: 'warm_drink',
    actionVerb: 'Take Hot Chocolate',
  });
  addMarketStall({
    id: 'market_crepes',
    label: 'Marché Crêpes & Cocoa',
    x: -30,
    z: -14.5,
    rotY: 0,
    roofMat: awningRedMat,
    interactKind: 'warm_drink',
    actionVerb: 'Order Hot Chocolate',
  });
  addMarketStall({
    id: 'market_gifts',
    label: 'Parisian Gift Boutique',
    x: -38.5,
    z: -6,
    rotY: Math.PI / 2,
    roofMat: awningGreenMat,
    interactKind: 'market_gift',
    actionVerb: 'Pick Up Wrapped Gift',
  });
  addMarketStall({
    id: 'market_bakery',
    label: 'Pain d’Épices & Coffee',
    x: -30,
    z: 2.5,
    rotY: Math.PI,
    roofMat: awningBlueMat,
    interactKind: 'coffee_drink',
    actionVerb: 'Take Spiced Coffee',
  });
  addMarketStall({
    id: 'market_ornaments',
    label: 'Noël Ornament Shop',
    x: -21.5,
    z: -14.5,
    rotY: 0,
    roofMat: awningGreenMat,
    interactKind: 'market_gift',
    actionVerb: 'Pick Up Gift Ornament',
  });

  // Market stalls already illuminate via emissive garlands & warm awning bounce (no extra PointLight needed)

  // =========================================================================
  // 4. ICE-SKATING RINK (East District: x = 20..38, z = -15..+1)
  // =========================================================================
  const iceRinkZone: ZoneRect = {
    id: 'ice_rink',
    label: 'Patinoire de Paris · Ice Rink',
    minX: 20.5,
    maxX: 37.5,
    minZ: -14.5,
    maxZ: 0.5,
  };

  const iceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#cbe8ff',
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );
  const iceSurface = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(18, 16)), iceMat);
  iceSurface.rotation.x = -Math.PI / 2;
  iceSurface.position.set(29, 0.02, -7);
  iceSurface.receiveShadow = true;
  group.add(iceSurface);

  // Rink timber barrier walls with TWO wide safe open entry/exit gates (West gate z = -8.5..-5.5 & South gate x = 27.5..30.5)
  const rinkWallMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b382a', roughness: 0.72 }));
  const addRinkWall = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.88, d)), rinkWallMat);
    mesh.position.set((minX + maxX) / 2, 0.44, (minZ + maxZ) / 2);
    mesh.castShadow = true;
    group.add(mesh);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04)), snowCapMat);
    cap.position.set((minX + maxX) / 2, 0.9, (minZ + maxZ) / 2);
    group.add(cap);

    colliders.push({
      id: `rink_${id}`,
      label: 'Ice Rink Barrier',
      minX,
      maxX,
      minY: 0,
      maxY: 1.0,
      minZ,
      maxZ,
      solid: true,
    });
  };

  // North solid wall
  addRinkWall('north', 19.6, 38.4, -15.4, -14.8);
  // East solid wall
  addRinkWall('east', 37.8, 38.4, -15.4, 1.4);
  // West wall split around safe 3.2m entry gate (z: -8.6 .. -5.4)
  addRinkWall('west_n', 19.6, 20.2, -15.4, -8.6);
  addRinkWall('west_s', 19.6, 20.2, -5.4, 1.4);
  // South wall split around safe 3.2m exit gate (x: 27.4 .. 30.6)
  addRinkWall('south_w', 19.6, 27.4, 0.8, 1.4);
  addRinkWall('south_e', 30.6, 38.4, 0.8, 1.4);

  // Contextual E interactables at Ice Rink entry gate & center so couples can start Ice Skate Together near the rink
  interactables.push(
    {
      id: 'interact_ice_rink_entry',
      label: 'Patinoire de Paris Ice Rink',
      actionVerb: 'Ice Skate Together',
      kind: 'ice_skate_rink',
      position: { x: 20.6, y: 0, z: -7.0 },
      radius: 4.2,
    },
    {
      id: 'interact_ice_rink_center',
      label: 'Patinoire de Paris Ice Rink',
      actionVerb: 'Ice Skate Together',
      kind: 'ice_skate_rink',
      position: { x: 29.0, y: 0, z: -7.0 },
      radius: 8.6,
    },
  );

  // Festive Ice Rink Corner Posts with Glowing Christmas Lantern Orbs
  const rinkBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff1c9',
      emissive: '#ffbd59',
      emissiveIntensity: 1.8,
      roughness: 0.25,
    }),
  );
  for (const [rx, rz] of [
    [19.9, -15.1],
    [38.1, -15.1],
    [19.9, 1.1],
    [38.1, 1.1],
    [19.9, -8.6],
    [19.9, -5.4],
    [27.4, 1.1],
    [30.6, 1.1],
  ] as const) {
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 2.15, 8)), castIronMat);
    post.position.set(rx, 1.08, rz);
    const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 10, 10)), rinkBulbMat);
    orb.position.set(rx, 2.22, rz);
    group.add(post, orb);
  }

  // Festive Ice Rink Spectator Bench
  addParisBench('bench_rink', 'Ice Rink Bench', 24.5, 3.2, Math.PI);

  // =========================================================================
  // 5. WINTER PARK (South-West District: x = -36..-16, z = 12..30)
  // =========================================================================
  // Park benches
  addParisBench('bench_park_1', 'Winter Park Bench', -20, 22, -Math.PI * 0.5);
  addParisBench('bench_park_2', 'Snowman View Bench', -31, 15, Math.PI * 0.25);

  // Buildable 3-Stage Park Snowman at (-27, 0, 22)
  const snowmanGroup = new THREE.Group();
  snowmanGroup.position.set(-27, 0, 22);
  group.add(snowmanGroup);

  const smBase = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.72, 16, 14)), snowCapMat);
  smBase.position.y = 0.62;
  smBase.castShadow = true;
  snowmanGroup.add(smBase);

  const smTorso = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.52, 16, 14)), snowCapMat);
  smTorso.position.y = 1.56;
  smTorso.castShadow = true;
  snowmanGroup.add(smTorso);

  const smScarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.09, 8, 16)), awningRedMat);
  smScarf.rotation.x = Math.PI / 2;
  smScarf.position.y = 2.02;
  snowmanGroup.add(smScarf);

  const smHeadGroup = new THREE.Group();
  smHeadGroup.position.y = 2.34;
  const smHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.36, 14, 12)), snowCapMat);
  smHeadGroup.add(smHead);
  const carrotMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e66c2c', roughness: 0.65 }));
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.28, 8)), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, 0.42);
  smHeadGroup.add(nose);
  const hatBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 14)), castIronMat);
  hatBrim.position.y = 0.32;
  const hatTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 14)), castIronMat);
  hatTop.position.y = 0.5;
  smHeadGroup.add(hatBrim, hatTop);
  snowmanGroup.add(smHeadGroup);

  const setParkSnowmanStage = (stage: number) => {
    smBase.visible = stage >= 1;
    smTorso.visible = stage >= 2;
    smScarf.visible = stage >= 2;
    smHeadGroup.visible = stage >= 3;
  };
  setParkSnowmanStage(1); // Starts with base snowball ready to build!

  colliders.push({
    id: 'park_snowman',
    label: 'Park Snowman',
    minX: -27.85,
    maxX: -26.15,
    minY: 0,
    maxY: 2.8,
    minZ: 21.15,
    maxZ: 22.85,
    solid: true,
  });
  interactables.push({
    id: 'interact_park_snowman',
    label: 'Park Snowman Area',
    actionVerb: 'Build Snowman',
    kind: 'snowman_build',
    position: { x: -27, y: 0, z: 22 },
    radius: 3.1,
    targetId: 'park',
  });

  // Snowball Play Pile at (-22.5, 0, 14.5)
  const snowballPile = new THREE.Group();
  snowballPile.position.set(-22.5, 0, 14.5);
  for (const [sx, sy, sz] of [
    [-0.2, 0.16, 0],
    [0.2, 0.16, 0],
    [0, 0.16, 0.24],
    [0, 0.4, 0.08],
  ] as const) {
    const sb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 10)), snowCapMat);
    sb.position.set(sx, sy, sz);
    snowballPile.add(sb);
  }
  group.add(snowballPile);
  interactables.push({
    id: 'interact_snowball_pile',
    label: 'Snowball Play Pile',
    actionVerb: 'Throw Snowball',
    kind: 'snowball_throw',
    position: { x: -22.5, y: 0, z: 14.5 },
    radius: 2.7,
  });

  // Active flying snowball mesh pool (1 active snowball arc at a time, zero GC)
  const flyingSnowball = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 10)), snowCapMat);
  flyingSnowball.visible = false;
  group.add(flyingSnowball);
  let sbActive = false;
  let sbVel = new THREE.Vector3();

  // Park Flower Planters
  const flowerRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d94560', roughness: 0.65 }));
  for (const [fx, fz] of [
    [-25, 11],
    [-33, 22],
    [-18, 25],
  ] as const) {
    const bed = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.25, 0.42, 12)), stoneMat);
    bed.position.set(fx, 0.21, fz);
    group.add(bed);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const fl = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 8, 8)), flowerRedMat);
      fl.position.set(fx + Math.cos(a) * 0.55, 0.56, fz + Math.sin(a) * 0.55);
      group.add(fl);
    }
    colliders.push({
      id: `park_flower_${fx}_${fz}`,
      label: 'Winter Flower Bed',
      minX: fx - 1.2,
      maxX: fx + 1.2,
      minY: 0,
      maxY: 0.8,
      minZ: fz - 1.2,
      maxZ: fz + 1.2,
      solid: true,
    });
  }

  // =========================================================================
  // 6. PARISIAN CAFÉ LUMIÈRE (South-East District: x = 18..36, z = 12..28)
  // =========================================================================
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(31, 0, 20);
  group.add(cafeGroup);

  const limestoneTex = createLimestoneAshlarTexture(maxAnisotropy);
  const slateRoofTex = createSlateRoofTexture(maxAnisotropy);
  textures.push(limestoneTex, slateRoofTex);

  const creamLimestoneMat = trackMat(
    new THREE.MeshStandardMaterial({ map: limestoneTex, color: '#f3ebdc', roughness: 0.82 }),
  );
  const stoneTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ede4d5', roughness: 0.78 }));
  const slateMansardMat = trackMat(
    new THREE.MeshStandardMaterial({ map: slateRoofTex, color: '#c4d2e8', roughness: 0.58, metalness: 0.28 }),
  );
  const warmWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: '#ffb84d',
      emissiveIntensity: 1.4,
      roughness: 0.22,
    }),
  );

  const cafeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 6.2, 9.6)), creamLimestoneMat);
  cafeBody.position.y = 3.1;
  cafeBody.castShadow = true;
  cafeGroup.add(cafeBody);

  // Café cornice + authentic pitched Mansard roof + snow cap + upper windows
  const cafeCornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.7, 0.24, 10.1)), stoneTrimMat);
  cafeCornice.position.y = 6.22;
  const cafeMansard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.5, 9.2)), slateMansardMat);
  cafeMansard.position.y = 7.05;
  const cafeRoofSlopeW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 1.85, 9.9)), slateMansardMat);
  cafeRoofSlopeW.position.set(-3.55, 7.0, 0);
  cafeRoofSlopeW.rotation.z = -0.34;
  const cafeRoofSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.7, 0.24, 9.1)), snowCapMat);
  cafeRoofSnow.position.y = 7.9;
  const cafeSignBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.42, 8.6)), castIronMat);
  cafeSignBand.position.set(-3.66, 3.45, 0);
  const cafeGoldTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.1, 8.6)), goldTrimMat);
  cafeGoldTrim.position.set(-3.68, 3.68, 0);
  cafeGroup.add(cafeCornice, cafeMansard, cafeRoofSlopeW, cafeRoofSnow, cafeSignBand, cafeGoldTrim);

  // Burgundy Parisian café awning facing west toward terrace
  const cafeAwning = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.2, 8.8)), awningRedMat);
  cafeAwning.position.set(-4.55, 2.95, 0);
  cafeAwning.rotation.z = 0.26;
  cafeAwning.castShadow = true;
  cafeGroup.add(cafeAwning);

  // Warm glowing café ground & 2nd-floor windows with crisp bronze mullions & openwork Juliet railings
  for (const wz of [-2.4, 0, 2.4]) {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.26, 1.94)), stoneTrimMat);
    frame.position.set(-3.58, 1.65, wz);
    const win = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.74, 2.08)), warmWindowMat);
    win.rotation.y = -Math.PI / 2;
    win.position.set(-3.64, 1.65, wz);
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 2.08, 0.06)), castIronMat);
    mullionV.position.set(-3.66, 1.65, wz);
    const mullionH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.06, 1.74)), castIronMat);
    mullionH.position.set(-3.66, 1.85, wz);

    const upFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 1.72, 1.54)), stoneTrimMat);
    upFrame.position.set(-3.58, 4.85, wz);
    const upWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.36, 1.56)), warmWindowMat);
    upWin.rotation.y = -Math.PI / 2;
    upWin.position.set(-3.64, 4.85, wz);
    const upMulV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 1.56, 0.05)), castIronMat);
    upMulV.position.set(-3.66, 4.85, wz);
    const upRailTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 1.56)), castIronMat);
    upRailTop.position.set(-3.72, 4.54, wz);
    const upRailBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.05, 1.56)), castIronMat);
    upRailBot.position.set(-3.72, 4.08, wz);
    cafeGroup.add(frame, win, mullionV, mullionH, upFrame, upWin, upMulV, upRailTop, upRailBot);
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.46, 0.035)), castIronMat);
      bar.position.set(-3.74, 4.31, wz + b * 0.22);
      cafeGroup.add(bar);
    }
  }

  colliders.push({
    id: 'cafe_building',
    label: 'Café Lumière',
    minX: 27.3,
    maxX: 34.7,
    minY: 0,
    maxY: 7.5,
    minZ: 15.1,
    maxZ: 24.9,
    solid: true,
  });

  // Barista Counter Window Interaction
  interactables.push({
    id: 'interact_cafe_counter',
    label: 'Café Lumière Bar',
    actionVerb: 'Order Parisian Coffee',
    kind: 'coffee_drink',
    position: { x: 26.2, y: 0, z: 20 },
    radius: 3.0,
  });

  // Two Romantic Bistro Tables + 4 Aligned Café Chairs on Café Terrace
  const addBistroTableAndChairs = (idx: number, tx: number, tz: number) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.22, 0.76, 10)), castIronMat);
    leg.position.set(tx, 0.38, tz);
    group.add(leg);

    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 18)), counterMat);
    top.position.set(tx, 0.78, tz);
    top.castShadow = true;
    group.add(top);

    // Two porcelain mugs on the table
    for (const side of [-0.2, 0.2]) {
      const mug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 8)), snowCapMat);
      mug.position.set(tx + side, 0.86, tz);
      group.add(mug);
    }

    colliders.push({
      id: `cafe_table_${idx}`,
      label: 'Café Bistro Table',
      minX: tx - 0.58,
      maxX: tx + 0.58,
      minY: 0,
      maxY: 0.9,
      minZ: tz - 0.58,
      maxZ: tz + 0.58,
      solid: true,
    });

    // Left and Right aligned café chairs facing the table
    for (const side of [-1, 1] as const) {
      const cx = tx + side * 0.98;
      const cz = tz;
      const facingYaw = side === -1 ? Math.PI / 2 : -Math.PI / 2;

      const chair = new THREE.Group();
      chair.position.set(cx, 0, cz);
      chair.rotation.y = facingYaw;
      group.add(chair);

      const cSeat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.24, 0.05, 16)), woodSlatMat);
      cSeat.position.y = 0.44;
      chair.add(cSeat);

      // Elegant open wrought-iron Parisian bistro chair back (no solid slab clipping!)
      const cBackTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.045, 0.04)), castIronMat);
      cBackTop.position.set(0, 0.88, -0.24);
      const cBackMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.035, 0.035)), castIronMat);
      cBackMid.position.set(0, 0.66, -0.24);
      chair.add(cBackTop, cBackMid);
      for (const bx of [-0.18, 0, 0.18]) {
        const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.46, 6)), castIronMat);
        post.position.set(bx, 0.66, -0.24);
        chair.add(post);
      }

      // Four slender bistro legs
      for (const [lx, lz] of [
        [-0.16, -0.16],
        [0.16, -0.16],
        [-0.16, 0.16],
        [0.16, 0.16],
      ] as const) {
        const legMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.44, 6)), castIronMat);
        legMesh.position.set(lx, 0.22, lz);
        chair.add(legMesh);
      }

      // Seat slightly forward along facing so back clears backrest cleanly
      const fwdX = Math.sin(facingYaw) * 0.06;
      const fwdZ = Math.cos(facingYaw) * 0.06;
      const anchorId = `cafe_chair_${idx}_${side === -1 ? 'w' : 'e'}`;
      anchors.push({
        id: anchorId,
        label: 'Café Terrace Chair',
        kind: 'chair',
        seatPosition: { x: cx + fwdX, y: 0, z: cz + fwdZ },
        facingYaw,
        exitPosition: { x: cx, y: 0, z: cz + 1.05 },
        interactRadius: 1.9,
      });

      interactables.push({
        id: `interact_${anchorId}`,
        label: 'Café Lumière Chair',
        actionVerb: 'Sit at Café Table',
        kind: 'sit',
        position: { x: cx, y: 0, z: cz },
        radius: 1.9,
        anchorId,
      });
    }
  };

  addBistroTableAndChairs(1, 22.8, 17.6);
  addBistroTableAndChairs(2, 22.8, 22.4);

  // =========================================================================
  // 7. PARISIAN STREETLAMPS (Across Boulevards, Plaza, Market & Café)
  // =========================================================================
  const lampGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff2cf',
      emissive: '#ffbe61',
      emissiveIntensity: 2.1,
      roughness: 0.2,
    }),
  );
  const lampCoords: Array<[number, number]> = [
    [-9.2, 6.2],
    [9.2, 6.2],
    [-7.5, -18],
    [7.5, -18],
    [-19, -2.5],
    [-19, -9.5],
    [17, -2.5],
    [17, -11.5],
    [-14, 15],
    [15, 16],
    [-6.2, 20],
    [6.2, 20],
  ];

  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 3.9, 10));
  const lampBaseGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.5, 10));
  const lampLanternGeo = trackGeo(new THREE.CylinderGeometry(0.26, 0.18, 0.56, 6));
  const lampCapGeo = trackGeo(new THREE.ConeGeometry(0.36, 0.32, 6));

  lampCoords.forEach(([lx, lz], idx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    group.add(lamp);

    const base = new THREE.Mesh(lampBaseGeo, castIronMat);
    base.position.y = 0.25;
    lamp.add(base);

    const pole = new THREE.Mesh(lampPostGeo, castIronMat);
    pole.position.y = 2.2;
    lamp.add(pole);

    const lantern = new THREE.Mesh(lampLanternGeo, lampGlassMat);
    lantern.position.y = 4.35;
    lamp.add(lantern);

    const cap = new THREE.Mesh(lampCapGeo, castIronMat);
    cap.position.y = 4.78;
    lamp.add(cap);

    // Soft Anime Golden Glow Halo around every streetlamp lantern + warm cobblestone light pool!
    const lampHalo = new THREE.Sprite(lampHaloMat);
    lampHalo.position.y = 4.38;
    lampHalo.scale.set(2.9, 2.9, 1);
    lamp.add(lampHalo);

    const pool = new THREE.Mesh(lightPoolGeo, lightPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.036, 0);
    lamp.add(pool);

    // Streetlamps use emissive lanterns + glow halo sprites + warm ground light pools for crisp mobile FPS!

    colliders.push({
      id: `streetlamp_${idx}`,
      label: 'Parisian Streetlamp',
      minX: lx - 0.34,
      maxX: lx + 0.34,
      minY: 0,
      maxY: 4.9,
      minZ: lz - 0.34,
      maxZ: lz + 0.34,
      solid: true,
    });
  });

  interactables.push({
    id: 'interact_lamps',
    label: 'Paris Boulevard Streetlamps',
    actionVerb: 'Toggle Streetlamps',
    kind: 'toggle_lamps',
    position: { x: -9.2, y: 0, z: 6.2 },
    radius: 2.6,
  });

  // =========================================================================
  // 7B. FESTIVE OVERHEAD BOULEVARD GARLANDS & PARISIAN MORRIS COLUMNS
  // =========================================================================
  const garlandBulbGeo = trackGeo(new THREE.SphereGeometry(0.052, 7, 7));
  const addOverheadGarland = (x1: number, z1: number, x2: number, z2: number) => {
    const steps = 14;
    const wirePts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const gx = x1 + (x2 - x1) * t;
      const gz = z1 + (z2 - z1) * t;
      const sag = Math.sin(t * Math.PI) * 0.85;
      const gy = 6.45 - sag;
      wirePts.push(new THREE.Vector3(gx, gy + 0.04, gz));
      if (i > 0 && i < steps) {
        const bulb = new THREE.Mesh(
          garlandBulbGeo,
          i % 3 === 0 ? warmWindowMat : lampGlassMat,
        );
        bulb.position.set(gx, gy, gz);
        group.add(bulb);
      }
    }
    const wireCurve = new THREE.CatmullRomCurve3(wirePts);
    const wireMesh = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(wireCurve, 18, 0.015, 5, false)),
      castIronMat,
    );
    group.add(wireMesh);
  };
  addOverheadGarland(-9.2, 6.2, 9.2, 6.2);
  addOverheadGarland(-7.5, -18, 7.5, -18);
  addOverheadGarland(-6.2, 20, 6.2, 20);

  // Classic Dark-Green Parisian Morris Columns framing the main plaza corners
  const morrisGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b3f35', roughness: 0.45, metalness: 0.42 }));
  const posterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2dec0',
      emissive: '#ffcf86',
      emissiveIntensity: 0.45,
      roughness: 0.65,
    }),
  );
  for (const [mx, mz] of [
    [-14.5, 9.5],
    [14.5, 9.5],
    [-14.5, -15.5],
  ] as const) {
    const col = new THREE.Group();
    col.position.set(mx, 0, mz);
    const mBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.78, 0.55, 12)), morrisGreenMat);
    mBase.position.y = 0.275;
    const mDrum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 2.35, 14)), posterMat);
    mDrum.position.y = 1.72;
    const mCanopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.84, 0.76, 0.3, 12)), morrisGreenMat);
    mCanopy.position.y = 3.05;
    const mDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.76, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      morrisGreenMat,
    );
    mDome.position.y = 3.2;
    const mSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.12, 0.65, 8)), goldTrimMat);
    mSpire.position.y = 4.25;
    col.add(mBase, mDrum, mCanopy, mDome, mSpire);
    group.add(col);
    colliders.push({
      id: `morris_${mx}_${mz}`,
      label: 'Parisian Morris Column',
      minX: mx - 0.85,
      maxX: mx + 0.85,
      minY: 0,
      maxY: 4.5,
      minZ: mz - 0.85,
      maxZ: mz + 0.85,
      solid: true,
    });
  }

  // =========================================================================
  // 8. COZY PARISIAN NEIGHBORHOOD TOWNHOUSES & SHOPS (FILLING EMPTY SPACES!)
  // =========================================================================
  const facadeTex = createParisFacadeTexture();
  textures.push(facadeTex);
  const buildingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: '#ffffff',
      roughness: 0.76,
      metalness: 0.06,
    }),
  );

  // Reusable composite Anime Parisian Townhouse & Christmas Boutique builder
  const addParisTownhouse = (opts: {
    id: string;
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    awningMat: THREE.Material;
    tint: string;
  }) => {
    const house = new THREE.Group();
    house.position.set(opts.x, 0, opts.z);
    house.rotation.y = opts.rotY;
    group.add(house);

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: limestoneTex,
        color: opts.tint,
        roughness: 0.82,
      }),
    );

    // Main masonry body
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w, opts.h, opts.d)), wallMat);
    body.position.y = opts.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    // Limestone string-course moldings & roof cornice
    const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w + 0.3, 0.22, opts.d + 0.3)), stoneTrimMat);
    belt.position.y = 3.5;
    const cornice = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(opts.w + 0.55, 0.28, opts.d + 0.55)), stoneTrimMat);
    cornice.position.y = opts.h + 0.1;
    house.add(belt, cornice);

    // Authentic Pitched Mansard Zinc-Slate Roof + Snow Cap (never a skewed cone!)
    const mansard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w - 0.8, 2.0, opts.d - 0.8)),
      slateMansardMat,
    );
    mansard.position.y = opts.h + 1.15;
    const frontSlope = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w + 0.3, 2.25, 0.18)),
      slateMansardMat,
    );
    frontSlope.position.set(0, opts.h + 1.15, opts.d * 0.5 - 0.12);
    frontSlope.rotation.x = -0.35;
    const roofSnow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w - 0.9, 0.24, opts.d - 0.9)),
      snowCapMat,
    );
    roofSnow.position.y = opts.h + 2.24;
    const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.2, 0.95)), wallMat);
    chimney.position.set(opts.w * 0.28, opts.h + 2.4, -opts.d * 0.25);
    house.add(mansard, frontSlope, roofSnow, chimney);

    // Ground-floor Parisian Boutique Shopfront + Striped Awning + Warm Glowing Windows
    const shopFrame = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w - 1.2, 2.8, 0.16)),
      castIronMat,
    );
    shopFrame.position.set(0, 1.5, opts.d * 0.5 + 0.04);
    const shopGlow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(opts.w - 1.8, 2.25)),
      warmWindowMat,
    );
    shopGlow.position.set(0, 1.48, opts.d * 0.5 + 0.14);
    const awning = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.w - 0.9, 0.18, 1.55)),
      opts.awningMat,
    );
    awning.position.set(0, 3.05, opts.d * 0.5 + 0.72);
    awning.rotation.x = 0.28;
    house.add(shopFrame, shopGlow, awning);

    // Upper floor warm glowing Parisian windows with dark mullions & openwork Juliet railings
    const cols = Math.max(2, Math.floor(opts.w / 3.4));
    const floors = Math.max(1, Math.floor((opts.h - 3.6) / 3.2));
    for (let fl = 0; fl < floors; fl++) {
      const wy = 5.15 + fl * 3.1;
      for (let c = 0; c < cols; c++) {
        const wx = -((cols - 1) * 2.8) / 2 + c * 2.8;
        const winBg = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.32, 1.75)), warmWindowMat);
        winBg.position.set(wx, wy, opts.d * 0.5 + 0.06);
        const wMulV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 1.75, 0.04)), castIronMat);
        wMulV.position.set(wx, wy, opts.d * 0.5 + 0.08);
        const wMulH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.05, 0.04)), castIronMat);
        wMulH.position.set(wx, wy + 0.12, opts.d * 0.5 + 0.08);
        const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.05, 0.16)), castIronMat);
        railTop.position.set(wx, wy - 0.42, opts.d * 0.5 + 0.14);
        const railBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.54, 0.05, 0.16)), castIronMat);
        railBot.position.set(wx, wy - 0.88, opts.d * 0.5 + 0.14);
        house.add(winBg, wMulV, wMulH, railTop, railBot);
        for (let b = -2; b <= 2; b++) {
          const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.46, 0.035)), castIronMat);
          bar.position.set(wx + b * 0.3, wy - 0.65, opts.d * 0.5 + 0.18);
          house.add(bar);
        }
      }
    }

    // Two Roof Dormer Windows
    for (const dx of [-opts.w * 0.24, opts.w * 0.24]) {
      const dBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 1.35, 0.8)), stoneTrimMat);
      dBox.position.set(dx, opts.h + 1.12, opts.d * 0.5 - 0.25);
      const dWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.82, 0.95)), warmWindowMat);
      dWin.position.set(dx, opts.h + 1.1, opts.d * 0.5 + 0.17);
      house.add(dBox, dWin);
    }

    // World-aligned bounding box collider so player & camera never clip into neighborhood houses!
    const halfX = (Math.abs(Math.cos(opts.rotY)) * opts.w + Math.abs(Math.sin(opts.rotY)) * opts.d) * 0.52;
    const halfZ = (Math.abs(Math.sin(opts.rotY)) * opts.w + Math.abs(Math.cos(opts.rotY)) * opts.d) * 0.52;
    colliders.push({
      id: `townhouse_${opts.id}`,
      label: `Parisian House (${opts.id})`,
      minX: opts.x - halfX,
      maxX: opts.x + halfX,
      minY: 0,
      maxY: opts.h + 2.4,
      minZ: opts.z - halfZ,
      maxZ: opts.z + halfZ,
      solid: true,
    });
  };

  // 8 Charming Parisian Townhouses & Christmas Shops surrounding the playable avenues (zero Eiffel overlap!)
  addParisTownhouse({
    id: 'boulangerie',
    x: -47,
    z: 18,
    w: 11.5,
    h: 8.2,
    d: 8.5,
    rotY: Math.PI / 2,
    awningMat: awningRedMat,
    tint: '#f3e7d4',
  });
  addParisTownhouse({
    id: 'librairie',
    x: -47,
    z: 33,
    w: 11.0,
    h: 10.6,
    d: 8.5,
    rotY: Math.PI / 2,
    awningMat: awningGreenMat,
    tint: '#ebe0cf',
  });
  addParisTownhouse({
    id: 'fleuriste',
    x: -31,
    z: 45.5,
    w: 12.5,
    h: 8.2,
    d: 8.2,
    rotY: Math.PI,
    awningMat: awningBlueMat,
    tint: '#f5ead9',
  });
  addParisTownhouse({
    id: 'villa_east',
    x: 22,
    z: 45.5,
    w: 13.0,
    h: 10.4,
    d: 8.5,
    rotY: Math.PI,
    awningMat: awningRedMat,
    tint: '#efe2ce',
  });
  addParisTownhouse({
    id: 'patisserie',
    x: 47,
    z: 33,
    w: 11.5,
    h: 8.6,
    d: 8.5,
    rotY: -Math.PI / 2,
    awningMat: awningGreenMat,
    tint: '#f4e9d8',
  });
  addParisTownhouse({
    id: 'chocolatier',
    x: 47,
    z: 16,
    w: 11.0,
    h: 10.5,
    d: 8.5,
    rotY: -Math.PI / 2,
    awningMat: awningBlueMat,
    tint: '#ece1cf',
  });
  addParisTownhouse({
    id: 'atelier_nw',
    x: -47,
    z: -28,
    w: 12.0,
    h: 10.6,
    d: 8.5,
    rotY: Math.PI / 2,
    awningMat: awningRedMat,
    tint: '#f0e4d2',
  });
  addParisTownhouse({
    id: 'galerie_ne',
    x: 47,
    z: -26,
    w: 12.0,
    h: 10.2,
    d: 8.5,
    rotY: -Math.PI / 2,
    awningMat: awningGreenMat,
    tint: '#ebe0ce',
  });

  // Outer Haussmann Paris Skyline (beyond ±58m playable world & strictly clear of Eiffel Tower!)
  const skylinePositions: Array<[number, number, number, number]> = [
    [-62, -44, 13, 16],
    [-66, -12, 14, 18],
    [-66, 8, 13, 16],
    [-62, 46, 14, 17],
    [-48, 56, 14, 16],
    [62, -44, 13, 16],
    [66, -12, 14, 18],
    [66, 8, 13, 16],
    [62, 46, 14, 17],
    [48, 56, 14, 16],
    [-34, -74, 14, 15],
    [34, -74, 14, 15],
  ];

  for (let i = 0; i < skylinePositions.length; i++) {
    const [bx, bz, bw, bh] = skylinePositions[i];
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    bGroup.lookAt(0, 0, 0);
    group.add(bGroup);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, 8)), buildingMat);
    body.position.y = bh * 0.5;
    bGroup.add(body);

    const roofMansard = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bw - 0.6, 2.6, 7.4)),
      slateMansardMat,
    );
    roofMansard.position.y = bh + 1.3;
    const roofCapSnow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(bw - 0.8, 0.25, 7.2)),
      snowCapMat,
    );
    roofCapSnow.position.y = bh + 2.68;
    bGroup.add(roofMansard, roofCapSnow);
  }

  // =========================================================================
  // 9. LUSH ORGANIC ANIME BLOSSOM & SNOW-FROSTED EVERGREEN TREES (Instanced!)
  //    Replaces geometric cones with painterly multi-canopy foliage matching the reference board
  // =========================================================================
  const pineCoords: Array<[number, number, number]> = [];
  // Outer boulevard park rim
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const r = 53.5 + ((i * 7) % 6) * 1.1;
    const px = Math.sin(angle) * r;
    const pz = Math.cos(angle) * r;
    if (Math.abs(px) < 17 && pz < -24) continue;
    if (Math.abs(px) > 41 && Math.abs(pz) < 42) continue;
    pineCoords.push([px, pz, 0.92 + ((i * 13) % 9) * 0.05]);
  }
  // Romantic pastel-pink blossom & winter evergreen trees framing the boulevards, lawns & park
  const parkTreeSpots: Array<[number, number, number]> = [
    [-16.5, -24, 1.08],
    [-22, -28, 1.15],
    [-28, -24, 0.98],
    [16.5, -24, 1.08],
    [22, -28, 1.14],
    [28, -24, 0.98],
    [-16.5, 28.5, 0.96],
    [-36, 26, 1.1],
    [-36, 12, 1.02],
    [14.5, 28, 0.96],
    [14.5, 36, 1.04],
    [35, 34, 1.1],
    [-36, -18, 0.98],
    [38, -20, 1.06],
    [-16, -42, 1.18],
    [16, -42, 1.18],
  ];
  pineCoords.push(...parkTreeSpots);

  const pineCount = pineCoords.length;
  const pineTrunkInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.3, 2.3, 8)),
    trunkMat,
    pineCount,
  );
  // White base material so per-instance colors tint cleanly into both rich anime evergreens & sakura blossom pink
  const animeTreeCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.02,
    }),
  );
  const canopyMainInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(1.55, 1)),
    animeTreeCanopyMat,
    pineCount,
  );
  const canopyLeftInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(1.18, 1)),
    animeTreeCanopyMat,
    pineCount,
  );
  const canopyRightInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(1.12, 1)),
    animeTreeCanopyMat,
    pineCount,
  );
  const canopyCrownInst = new THREE.InstancedMesh(
    trackGeo(new THREE.IcosahedronGeometry(1.02, 1)),
    animeTreeCanopyMat,
    pineCount,
  );
  const mainTint = new THREE.Color();
  const accentTint = new THREE.Color();
  const crownTint = new THREE.Color();

  for (let i = 0; i < pineCount; i++) {
    const [px, pz, scale] = pineCoords[i];
    const rot = i * 0.73;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    // Alternate romantic pastel-pink sakura blossom trees & frosted anime evergreens
    const isBlossom = i % 3 === 0 || i >= 64 && i % 2 === 0;

    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.position.set(px, 1.15 * scale, pz);
    dummy.updateMatrix();
    pineTrunkInst.setMatrixAt(i, dummy.matrix);

    // Organic overlapping foliage puffs
    dummy.position.set(px, 3.05 * scale, pz);
    dummy.scale.set(scale * 1.12, scale * 0.88, scale * 1.12);
    dummy.updateMatrix();
    canopyMainInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px + cosR * 0.92 * scale, 2.75 * scale, pz + sinR * 0.92 * scale);
    dummy.scale.set(scale * 1.04, scale * 0.84, scale * 1.04);
    dummy.updateMatrix();
    canopyLeftInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px - cosR * 0.86 * scale, 2.85 * scale, pz - sinR * 0.86 * scale);
    dummy.scale.set(scale * 1.0, scale * 0.86, scale * 1.0);
    dummy.updateMatrix();
    canopyRightInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px + sinR * 0.28 * scale, 4.12 * scale, pz - cosR * 0.28 * scale);
    dummy.scale.set(scale * 0.96, scale * 0.78, scale * 0.96);
    dummy.updateMatrix();
    canopyCrownInst.setMatrixAt(i, dummy.matrix);

    if (isBlossom) {
      // Soft sakura pink / blush lavender blossoms matching the reference board
      mainTint.setHSL(0.945 + ((i % 4) - 1.5) * 0.008, 0.76, 0.7);
      accentTint.setHSL(0.935 + ((i % 3) - 1) * 0.01, 0.78, 0.76);
      crownTint.setHSL(0.96, 0.82, 0.85);
    } else {
      // Painterly deep blue-pine evergreen with cool moonlit snow-frosted crown
      mainTint.setHSL(0.46 + ((i % 5) - 2) * 0.014, 0.44, 0.16 + (i % 3) * 0.02);
      accentTint.setHSL(0.48 + ((i % 3) - 1) * 0.012, 0.4, 0.21);
      crownTint.set('#d8e2f6');
    }

    canopyMainInst.setColorAt(i, mainTint);
    canopyLeftInst.setColorAt(i, accentTint);
    canopyRightInst.setColorAt(i, mainTint);
    canopyCrownInst.setColorAt(i, crownTint);
  }
  pineTrunkInst.computeBoundingSphere();
  canopyMainInst.computeBoundingSphere();
  canopyLeftInst.computeBoundingSphere();
  canopyRightInst.computeBoundingSphere();
  canopyCrownInst.computeBoundingSphere();
  group.add(pineTrunkInst, canopyMainInst, canopyLeftInst, canopyRightInst, canopyCrownInst);

  const districtZones: ZoneRect[] = [
    iceRinkZone,
    { id: 'rink_area', label: 'Patinoire de Paris · Ice Rink', minX: 17.5, maxX: 39.5, minZ: -16.5, maxZ: 2.5 },
    { id: 'market', label: 'Marché de Noël · Christmas Market', minX: -43, maxX: -17, minZ: -19, maxZ: 7 },
    { id: 'park', label: 'Jardin d’Hiver · Winter Park', minX: -40, maxX: -14, minZ: 10, maxZ: 32 },
    { id: 'cafe', label: 'Café Lumière · Paris Bistro', minX: 16, maxX: 38, minZ: 11, maxZ: 30 },
    { id: 'eiffel', label: 'Eiffel Tower Promenade', minX: -16, maxX: 16, minZ: -55, maxZ: -18 },
  ];

  let treeLightsOn = true;
  let lampsOn = true;
  let indoors = false;

  return {
    group,
    colliders,
    anchors,
    interactables,
    iceRinkZone,
    districtZones,
    setTreeLightsOn(on: boolean) {
      treeLightsOn = on;
      starMat.emissiveIntensity = on ? 2.0 : 0.05;
      ornamentMat.emissiveIntensity = on ? 1.65 : 0.04;
      treePointLight.intensity = on ? 14 : 0;
      treePointLight.visible = on && !indoors;
    },
    setLampsOn(on: boolean) {
      lampsOn = on;
      lampGlassMat.emissiveIntensity = on ? 2.1 : 0.08;
      lampHaloMat.opacity = on ? 0.95 : 0.0;
      lightPoolMat.opacity = on ? 0.85 : 0.0;
    },
    setIndoors(isIndoors: boolean) {
      if (indoors === isIndoors) return;
      indoors = isIndoors;
      treePointLight.visible = treeLightsOn && !indoors;
    },
    setParkSnowmanStage,
    throwSnowball(origin: Vec3, yaw: number) {
      flyingSnowball.position.set(origin.x, origin.y + 1.35, origin.z);
      flyingSnowball.visible = true;
      sbVel.set(Math.sin(yaw) * 11.5, 4.2, Math.cos(yaw) * 11.5);
      sbActive = true;
    },
    update(dt: number, elapsed: number, nightGlowFactor: number, wetnessFactor: number) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

      // Eiffel Tower gentle golden twinkle (NO searchlight cones!)
      summitStar.rotation.y = elapsed * 0.65;
      eiffelSparkleMat.emissiveIntensity =
        (0.5 + nightGlowFactor * 1.7) * (0.85 + Math.sin(elapsed * 3.0) * 0.22);
      eiffelGoldMat.emissiveIntensity = 0.65 + nightGlowFactor * 1.55;
      ironMat.emissiveIntensity = 0.08 + nightGlowFactor * 0.48;

      // Tree star & lamps adapt to time of day
      treeStar.rotation.y = elapsed * 0.8;
      if (treeLightsOn) {
        ornamentMat.emissiveIntensity =
          (0.6 + nightGlowFactor * 1.15) * (0.9 + Math.sin(elapsed * 2.4) * 0.14);
      }
      if (lampsOn) {
        lampGlassMat.emissiveIntensity = 0.35 + nightGlowFactor * 1.95;
      }
      warmWindowMat.emissiveIntensity = 0.3 + nightGlowFactor * 1.2;

      // Cobblestones glisten slightly when raining
      plazaCobbleMat.roughness = THREE.MathUtils.lerp(0.8, 0.32, wetnessFactor);

      // Update flying snowball arc
      if (sbActive) {
        sbVel.y -= 14.5 * safeDt;
        flyingSnowball.position.x += sbVel.x * safeDt;
        flyingSnowball.position.y += sbVel.y * safeDt;
        flyingSnowball.position.z += sbVel.z * safeDt;
        if (flyingSnowball.position.y <= 0.12) {
          sbActive = false;
          flyingSnowball.visible = false;
        }
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
