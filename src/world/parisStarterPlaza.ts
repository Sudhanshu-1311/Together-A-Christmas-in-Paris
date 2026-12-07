import * as THREE from 'three';
import type {
  AABBCollider,
  FurnitureAnchor,
  GraphicsQuality,
  WorldInteractable,
} from '../types/game';
import type { WorldBounds } from '../physics/collision';
import {
  createCobblestoneTextures,
  createParisFacadeTexture,
  createSnowflakeTexture,
  createSnowGroundTexture,
} from './proceduralTextures';

export const STAGE1_WORLD_BOUNDS: WorldBounds = {
  minX: -24,
  maxX: 24,
  minZ: -18,
  maxZ: 22,
};

export interface ParisStarterWorld {
  group: THREE.Group;
  colliders: AABBCollider[];
  anchors: FurnitureAnchor[];
  interactables: WorldInteractable[];
  setTreeLightsOn: (on: boolean) => void;
  setLampsOn: (on: boolean) => void;
  setSnowQuality: (quality: GraphicsQuality) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Stage 1 Paris Christmas Starter Plaza:
 * Features the illuminated Eiffel Tower vista, decorated Christmas tree,
 * aligned Parisian benches, hot-chocolate chalet kiosk, wrought-iron lamps,
 * Haussmann twilight skyline, instanced snow pines, and pooled snowfall.
 */
export function buildParisStarterPlaza(maxAnisotropy: number): ParisStarterWorld {
  const group = new THREE.Group();
  group.name = 'ParisStarterPlaza';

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

  // 1. Extended Winter Terrain Horizon (no boxed void)
  const snowTex = createSnowGroundTexture(maxAnisotropy);
  textures.push(snowTex);
  const outerGround = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(145, 48)),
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
  outerGround.position.y = -0.02;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // 2. Central Parisian Cobblestone Plaza (offset +0.02 on Y to prevent Z-fighting)
  const cobble = createCobblestoneTextures(maxAnisotropy);
  textures.push(cobble.map, cobble.bumpMap);
  const plazaFloor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(21.5, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: cobble.map,
        bumpMap: cobble.bumpMap,
        bumpScale: 0.035,
        color: '#b8c4d9',
        roughness: 0.82,
        metalness: 0.05,
      }),
    ),
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.y = 0.0;
  plazaFloor.receiveShadow = true;
  group.add(plazaFloor);

  // Decorative stone curb ring around plaza
  const curbRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(21.5, 0.24, 10, 64)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#7e8ba0', roughness: 0.84, metalness: 0.05 })),
  );
  curbRing.rotation.x = Math.PI / 2;
  curbRing.position.y = 0.06;
  group.add(curbRing);

  // 3. Eiffel Tower Landmark (Grand composite silhouette framed cleanly in full height at z = -42)
  const eiffelGroup = new THREE.Group();
  eiffelGroup.position.set(0, 0, -42);
  eiffelGroup.scale.setScalar(0.76);
  group.add(eiffelGroup);

  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4c4648',
      roughness: 0.45,
      metalness: 0.65,
    }),
  );
  const eiffelGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: '#ffb84d',
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.7,
    }),
  );

  // 4 slanted base legs converging to 1st & 2nd decks
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.55, 1.45, 14, 6));
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const leg = new THREE.Mesh(legGeo, ironMat);
    leg.position.set(sx * 4.8, 6.4, sz * 4.8);
    leg.rotation.z = sx * 0.24;
    leg.rotation.x = -sz * 0.24;
    eiffelGroup.add(leg);

    // Stone pier foot
    const pier = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.8, 1.4, 2.8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#7c818d', roughness: 0.85, metalness: 0.05 })),
    );
    pier.position.set(sx * 6.3, 0.7, sz * 6.3);
    eiffelGroup.add(pier);
  }

  // Ornamental arches between legs
  for (let i = 0; i < 4; i++) {
    const arch = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(4.6, 0.35, 8, 20, Math.PI)),
      ironMat,
    );
    const angle = (i * Math.PI) / 2;
    arch.position.set(Math.sin(angle) * 5.2, 3.0, Math.cos(angle) * 5.2);
    arch.rotation.y = angle;
    eiffelGroup.add(arch);
  }

  // 1st Observation Deck + golden light rim
  const deck1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.6, 1.2, 9.6)), ironMat);
  deck1.position.y = 12.8;
  eiffelGroup.add(deck1);

  const deck1Light = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.9, 0.25, 9.9)), eiffelGoldMat);
  deck1Light.position.y = 13.5;
  eiffelGroup.add(deck1Light);

  // Mid tapering lattice body
  const midShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.1, 4.4, 14, 4)), ironMat);
  midShaft.position.y = 20.2;
  midShaft.rotation.y = Math.PI / 4;
  eiffelGroup.add(midShaft);

  // 2nd Observation Deck
  const deck2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.6, 1.0, 5.6)), ironMat);
  deck2.position.y = 27.2;
  eiffelGroup.add(deck2);

  const deck2Light = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.9, 0.22, 5.9)), eiffelGoldMat);
  deck2Light.position.y = 27.8;
  eiffelGroup.add(deck2Light);

  // Upper spire & top deck
  const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 2.0, 22, 4)), ironMat);
  spire.position.y = 38.6;
  spire.rotation.y = Math.PI / 4;
  eiffelGroup.add(spire);

  const topDeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.3, 1.1, 1.5, 8)), ironMat);
  topDeck.position.y = 49.8;
  eiffelGroup.add(topDeck);

  const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.22, 5.5, 8)), eiffelGoldMat);
  antenna.position.y = 53.2;
  eiffelGroup.add(antenna);

  // Sparkling Eiffel fairy lights (twinkle subtly in update)
  const eiffelSparkleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff1c1',
      emissive: '#ffcf6b',
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  const sparkleGeo = trackGeo(new THREE.SphereGeometry(0.18, 6, 6));
  const sparkleCount = 48;
  const eiffelSparkles = new THREE.InstancedMesh(sparkleGeo, eiffelSparkleMat, sparkleCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sparkleCount; i++) {
    const t = i / sparkleCount;
    const h = 4 + t * 44;
    const r = THREE.MathUtils.lerp(5.8, 0.7, t);
    const a = i * 2.39996;
    dummy.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
    dummy.scale.setScalar(0.85 + (i % 3) * 0.25);
    dummy.updateMatrix();
    eiffelSparkles.setMatrixAt(i, dummy.matrix);
  }
  eiffelSparkles.computeBoundingSphere();
  eiffelGroup.add(eiffelSparkles);

  // Rotating Eiffel Lighthouse Beacon at summit
  const beaconGroup = new THREE.Group();
  beaconGroup.position.y = 50.8;
  const beaconConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe3a3',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const beamGeo = trackGeo(new THREE.ConeGeometry(2.6, 26, 12, 1, true));
  const beamA = new THREE.Mesh(beamGeo, beaconConeMat);
  beamA.rotation.z = Math.PI / 2;
  beamA.position.x = 13;
  beaconGroup.add(beamA);
  const beamB = new THREE.Mesh(beamGeo, beaconConeMat);
  beamB.rotation.z = -Math.PI / 2;
  beamB.position.x = -13;
  beaconGroup.add(beamB);
  eiffelGroup.add(beaconGroup);

  // 4. Grand Decorated Christmas Tree at (-7.5, 0, -6.5)
  const treePos = new THREE.Vector3(-7.5, 0, -6.5);
  const treeGroup = new THREE.Group();
  treeGroup.position.copy(treePos);
  group.add(treeGroup);

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3224', roughness: 0.9 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b4a33', roughness: 0.85 }));
  const snowCapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#eef4fc', roughness: 0.92 }));

  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.38, 0.52, 1.4, 10)), trunkMat);
  trunk.position.y = 0.7;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  const tierSpecs = [
    { y: 2.1, r: 2.55, h: 2.2 },
    { y: 3.4, r: 2.1, h: 2.0 },
    { y: 4.55, r: 1.62, h: 1.8 },
    { y: 5.55, r: 1.15, h: 1.5 },
    { y: 6.35, r: 0.68, h: 1.2 },
  ];
  for (const tier of tierSpecs) {
    const bough = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tier.r, tier.h, 12)), pineMat);
    bough.position.y = tier.y;
    bough.castShadow = true;
    bough.receiveShadow = true;
    treeGroup.add(bough);

    // Snow rim collar on each tier
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(tier.r * 0.78, 0.09, 6, 14)), snowCapMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = tier.y - tier.h * 0.34;
    treeGroup.add(rim);
  }

  // Tree star & glowing ornaments (toggled by interaction)
  const starMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ffb830',
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.75,
    }),
  );
  const treeStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.42, 0)), starMat);
  treeStar.position.y = 7.22;
  treeGroup.add(treeStar);

  const ornamentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffdf8e',
      emissive: '#ffad42',
      emissiveIntensity: 1.7,
      roughness: 0.22,
      metalness: 0.65,
    }),
  );
  const ornamentGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  const ornamentMesh = new THREE.InstancedMesh(ornamentGeo, ornamentMat, 42);
  const ornamentColors = [
    new THREE.Color('#ffd36b'),
    new THREE.Color('#e84a5f'),
    new THREE.Color('#fff5e0'),
    new THREE.Color('#ff9d52'),
  ];
  for (let i = 0; i < 42; i++) {
    const t = i / 42;
    const h = 1.45 + t * 5.0;
    const radius = THREE.MathUtils.lerp(2.25, 0.42, t);
    const angle = i * 2.15;
    dummy.position.set(Math.cos(angle) * radius, h, Math.sin(angle) * radius);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ornamentMesh.setMatrixAt(i, dummy.matrix);
    ornamentMesh.setColorAt(i, ornamentColors[i % ornamentColors.length]);
  }
  ornamentMesh.computeBoundingSphere();
  treeGroup.add(ornamentMesh);

  const treePointLight = new THREE.PointLight('#ffbf69', 14, 15, 1.8);
  treePointLight.position.set(treePos.x, 3.6, treePos.z);
  group.add(treePointLight);

  // Gift boxes nestled around tree base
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
    gift.castShadow = true;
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
    label: 'Christmas Tree Lights',
    actionVerb: 'Toggle Tree Lights',
    kind: 'toggle_tree_lights',
    position: { x: treePos.x, y: 0, z: treePos.z },
    radius: 3.6,
  });

  // 5. Two Aligned Parisian Park Benches (with verified FurnitureAnchors & solid colliders)
  const woodSlatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#6b4228', roughness: 0.72, metalness: 0.05 }));
  const castIronMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1f2b29', roughness: 0.42, metalness: 0.72 }));

  const addParisBench = (
    id: string,
    label: string,
    cx: number,
    cz: number,
    facingYaw: number,
  ) => {
    const bench = new THREE.Group();
    bench.position.set(cx, 0, cz);
    bench.rotation.y = facingYaw;
    group.add(bench);

    // Seat slats (top surface at y = 0.46)
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.56)), woodSlatMat);
    seat.position.set(0, 0.44, 0.04);
    seat.castShadow = true;
    seat.receiveShadow = true;
    bench.add(seat);

    // Backrest slats
    const backrest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.44, 0.07)), woodSlatMat);
    backrest.position.set(0, 0.72, -0.22);
    backrest.rotation.x = -0.14;
    backrest.castShadow = true;
    bench.add(backrest);

    // Snow dusting along top of backrest
    const backSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.05, 0.09)), snowCapMat);
    backSnow.position.set(0, 0.94, -0.25);
    bench.add(backSnow);

    // Cast-iron legs & armrests
    const legGeoB = trackGeo(new THREE.BoxGeometry(0.08, 0.46, 0.56));
    const armGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.52));
    for (const side of [-0.92, 0.92]) {
      const bLeg = new THREE.Mesh(legGeoB, castIronMat);
      bLeg.position.set(side, 0.23, 0);
      bLeg.castShadow = true;
      bench.add(bLeg);

      const arm = new THREE.Mesh(armGeo, castIronMat);
      arm.position.set(side, 0.56, 0.02);
      bench.add(arm);
    }

    // Compute world-space AABB for axis-aligned or rotated bench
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

    const anchor: FurnitureAnchor = {
      id,
      label,
      kind: 'bench',
      seatPosition: {
        x: cx + forwardX * 0.08,
        y: 0,
        z: cz + forwardZ * 0.08,
      },
      facingYaw,
      exitPosition: {
        x: cx + forwardX * 1.05,
        y: 0,
        z: cz + forwardZ * 1.05,
      },
      interactRadius: 2.35,
    };
    anchors.push(anchor);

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

  // Both benches face inward/northward toward the Eiffel Tower & central plaza
  addParisBench('bench_west', 'West Parisian Bench', -5.4, 3.2, Math.PI * 0.78);
  addParisBench('bench_east', 'East Parisian Bench', 5.4, 3.2, -Math.PI * 0.78);

  // 6. Hot Chocolate Chalet Kiosk at (8.8, 0, -5.8)
  const kioskPos = new THREE.Vector3(8.8, 0, -5.8);
  const kiosk = new THREE.Group();
  kiosk.position.copy(kioskPos);
  kiosk.rotation.y = -0.45;
  group.add(kiosk);

  const chaletWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5c3826', roughness: 0.84 }));
  const awningRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#a82235', roughness: 0.74 }));
  const counterMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d8c2a3', roughness: 0.52 }));
  const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d9aa4e', roughness: 0.28, metalness: 0.82 }));

  const kioskBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.15, 2.2)), chaletWoodMat);
  kioskBase.position.y = 0.575;
  kioskBase.castShadow = true;
  kioskBase.receiveShadow = true;
  kiosk.add(kioskBase);

  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.12, 2.5)), counterMat);
  counterTop.position.y = 1.18;
  counterTop.castShadow = true;
  kiosk.add(counterTop);

  // Corner timber posts
  const postGeo = trackGeo(new THREE.BoxGeometry(0.16, 1.7, 0.16));
  for (const [px, pz] of [
    [-1.55, -0.95],
    [1.55, -0.95],
    [-1.55, 0.95],
    [1.55, 0.95],
  ] as const) {
    const post = new THREE.Mesh(postGeo, chaletWoodMat);
    post.position.set(px, 2.0, pz);
    post.castShadow = true;
    kiosk.add(post);
  }

  // Pitched chalet roof + snow blanket
  const roof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.75, 1.45, 4)), awningRedMat);
  roof.position.y = 3.5;
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.15, 1, 0.88);
  roof.castShadow = true;
  kiosk.add(roof);

  const roofSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.62, 0.55, 4)), snowCapMat);
  roofSnow.position.y = 3.98;
  roofSnow.rotation.y = Math.PI / 4;
  roofSnow.scale.set(1.14, 1, 0.87);
  kiosk.add(roofSnow);

  // Brass hot-chocolate urn on counter
  const urn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 0.58, 12)), brassMat);
  urn.position.set(-0.6, 1.52, 0.25);
  kiosk.add(urn);

  const kioskLight = new THREE.PointLight('#ffca7a', 9, 12, 1.8);
  kioskLight.position.set(kioskPos.x - 0.8, 2.5, kioskPos.z + 1.2);
  group.add(kioskLight);

  colliders.push({
    id: 'hot_chocolate_kiosk',
    label: 'Chocolat Chaud Chalet',
    minX: kioskPos.x - 2.15,
    maxX: kioskPos.x + 2.15,
    minY: 0,
    maxY: 4.1,
    minZ: kioskPos.z - 1.9,
    maxZ: kioskPos.z + 1.9,
    solid: true,
  });

  interactables.push({
    id: 'interact_cocoa_kiosk',
    label: 'Chocolat Chaud Chalet',
    actionVerb: 'Take Hot Chocolate',
    kind: 'warm_drink',
    position: { x: kioskPos.x - 0.9, y: 0, z: kioskPos.z + 1.4 },
    radius: 3.1,
  });

  // 7. Parisian Wrought-Iron Streetlamps (4 around the plaza)
  const lampGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff2cf',
      emissive: '#ffbe61',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );
  const lampLights: THREE.PointLight[] = [];
  const lampCoords: Array<[number, number]> = [
    [-9.2, 6.2],
    [9.2, 6.2],
    [-11.5, -1.5],
    [11.5, -1.5],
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
    pole.castShadow = true;
    lamp.add(pole);

    const lantern = new THREE.Mesh(lampLanternGeo, lampGlassMat);
    lantern.position.y = 4.35;
    lamp.add(lantern);

    const cap = new THREE.Mesh(lampCapGeo, castIronMat);
    cap.position.y = 4.78;
    lamp.add(cap);

    // Budget active unshadowed point lights cleanly (2 shared warm plaza lamps + tree + kiosk = 4 total)
    if (idx < 2) {
      const pt = new THREE.PointLight('#ffd084', 10, 16, 1.8);
      pt.position.set(lx, 4.2, lz);
      group.add(pt);
      lampLights.push(pt);
    }

    colliders.push({
      id: `streetlamp_${idx}`,
      label: 'Parisian Streetlamp',
      minX: lx - 0.36,
      maxX: lx + 0.36,
      minY: 0,
      maxY: 4.9,
      minZ: lz - 0.36,
      maxZ: lz + 0.36,
      solid: true,
    });
  });

  interactables.push({
    id: 'interact_lamps',
    label: 'Plaza Streetlamps',
    actionVerb: 'Toggle Plaza Lamps',
    kind: 'toggle_lamps',
    position: { x: -9.2, y: 0, z: 6.2 },
    radius: 2.6,
  });

  // 8. Low Stone Holiday Planters (for solid collision testing & micro-vignettes)
  const planterCoords: Array<[number, number]> = [
    [-4.2, -10.5],
    [4.2, -10.5],
  ];
  const stoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9ca5b4', roughness: 0.86 }));
  for (let i = 0; i < planterCoords.length; i++) {
    const [px, pz] = planterCoords[i];
    const planter = new THREE.Group();
    planter.position.set(px, 0, pz);
    group.add(planter);

    const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.72, 1.1)), stoneMat);
    box.position.y = 0.36;
    box.castShadow = true;
    box.receiveShadow = true;
    planter.add(box);

    const bush = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.68, 12, 10)), pineMat);
    bush.position.set(0, 0.92, 0);
    bush.scale.set(1.35, 0.65, 0.72);
    planter.add(bush);

    colliders.push({
      id: `planter_${i}`,
      label: 'Stone Holiday Planter',
      minX: px - 1.15,
      maxX: px + 1.15,
      minY: 0,
      maxY: 1.25,
      minZ: pz - 0.6,
      maxZ: pz + 0.6,
      solid: true,
    });
  }

  // 9. Distant Parisian Haussmann Mansard Skyline & Instanced Snowy Pine Perimeter
  const facadeTex = createParisFacadeTexture();
  textures.push(facadeTex);
  const buildingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.08,
    }),
  );
  const mansardRoofMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2c354b',
      roughness: 0.65,
      metalness: 0.25,
    }),
  );

  const buildingAngles = [
    -2.55, -2.15, -1.75, -1.35, 1.35, 1.75, 2.15, 2.55,
  ];
  for (let i = 0; i < buildingAngles.length; i++) {
    const angle = buildingAngles[i];
    const radius = 38 + (i % 3) * 5;
    const bx = Math.sin(angle) * radius;
    const bz = Math.cos(angle) * radius;
    const bw = 9 + (i % 3) * 2.5;
    const bh = 12 + (i % 4) * 3;
    const bd = 7;

    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    bGroup.lookAt(0, 0, 0);
    group.add(bGroup);

    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw, bh, bd)), buildingMat);
    body.position.y = bh * 0.5;
    bGroup.add(body);

    const roofMansard = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(bw * 0.48, bw * 0.68, 2.8, 4)),
      mansardRoofMat,
    );
    roofMansard.position.y = bh + 1.4;
    roofMansard.rotation.y = Math.PI / 4;
    bGroup.add(roofMansard);
  }

  // Instanced snowy pine trees forming a natural Parisian winter park perimeter
  const pineCount = 44;
  const pineTrunkInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.26, 1.4, 7)),
    trunkMat,
    pineCount,
  );
  const pineCrownInst = new THREE.InstancedMesh(
    trackGeo(new THREE.ConeGeometry(1.5, 4.6, 8)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#214e3a', roughness: 0.88 })),
    pineCount,
  );
  const pineTint = new THREE.Color();

  for (let i = 0; i < pineCount; i++) {
    const angle = (i / pineCount) * Math.PI * 2;
    // Leave clear vista directly toward the Eiffel Tower (z < 0, x near 0)
    if (Math.abs(angle - Math.PI) < 0.34) {
      dummy.scale.setScalar(0.0001);
      dummy.position.set(0, -10, 0);
      dummy.updateMatrix();
      pineTrunkInst.setMatrixAt(i, dummy.matrix);
      pineCrownInst.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const r = 24.5 + ((i * 7) % 10) * 1.1;
    const scale = 0.85 + ((i * 13) % 10) * 0.04;
    const px = Math.sin(angle) * r;
    const pz = Math.cos(angle) * r;

    dummy.position.set(px, 0.7 * scale, pz);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    pineTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 3.1 * scale, pz);
    dummy.updateMatrix();
    pineCrownInst.setMatrixAt(i, dummy.matrix);

    pineTint.setHSL(0.41 + ((i % 5) - 2) * 0.012, 0.36, 0.24 + (i % 3) * 0.03);
    pineCrownInst.setColorAt(i, pineTint);
  }
  pineTrunkInst.computeBoundingSphere();
  pineCrownInst.computeBoundingSphere();
  group.add(pineTrunkInst, pineCrownInst);

  // 10. Pooled Snowfall Particle System
  const MAX_SNOW = 900;
  const snowPositions = new Float32Array(MAX_SNOW * 3);
  const snowSpeeds = new Float32Array(MAX_SNOW);
  const snowDrift = new Float32Array(MAX_SNOW);

  for (let i = 0; i < MAX_SNOW; i++) {
    snowPositions[i * 3] = (Math.random() - 0.5) * 64;
    snowPositions[i * 3 + 1] = Math.random() * 24;
    snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 64;
    snowSpeeds[i] = 1.1 + Math.random() * 1.4;
    snowDrift[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = trackGeo(new THREE.BufferGeometry());
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  snowGeo.setDrawRange(0, 520);

  const flakeTex = createSnowflakeTexture();
  textures.push(flakeTex);
  const snowMat = trackMat(
    new THREE.PointsMaterial({
      map: flakeTex,
      color: '#ffffff',
      size: 0.24,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
  );
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  let activeSnowCount = 520;
  let treeLightsOn = true;
  let lampsOn = true;

  return {
    group,
    colliders,
    anchors,
    interactables,
    setTreeLightsOn(on: boolean) {
      treeLightsOn = on;
      starMat.emissiveIntensity = on ? 2.1 : 0.05;
      ornamentMat.emissiveIntensity = on ? 1.7 : 0.04;
      treePointLight.intensity = on ? 14 : 0;
    },
    setLampsOn(on: boolean) {
      lampsOn = on;
      lampGlassMat.emissiveIntensity = on ? 2.2 : 0.08;
      lampLights.forEach((l) => {
        l.intensity = on ? 10 : 0;
      });
    },
    setSnowQuality(quality: GraphicsQuality) {
      activeSnowCount = quality === 'low' ? 220 : quality === 'medium' ? 520 : MAX_SNOW;
      snowGeo.setDrawRange(0, activeSnowCount);
    },
    update(dt: number, elapsed: number) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

      // Gentle Eiffel Tower beacon rotation & sparkle pulse
      beaconGroup.rotation.y = elapsed * 0.42;
      eiffelSparkleMat.emissiveIntensity = 1.4 + Math.sin(elapsed * 3.1) * 0.45;

      // Tree star gentle spin & subtle twinkle
      treeStar.rotation.y = elapsed * 0.85;
      if (treeLightsOn) {
        ornamentMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 2.4) * 0.25;
      }
      if (lampsOn) {
        lampGlassMat.emissiveIntensity = 2.1 + Math.sin(elapsed * 1.8) * 0.1;
      }

      // Advance snowfall in-place (zero allocations)
      const posAttr = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < activeSnowCount; i++) {
        const idx = i * 3;
        arr[idx] += Math.sin(elapsed * 0.7 + snowDrift[i]) * 0.35 * safeDt;
        arr[idx + 1] -= snowSpeeds[i] * safeDt;
        if (arr[idx + 1] < 0.05) {
          arr[idx + 1] = 22 + (i % 4);
          arr[idx] = ((i * 37.3) % 60) - 30;
        }
      }
      posAttr.needsUpdate = true;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
