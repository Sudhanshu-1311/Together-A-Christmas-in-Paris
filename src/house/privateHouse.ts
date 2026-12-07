import * as THREE from 'three';
import {
  DEFAULT_SHARED_DECORATIONS,
  type AABBCollider,
  type FloorSurface,
  type FurnitureAnchor,
  type HouseObjectStates,
  type SharedDecorations,
  type WorldInteractable,
  type ZoneRect,
} from '../types/game';
import {
  createHardwoodPlankTexture,
  createLimestoneAshlarTexture,
  createParisianRugTexture,
  createSlateRoofTexture,
  createWinterTvSceneTexture,
} from '../world/proceduralTextures';

export const DEFAULT_HOUSE_STATES: HouseObjectStates = {
  frontDoorOpen: false,
  bathroomDoorOpen: false,
  balconyDoorOpen: false,
  curtainsOpen: true,
  windowsOpen: false,
  livingLightsOn: true,
  bedroomLightsOn: true,
  tvOn: true,
  fireplaceOn: true,
  fridgeOpen: false,
  stoveCooking: false,
  showerOn: false,
  wardrobeOpen: false,
  houseTreeLightsOn: true,
  gardenWaterLevel: 1,
  gardenSnowmanStage: 1,
};

export interface PrivateHouseInstance {
  group: THREE.Group;
  colliders: AABBCollider[];
  floorSurfaces: FloorSurface[];
  anchors: FurnitureAnchor[];
  interactables: WorldInteractable[];
  indoorZone: ZoneRect;
  gardenZone: ZoneRect;
  applyStates: (states: HouseObjectStates) => void;
  applyDecorations: (decorations: SharedDecorations) => void;
  setIndoors: (indoors: boolean) => void;
  toggleWindow: (windowId: string) => boolean;
  isWindowOpen: (windowId: string) => boolean;
  getOpenWindowRatio: () => number;
  getWindowLabel: (windowId: string) => string;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

/**
 * Interactive 2-Story Parisian Private House + Private Garden at (0, 0, 34).
 * Includes:
 * - Ground Floor: Living Room (Sofa, TV, Fireplace, Christmas Tree, Curtains, Windows, Lights),
 *   Kitchen (Fridge, Stove/Oven, Sink, Dining Table & 2 Chairs), Bathroom (Door, Basin, Shower),
 *   and walkable interior wooden staircase.
 * - 2nd Floor (y = 3.8): Bedroom (Double Bed with 2 lying anchors, Wardrobe, Lamps) &
 *   Paris-View Balcony overlooking the Eiffel Tower with Balcony Chairs & French Doors.
 * - Private Garden (West Yard): Interactive waterable Flower Beds, Garden Bench, Tools & Snowman.
 */
export function buildPrivateHouse(maxAnisotropy = 4): PrivateHouseInstance {
  const group = new THREE.Group();
  group.name = 'PrivateParisHouse';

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
  const floorSurfaces: FloorSurface[] = [];
  const anchors: FurnitureAnchor[] = [];
  const interactables: WorldInteractable[] = [];

  // Rich procedural anime architectural textures
  const limestoneTex = createLimestoneAshlarTexture(maxAnisotropy);
  const slateTex = createSlateRoofTexture(maxAnisotropy);
  const woodTex = createHardwoodPlankTexture(maxAnisotropy);
  const rugTex = createParisianRugTexture();
  const tvTex = createWinterTvSceneTexture();
  textures.push(limestoneTex, slateTex, woodTex, rugTex, tvTex);

  // Shared House Materials
  const exteriorWallMat = trackMat(
    new THREE.MeshStandardMaterial({ map: limestoneTex, color: '#f4ecdf', roughness: 0.82 }),
  );
  const trimStoneMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ece3d3', roughness: 0.78 }));
  const interiorWallMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f3e9d8', roughness: 0.86 }));
  const woodFloorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: woodTex, color: '#ffffff', roughness: 0.64 }),
  );
  const tileFloorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#cfd8df', roughness: 0.35 }));
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ map: slateTex, color: '#c8d4e6', roughness: 0.58, metalness: 0.28 }),
  );
  const snowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#eef4fc', roughness: 0.9 }));
  const darkWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3020', roughness: 0.62 }));
  const oakWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8c5d3c', roughness: 0.68 }));
  const brickMat = trackMat(new THREE.MeshStandardMaterial({ color: '#8c4b3b', roughness: 0.86 }));
  const sofaFabricMat = trackMat(new THREE.MeshStandardMaterial({ color: '#eee5dc', roughness: 0.88 }));
  const pillowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#fff8f0', roughness: 0.86 }));
  const accentPillowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#d6a4ba', roughness: 0.86 }));
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({ map: rugTex, color: '#ffffff', roughness: 0.92 }),
  );
  const ironMat = trackMat(new THREE.MeshStandardMaterial({ color: '#24232e', roughness: 0.36, metalness: 0.72 }));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#c8d2dc', roughness: 0.28, metalness: 0.75 }));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#dceeff',
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.06,
      depthWrite: false,
    }),
  );
  const sheerCurtainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f8eff5',
      transparent: true,
      opacity: 0.78,
      roughness: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const privacyShutterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e8dccb',
      roughness: 0.84,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const privacyShutterTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5a3b2a',
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const gfCoveLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffca7a',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }),
  );
  const f2CoveLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff4d8',
      emissive: '#ffca7a',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }),
  );
  const warmWinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe8b2',
      emissive: '#ffb85c',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1b4d35', roughness: 0.84 }));
  const curtainMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9c2c41', roughness: 0.86 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: '#e5bc67', roughness: 0.28, metalness: 0.78 }));

  const H_FLOOR2 = 3.8;
  const WALL_H = 3.8;

  // Helper to build a solid architectural wall box + AABB collider
  const addWall = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    mat: THREE.Material = exteriorWallMat,
  ) => {
    const w = maxX - minX;
    const h = maxY - minY;
    const d = maxZ - minZ;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    colliders.push({
      id: `house_wall_${id}`,
      label: 'House Wall',
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      solid: true,
    });
  };

  // =========================================================================
  // 1. FLOORS, STAIRCASE RAMP & ROOF SHELL
  // =========================================================================
  // Ground Floor Hardwood (x: -8..8, z: 28..40, y = 0.015)
  const gfFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.04, 12)), woodFloorMat);
  gfFloor.position.set(0, 0.01, 34);
  gfFloor.receiveShadow = true;
  group.add(gfFloor);

  // Kitchen & Bathroom Ceramic Tile Patch (East half, y = 0.032)
  const eastTiles = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.8, 11.4)), tileFloorMat);
  eastTiles.rotation.x = -Math.PI / 2;
  eastTiles.position.set(4.8, 0.035, 34);
  eastTiles.receiveShadow = true;
  group.add(eastTiles);

  // Cozy Living Room Woven Rug (y = 0.035)
  const rug = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.6, 4.2)), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-2.0, 0.038, 35.6);
  group.add(rug);

  // 2nd Floor Slab (Split cleanly around West Stairwell x: -7.8..-5.6, z: 31..38)
  const f2Main = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 0.24, 12)), woodFloorMat);
  f2Main.position.set(1.2, H_FLOOR2 - 0.12, 34);
  f2Main.receiveShadow = true;
  group.add(f2Main);

  const f2NorthLanding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.24, 3.0)), woodFloorMat);
  f2NorthLanding.position.set(-6.8, H_FLOOR2 - 0.12, 29.5);
  group.add(f2NorthLanding);

  const f2SouthLanding = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.24, 2.0)), woodFloorMat);
  f2SouthLanding.position.set(-6.8, H_FLOOR2 - 0.12, 39.0);
  group.add(f2SouthLanding);

  // Balcony Floor Deck protruding North at y = 3.8 (z: 24.4..28.0, x: -4.6..4.6)
  const balconyDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(9.2, 0.24, 3.8)), woodFloorMat);
  balconyDeck.position.set(0, H_FLOOR2 - 0.12, 26.1);
  balconyDeck.castShadow = true;
  balconyDeck.receiveShadow = true;
  group.add(balconyDeck);

  // Walkable Floor Surfaces for Physics Elevation
  floorSurfaces.push(
    // Staircase ramp along West wall (rises from y=0 at z=31.2 up to y=3.8 at z=38.2)
    {
      id: 'house_stairs',
      minX: -7.8,
      maxX: -5.6,
      minZ: 31.2,
      maxZ: 38.2,
      elevation: 0,
      rampAxis: 'z',
      rampStartY: 0,
      rampEndY: H_FLOOR2,
    },
    // Top stair landing
    {
      id: 'house_f2_landing',
      minX: -7.8,
      maxX: -5.5,
      minZ: 38.0,
      maxZ: 40.0,
      elevation: H_FLOOR2,
    },
    // Main 2nd floor Bedroom
    {
      id: 'house_f2_main',
      minX: -5.6,
      maxX: 8.0,
      minZ: 28.0,
      maxZ: 40.0,
      elevation: H_FLOOR2,
    },
    // North landing
    {
      id: 'house_f2_north',
      minX: -7.8,
      maxX: -5.5,
      minZ: 28.0,
      maxZ: 31.2,
      elevation: H_FLOOR2,
    },
    // Paris-View Balcony
    {
      id: 'house_balcony',
      minX: -4.6,
      maxX: 4.6,
      minZ: 24.3,
      maxZ: 28.2,
      elevation: H_FLOOR2,
    },
  );

  // Visual Wooden Stair Steps (14 steps along x = -6.7, z = 31.2..38.2) + solid under-stair masonry enclosure
  const stepCount = 14;
  const stepGeo = trackGeo(new THREE.BoxGeometry(1.92, 0.28, 0.56));
  for (let i = 0; i < stepCount; i++) {
    const t = (i + 0.5) / stepCount;
    const step = new THREE.Mesh(stepGeo, oakWoodMat);
    step.position.set(-6.7, t * H_FLOOR2 - 0.14, 31.2 + t * 7.0);
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);
  }
  // Solid enclosed stepped side wall under the entire staircase (z = 31.2..38.2, no open side gap!)
  const stairSkirtLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 1.35, 2.4)), interiorWallMat);
  stairSkirtLower.position.set(-5.66, 0.675, 32.4);
  const stairSkirtMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.45, 2.4)), interiorWallMat);
  stairSkirtMid.position.set(-5.66, 1.225, 34.8);
  const stairSkirtUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 3.65, 2.3)), interiorWallMat);
  stairSkirtUpper.position.set(-5.66, 1.825, 37.05);
  group.add(stairSkirtLower, stairSkirtMid, stairSkirtUpper);
  colliders.push(
    {
      id: 'stair_east_blocking_wall',
      label: 'Staircase Side Wall',
      minX: -5.82,
      maxX: -5.52,
      minY: 0,
      maxY: H_FLOOR2 + 0.2,
      minZ: 31.2,
      maxZ: 38.2,
      solid: true,
    },
    // Stepped under-stair solid blocks so ground-floor players can never clip under the stairs
    {
      id: 'stair_under_mid',
      label: 'Under Stairs',
      minX: -7.8,
      maxX: -5.55,
      minY: 0,
      maxY: 1.35,
      minZ: 34.4,
      maxZ: 38.2,
      solid: true,
    },
    {
      id: 'stair_under_upper',
      label: 'Under Stairs Upper',
      minX: -7.8,
      maxX: -5.55,
      minY: 0,
      maxY: 2.35,
      minZ: 36.2,
      maxZ: 38.2,
      solid: true,
    },
    // Solid Ceiling & Roof Slabs so camera raycast never clips through ceilings indoors!
    {
      id: 'house_f2_ceiling_slab',
      label: 'Second Floor Slab',
      minX: -5.55,
      maxX: 8.0,
      minY: H_FLOOR2 - 0.28,
      maxY: H_FLOOR2,
      minZ: 28.0,
      maxZ: 40.0,
      solid: true,
    },
    {
      id: 'house_roof_ceiling_slab',
      label: 'Roof Ceiling Slab',
      minX: -8.1,
      maxX: 8.1,
      minY: WALL_H * 2 - 0.12,
      maxY: WALL_H * 2 + 0.35,
      minZ: 27.9,
      maxZ: 40.1,
      solid: true,
    },
  );

  // Cleanly terminated staircase inner handrail + slender balusters (ZERO protrusion onto 2nd floor!)
  const stairLen = Math.hypot(H_FLOOR2, 6.8);
  const stairRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.09, stairLen)), darkWoodMat);
  stairRail.position.set(-5.64, H_FLOOR2 * 0.5 + 0.78, 34.6);
  stairRail.rotation.x = -Math.atan2(H_FLOOR2, 6.8);
  group.add(stairRail);
  for (let s = 0; s <= 6; s++) {
    const t = s / 6;
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.86, 6)), darkWoodMat);
    post.position.set(-5.64, t * H_FLOOR2 + 0.36, 31.2 + t * 6.8);
    group.add(post);
  }

  // =========================================================================
  // AUTHENTIC PARISIAN MANSARD SLATE ROOF + DORMER WINDOWS + BRICK CHIMNEY
  // =========================================================================
  const roofY = WALL_H * 2;
  // Crisp sculpted limestone crown cornice around all 4 eaves (sits cleanly flush!)
  const corniceLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.65, 0.22, 12.65)), trimStoneMat);
  corniceLower.position.set(0, roofY + 0.06, 34);
  const corniceUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(17.0, 0.2, 13.0)), trimStoneMat);
  corniceUpper.position.set(0, roofY + 0.26, 34);
  group.add(corniceLower, corniceUpper);

  // True 4-sided pitched Parisian Mansard Slate Roof (symmetrical Extrude/trapezoid planes, ZERO awkward overhang!)
  const mansardH = 2.35;
  const mansardInset = 1.45;
  const mansardSlopeLen = Math.hypot(mansardH, mansardInset);
  const mansardAngle = Math.atan2(mansardInset, mansardH);

  // North & South pitched slate slopes
  const nsRoofGeo = trackGeo(new THREE.BoxGeometry(16.6, mansardSlopeLen, 0.18));
  const northSlope = new THREE.Mesh(nsRoofGeo, roofMat);
  northSlope.position.set(0, roofY + 0.35 + mansardH * 0.5, 27.7 + mansardInset * 0.5);
  northSlope.rotation.x = mansardAngle;
  const southSlope = new THREE.Mesh(nsRoofGeo, roofMat);
  southSlope.position.set(0, roofY + 0.35 + mansardH * 0.5, 40.3 - mansardInset * 0.5);
  southSlope.rotation.x = -mansardAngle;

  // West & East pitched slate slopes
  const ewRoofGeo = trackGeo(new THREE.BoxGeometry(0.18, mansardSlopeLen, 12.6));
  const westSlope = new THREE.Mesh(ewRoofGeo, roofMat);
  westSlope.position.set(-8.3 + mansardInset * 0.5, roofY + 0.35 + mansardH * 0.5, 34);
  westSlope.rotation.z = -mansardAngle;
  const eastSlope = new THREE.Mesh(ewRoofGeo, roofMat);
  eastSlope.position.set(8.3 - mansardInset * 0.5, roofY + 0.35 + mansardH * 0.5, 34);
  eastSlope.rotation.z = mansardAngle;

  // Solid Mansard inner core so no angle shows gaps
  const mansardCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.0, mansardH - 0.1, 10.0)), roofMat);
  mansardCore.position.set(0, roofY + 0.35 + mansardH * 0.48, 34);

  // Snow-blanketed upper mansard crown + decorative zinc cresting rail
  const roofCrownSnow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.9, 0.28, 9.9)), snowMat);
  roofCrownSnow.position.set(0, roofY + 0.35 + mansardH + 0.08, 34);
  const crestRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 0.22, 0.08)), ironMat);
  crestRail.position.set(0, roofY + 0.35 + mansardH + 0.32, 29.15);

  // Soft snow trim strips resting along the 4 roof eaves
  const snowEaveN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.9, 0.16, 0.34)), snowMat);
  snowEaveN.position.set(0, roofY + 0.42, 27.68);
  const snowEaveS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.9, 0.16, 0.34)), snowMat);
  snowEaveS.position.set(0, roofY + 0.42, 40.32);
  group.add(northSlope, southSlope, westSlope, eastSlope, mansardCore, roofCrownSnow, crestRail, snowEaveN, snowEaveS);

  // Three Charming Parisian Dormer Windows (Lucarnes) on the Front Mansard Roof!
  for (const dx of [-4.6, 0, 4.6]) {
    const dormer = new THREE.Group();
    dormer.position.set(dx, roofY + 1.38, 28.28);
    const dFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 1.55, 0.95)), trimStoneMat);
    const dGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 1.12)), warmWinMat);
    dGlass.rotation.y = Math.PI;
    dGlass.position.set(0, -0.02, -0.49);
    const dHood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.12, 0.72, 4)), roofMat);
    dHood.position.set(0, 1.08, -0.04);
    dHood.rotation.y = Math.PI / 4;
    const dHoodSnow = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.06, 0.28, 4)), snowMat);
    dHoodSnow.position.set(0, 1.32, -0.04);
    dHoodSnow.rotation.y = Math.PI / 4;
    const dSill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.62, 0.14, 0.35)), snowMat);
    dSill.position.set(0, -0.78, -0.45);
    dormer.add(dFrame, dGlass, dHood, dHoodSnow, dSill);
    group.add(dormer);
  }

  // Sculpted Parisian Brick Chimney + Stone Cap + Gentle Rising Smoke Puffs
  const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 3.0, 1.35)), brickMat);
  chimney.position.set(-2.2, roofY + 2.25, 38.6);
  const chimneyCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.65, 0.24, 1.65)), trimStoneMat);
  chimneyCap.position.set(-2.2, roofY + 3.82, 38.6);
  const chimneyFlue = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.55, 8)), brickMat);
  chimneyFlue.position.set(-2.2, roofY + 4.1, 38.6);
  group.add(chimney, chimneyCap, chimneyFlue);

  const smokePuffs: THREE.Mesh[] = [];
  const smokeMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#e6edf8', transparent: true, opacity: 0.34, depthWrite: false }),
  );
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32 + i * 0.08, 8, 8)), smokeMat);
    puff.position.set(-2.2, roofY + 4.5 + i * 0.8, 38.6);
    group.add(puff);
    smokePuffs.push(puff);
  }

  // Exterior Architectural Details: 4 Thin Exterior Perimeter String-Course Moldings (NEVER blocks 2nd floor!)
  const beltN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.4, 0.22, 0.18)), trimStoneMat);
  beltN.position.set(0, H_FLOOR2 - 0.06, 27.76);
  const beltS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.4, 0.22, 0.18)), trimStoneMat);
  beltS.position.set(0, H_FLOOR2 - 0.06, 40.24);
  const beltW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.22, 12.6)), trimStoneMat);
  beltW.position.set(-8.24, H_FLOOR2 - 0.06, 34);
  const beltE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.22, 12.6)), trimStoneMat);
  beltE.position.set(8.24, H_FLOOR2 - 0.06, 34);
  group.add(beltN, beltS, beltW, beltE);

  // Decorative stone corner quoins on front corners
  for (const cx of [-8.06, 8.06]) {
    for (let q = 0; q < 7; q++) {
      const quoin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.45, 0.42)), trimStoneMat);
      quoin.position.set(cx, 0.55 + q * 1.02, 27.96);
      group.add(quoin);
    }
  }

  interface HouseWindowControl {
    id: string;
    label: string;
    isOpen: boolean;
    pane: THREE.Mesh;
    closedPaneY: number;
    openPaneY: number;
    shutterL: THREE.Group;
    shutterR: THREE.Group;
    axis: 'z' | 'x';
  }
  const windowControls = new Map<string, HouseWindowControl>();

  // Real Architectural Window Helper — EVERY window has working open/close controls + 100% opaque privacy shutters!
  const addWindowWallZ = (
    id: string,
    label: string,
    xStart: number,
    xEnd: number,
    winXStart: number,
    winXEnd: number,
    yFloor: number,
    ySill: number,
    yHead: number,
    zMin: number,
    zMax: number,
  ) => {
    const zMid = (zMin + zMax) / 2;
    const wallD = zMax - zMin;
    const winW = winXEnd - winXStart;
    const winH = yHead - ySill;
    const winCx = (winXStart + winXEnd) / 2;
    const winCy = (ySill + yHead) / 2;

    const addVisualBox = (minX: number, maxX: number, minY: number, maxY: number) => {
      if (maxX <= minX + 0.01 || maxY <= minY + 0.01) return;
      const m = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(maxX - minX, maxY - minY, wallD)),
        exteriorWallMat,
      );
      m.position.set((minX + maxX) / 2, (minY + maxY) / 2, zMid);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };
    addVisualBox(xStart, winXStart, yFloor, yFloor + WALL_H);
    addVisualBox(winXEnd, xEnd, yFloor, yFloor + WALL_H);
    addVisualBox(winXStart, winXEnd, yFloor, ySill);
    addVisualBox(winXStart, winXEnd, yHead, yFloor + WALL_H);

    colliders.push({
      id: `house_wall_${id}`,
      label: 'House Wall',
      minX: xStart,
      maxX: xEnd,
      minY: yFloor,
      maxY: yFloor + WALL_H,
      minZ: zMin,
      maxZ: zMax,
      solid: true,
    });

    const frameThick = 0.09;
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.24, 0.1, wallD + 0.16)), darkWoodMat);
    sill.position.set(winCx, ySill + 0.03, zMid);
    const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW + 0.16, frameThick, wallD + 0.06)), ironMat);
    topBar.position.set(winCx, yHead - 0.03, zMid);
    const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameThick, winH, wallD + 0.06)), ironMat);
    jambL.position.set(winXStart + 0.04, winCy, zMid);
    const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(frameThick, winH, wallD + 0.06)), ironMat);
    jambR.position.set(winXEnd - 0.04, winCy, zMid);
    const mulV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, winH, 0.07)), ironMat);
    mulV.position.set(winCx, winCy, zMid);
    const mulH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 0.055, 0.07)), ironMat);
    mulH.position.set(winCx, winCy + 0.16, zMid);
    const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW - 0.12, (winH - 0.12) * 0.52, 0.04)), glassMat);
    const closedPaneY = ySill + 0.06 + (winH - 0.12) * 0.26;
    const openPaneY = yHead - 0.08 - (winH - 0.12) * 0.26;
    pane.position.set(winCx, closedPaneY, zMid - 0.03);
    const upperPane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW - 0.12, (winH - 0.12) * 0.52, 0.04)), glassMat);
    upperPane.position.set(winCx, openPaneY, zMid - 0.05);
    group.add(sill, topBar, jambL, jambR, mulV, mulH, pane, upperPane);

    // 100% Opaque Dual Privacy Shutters anchored at left & right jambs — completely seal the window when closed!
    const halfW = winW * 0.5 + 0.02;
    const shutterL = new THREE.Group();
    shutterL.position.set(winXStart + 0.02, winCy, zMid + 0.04);
    const panelL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(halfW, winH - 0.06, 0.09)),
      privacyShutterMat,
    );
    panelL.position.set(halfW * 0.5, 0, 0);
    const trimL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(halfW - 0.08, winH - 0.22, 0.105)),
      privacyShutterTrimMat,
    );
    trimL.position.set(halfW * 0.5, 0, -0.01);
    shutterL.add(panelL, trimL);

    const shutterR = new THREE.Group();
    shutterR.position.set(winXEnd - 0.02, winCy, zMid + 0.04);
    const panelR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(halfW, winH - 0.06, 0.09)),
      privacyShutterMat,
    );
    panelR.position.set(-halfW * 0.5, 0, 0);
    const trimR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(halfW - 0.08, winH - 0.22, 0.105)),
      privacyShutterTrimMat,
    );
    trimR.position.set(-halfW * 0.5, 0, -0.01);
    shutterR.add(panelR, trimR);
    group.add(shutterL, shutterR);

    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, winH + 0.3, 0.06)),
        sheerCurtainMat,
      );
      drape.position.set(winCx + side * (winW * 0.5 - 0.1), winCy - 0.04, zMax + 0.09);
      group.add(drape);
    }

    windowControls.set(id, {
      id,
      label,
      isOpen: false,
      pane,
      closedPaneY,
      openPaneY,
      shutterL,
      shutterR,
      axis: 'z',
    });

    interactables.push({
      id: `interact_win_${id}`,
      label,
      actionVerb: 'Open Window',
      kind: 'toggle_window',
      position: { x: winCx, y: yFloor, z: zMax + 0.95 },
      radius: 2.7,
      targetId: id,
    });
  };

  const addWindowWallX = (
    id: string,
    label: string,
    zStart: number,
    zEnd: number,
    winZStart: number,
    winZEnd: number,
    yFloor: number,
    ySill: number,
    yHead: number,
    xMin: number,
    xMax: number,
    indoorSide: -1 | 1,
  ) => {
    const xMid = (xMin + xMax) / 2;
    const wallT = xMax - xMin;
    const winW = winZEnd - winZStart;
    const winH = yHead - ySill;
    const winCz = (winZStart + winZEnd) / 2;
    const winCy = (ySill + yHead) / 2;

    const addVisualBox = (minZ: number, maxZ: number, minY: number, maxY: number) => {
      if (maxZ <= minZ + 0.01 || maxY <= minY + 0.01) return;
      const m = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(wallT, maxY - minY, maxZ - minZ)),
        exteriorWallMat,
      );
      m.position.set(xMid, (minY + maxY) / 2, (minZ + maxZ) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };
    addVisualBox(zStart, winZStart, yFloor, yFloor + WALL_H);
    addVisualBox(winZEnd, zEnd, yFloor, yFloor + WALL_H);
    addVisualBox(winZStart, winZEnd, yFloor, ySill);
    addVisualBox(winZStart, winZEnd, yHead, yFloor + WALL_H);

    colliders.push({
      id: `house_wall_${id}`,
      label: 'House Wall',
      minX: xMin,
      maxX: xMax,
      minY: yFloor,
      maxY: yFloor + WALL_H,
      minZ: zStart,
      maxZ: zEnd,
      solid: true,
    });

    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.16, 0.1, winW + 0.24)), darkWoodMat);
    sill.position.set(xMid, ySill + 0.03, winCz);
    const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.06, 0.09, winW + 0.16)), ironMat);
    topBar.position.set(xMid, yHead - 0.03, winCz);
    const jambL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.06, winH, 0.09)), ironMat);
    jambL.position.set(xMid, winCy, winZStart + 0.04);
    const jambR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(wallT + 0.06, winH, 0.09)), ironMat);
    jambR.position.set(xMid, winCy, winZEnd - 0.04);
    const mulV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, winH, 0.055)), ironMat);
    mulV.position.set(xMid, winCy, winCz);
    const mulH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.055, winW)), ironMat);
    mulH.position.set(xMid, winCy + 0.16, winCz);
    const pane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, (winH - 0.12) * 0.52, winW - 0.12)), glassMat);
    const closedPaneY = ySill + 0.06 + (winH - 0.12) * 0.26;
    const openPaneY = yHead - 0.08 - (winH - 0.12) * 0.26;
    pane.position.set(xMid - indoorSide * 0.03, closedPaneY, winCz);
    const upperPane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, (winH - 0.12) * 0.52, winW - 0.12)), glassMat);
    upperPane.position.set(xMid - indoorSide * 0.05, openPaneY, winCz);
    group.add(sill, topBar, jambL, jambR, mulV, mulH, pane, upperPane);

    // 100% Opaque Dual Privacy Shutters along Z — completely seal the side window when closed!
    const halfW = winW * 0.5 + 0.02;
    const shutterL = new THREE.Group();
    shutterL.position.set(xMid + indoorSide * 0.04, winCy, winZStart + 0.02);
    const panelL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, winH - 0.06, halfW)),
      privacyShutterMat,
    );
    panelL.position.set(0, 0, halfW * 0.5);
    const trimL = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.105, winH - 0.22, halfW - 0.08)),
      privacyShutterTrimMat,
    );
    trimL.position.set(-indoorSide * 0.01, 0, halfW * 0.5);
    shutterL.add(panelL, trimL);

    const shutterR = new THREE.Group();
    shutterR.position.set(xMid + indoorSide * 0.04, winCy, winZEnd - 0.02);
    const panelR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.09, winH - 0.06, halfW)),
      privacyShutterMat,
    );
    panelR.position.set(0, 0, -halfW * 0.5);
    const trimR = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.105, winH - 0.22, halfW - 0.08)),
      privacyShutterTrimMat,
    );
    trimR.position.set(-indoorSide * 0.01, 0, -halfW * 0.5);
    shutterR.add(panelR, trimR);
    group.add(shutterL, shutterR);

    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.06, winH + 0.3, 0.32)),
        sheerCurtainMat,
      );
      drape.position.set(xMid + indoorSide * (wallT * 0.5 + 0.09), winCy - 0.04, winCz + side * (winW * 0.5 - 0.1));
      group.add(drape);
    }

    windowControls.set(id, {
      id,
      label,
      isOpen: false,
      pane,
      closedPaneY,
      openPaneY,
      shutterL,
      shutterR,
      axis: 'x',
    });

    interactables.push({
      id: `interact_win_${id}`,
      label,
      actionVerb: 'Open Window',
      kind: 'toggle_window',
      position: { x: xMid + indoorSide * 1.15, y: yFloor, z: id === 'gf_east' ? 30.6 : winCz },
      radius: id === 'gf_east' ? 1.65 : 2.5,
      targetId: id,
    });
  };

  // Decorative Porch Lanterns flanking the Front Door + Front Door Stone Architrave & Step
  const doorSurroundL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.9, 0.3)), trimStoneMat);
  doorSurroundL.position.set(-1.32, 1.45, 27.85);
  const doorSurroundR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.9, 0.3)), trimStoneMat);
  doorSurroundR.position.set(1.32, 1.45, 27.85);
  const doorPediment = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.05, 0.32, 0.42)), trimStoneMat);
  doorPediment.position.set(0, 2.92, 27.82);
  const frontStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.08, 0.85)), trimStoneMat);
  frontStep.position.set(0, 0.04, 27.5);
  group.add(doorSurroundL, doorSurroundR, doorPediment, frontStep);

  for (const lx of [-1.85, 1.85]) {
    const bracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.1, 0.36)), ironMat);
    bracket.position.set(lx, 2.35, 27.7);
    const lanternGlass = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.09, 0.28, 6)), warmWinMat);
    lanternGlass.position.set(lx, 2.18, 27.58);
    const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.17, 0.16, 6)), ironMat);
    lanternCap.position.set(lx, 2.38, 27.58);
    group.add(bracket, lanternGlass, lanternCap);
  }

  // Sleek Wrought-Iron Balcony Support Brackets & Festive Golden Fairy Lights under Balcony Edge
  for (const bx of [-4.1, -2.1, 2.1, 4.1]) {
    const wallPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.56, 0.08)), ironMat);
    wallPlate.position.set(bx, H_FLOOR2 - 0.52, 27.82);
    const strut = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.92)), ironMat);
    strut.position.set(bx, H_FLOOR2 - 0.45, 27.44);
    strut.rotation.x = -0.48;
    group.add(wallPlate, strut);
  }
  const fairyBulbGeo = trackGeo(new THREE.SphereGeometry(0.048, 7, 7));
  for (let i = 0; i <= 14; i++) {
    const fx = -4.3 + (i / 14) * 8.6;
    const bulb = new THREE.Mesh(fairyBulbGeo, warmWinMat);
    bulb.position.set(fx, H_FLOOR2 - 0.24 - Math.abs(Math.sin(i * 0.8)) * 0.09, 24.24);
    group.add(bulb);
  }

  // Warm Recessed Ceiling Cove LED Strips (separate materials so Living & Bedroom lights turn truly dark!)
  const addCeilingCove = (yPos: number, mat: THREE.Material) => {
    const cN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.07, 0.12)), mat);
    cN.position.set(1.0, yPos, 29.2);
    const cS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(12.2, 0.07, 0.12)), mat);
    cS.position.set(1.0, yPos, 38.8);
    const cW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.07, 9.6)), mat);
    cW.position.set(-5.0, yPos, 34.0);
    const cE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.07, 9.6)), mat);
    cE.position.set(7.0, yPos, 34.0);
    group.add(cN, cS, cW, cE);
  };
  addCeilingCove(H_FLOOR2 - 0.27, gfCoveLightMat);
  addCeilingCove(WALL_H * 2 - 0.09, f2CoveLightMat);

  // =========================================================================
  // 2. STRUCTURAL WALLS WITH OPAQUE-CLOSABLE WINDOWS & CLEAR DOORWAYS
  // =========================================================================
  addWindowWallZ('gf_north_w', 'Living Room West Window', -8.0, -1.2, -6.2, -2.4, 0, 0.72, 2.95, 27.85, 28.25);
  addWindowWallZ('gf_north_e', 'Living Room East Window', 1.2, 8.0, 2.4, 6.2, 0, 0.72, 2.95, 27.85, 28.25);
  const frontHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.1, 0.44)), exteriorWallMat);
  frontHeader.position.set(0, 3.25, 28.05);
  group.add(frontHeader);

  // Ground Floor South, West (window cleanly north of stairs at z=28.6..30.9!), East (Kitchen Window)
  addWall('gf_south', -8.0, 8.0, 0, WALL_H, 39.75, 40.15);
  addWindowWallX('gf_west', 'Garden View Window', 28.0, 40.0, 28.6, 30.9, 0, 0.85, 2.95, -8.15, -7.75, 1);
  addWindowWallX('gf_east', 'Kitchen Window', 28.0, 40.0, 30.2, 33.4, 0, 1.05, 2.95, 7.75, 8.15, -1);

  // Bathroom Partition Walls (SE corner: x = 2.2..7.8, z = 34.8..39.8) with 1.8m doorway at x = 2.6..4.4
  addWall('bath_west', 2.05, 2.35, 0, WALL_H, 34.8, 39.8, interiorWallMat);
  addWall('bath_north_e', 4.4, 7.8, 0, WALL_H, 34.65, 34.95, interiorWallMat);
  const bathHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 1.1, 0.3)), interiorWallMat);
  bathHeader.position.set(3.4, 3.25, 34.8);
  group.add(bathHeader);

  // 2nd Floor Outer Walls (Balcony opening narrowed to 1.9m: x = -0.95..+0.95 for cozy privacy!)
  addWindowWallZ('f2_north_w', 'Bedroom North-West Window', -8.0, -0.95, -6.4, -2.6, H_FLOOR2, H_FLOOR2 + 0.72, H_FLOOR2 + 2.95, 27.85, 28.25);
  addWindowWallZ('f2_north_e', 'Bedroom North-East Window', 0.95, 8.0, 2.6, 6.4, H_FLOOR2, H_FLOOR2 + 0.72, H_FLOOR2 + 2.95, 27.85, 28.25);
  const balHeader = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 1.14, 0.44)), exteriorWallMat);
  balHeader.position.set(0, H_FLOOR2 + 3.27, 28.05);
  group.add(balHeader);

  addWall('f2_south', -8.0, 8.0, H_FLOOR2, H_FLOOR2 + WALL_H, 39.75, 40.15);
  addWindowWallX('f2_west', 'Bedroom Garden Window', 28.0, 40.0, 32.8, 36.6, H_FLOOR2, H_FLOOR2 + 0.85, H_FLOOR2 + 2.95, -8.15, -7.75, 1);
  addWindowWallX('f2_east', 'Bedroom East Window', 28.0, 40.0, 34.2, 37.8, H_FLOOR2, H_FLOOR2 + 0.85, H_FLOOR2 + 2.95, 7.75, 8.15, -1);

  // Enclosed 2nd-Floor Stairwell Balustrade (BOTH East edge AND North edge so there is ZERO open drop!)
  const sgTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.08, 6.7)), darkWoodMat);
  sgTop.position.set(-5.6, H_FLOOR2 + 0.98, 34.5);
  const sgBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.08, 6.7)), darkWoodMat);
  sgBot.position.set(-5.6, H_FLOOR2 + 0.04, 34.5);
  group.add(sgTop, sgBot);
  for (let i = 0; i <= 16; i++) {
    const bz = 31.2 + (i / 16) * 6.6;
    const isNewel = i === 0 || i === 16;
    const bal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isNewel ? 0.048 : 0.022, isNewel ? 0.048 : 0.022, 0.94, 8)),
      isNewel ? darkWoodMat : ironMat,
    );
    bal.position.set(-5.6, H_FLOOR2 + 0.51, bz);
    group.add(bal);
  }
  // North stairwell safety guard railing closing the previously open stairwell edge (x = -7.78..-5.58, z = 31.14)
  const sgNorthTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.22, 0.08, 0.1)), darkWoodMat);
  sgNorthTop.position.set(-6.69, H_FLOOR2 + 0.98, 31.14);
  const sgNorthBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.22, 0.08, 0.1)), darkWoodMat);
  sgNorthBot.position.set(-6.69, H_FLOOR2 + 0.04, 31.14);
  group.add(sgNorthTop, sgNorthBot);
  for (let i = 0; i <= 6; i++) {
    const bx = -7.74 + (i / 6) * 2.12;
    const isNewel = i === 0 || i === 6;
    const bal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isNewel ? 0.048 : 0.022, isNewel ? 0.048 : 0.022, 0.94, 8)),
      isNewel ? darkWoodMat : ironMat,
    );
    bal.position.set(bx, H_FLOOR2 + 0.51, 31.14);
    group.add(bal);
  }
  colliders.push(
    {
      id: 'stairwell_guard',
      label: 'Stairwell Railing',
      minX: -5.75,
      maxX: -5.45,
      minY: H_FLOOR2,
      maxY: H_FLOOR2 + 1.2,
      minZ: 31.1,
      maxZ: 37.8,
      solid: true,
    },
    {
      id: 'stairwell_north_guard',
      label: 'Stairwell North Railing',
      minX: -7.8,
      maxX: -5.52,
      minY: H_FLOOR2,
      maxY: H_FLOOR2 + 1.2,
      minZ: 30.98,
      maxZ: 31.28,
      solid: true,
    },
  );

  // --- Interactive Hinged Doors (Front Door, Bathroom Door, Balcony French Doors) ---
  // 1. Front Entrance Door (fits 2.4m doorway flush with molded panels & festive wreath bow)
  const frontDoorPivot = new THREE.Group();
  frontDoorPivot.position.set(-1.2, 0, 28.05);
  const frontDoorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 2.74, 0.16)), darkWoodMat);
  frontDoorLeaf.position.set(1.2, 1.37, 0);
  const doorMoldL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 1.92, 0.04)), oakWoodMat);
  doorMoldL.position.set(0.62, 1.36, -0.08);
  const doorMoldR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.74, 1.92, 0.04)), oakWoodMat);
  doorMoldR.position.set(1.78, 1.36, -0.08);
  const doorHandle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 10)), goldMat);
  doorHandle.position.set(2.12, 1.22, -0.11);
  const wreath = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.34, 0.095, 8, 18)), pineMat);
  wreath.position.set(1.2, 1.88, -0.12);
  const wreathBow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.07)), curtainMat);
  wreathBow.position.set(1.2, 1.56, -0.15);
  frontDoorPivot.add(frontDoorLeaf, doorMoldL, doorMoldR, doorHandle, wreath, wreathBow);
  group.add(frontDoorPivot);

  const frontDoorCollider: AABBCollider = {
    id: 'door_front',
    label: 'Front House Door',
    minX: -1.2,
    maxX: 1.2,
    minY: 0,
    maxY: 2.7,
    minZ: 27.85,
    maxZ: 28.25,
    solid: true,
  };
  colliders.push(frontDoorCollider);
  interactables.push({
    id: 'interact_front_door',
    label: 'Front Door',
    actionVerb: 'Open / Close Door',
    kind: 'toggle_door',
    position: { x: 0, y: 0, z: 28.05 },
    radius: 2.6,
    targetId: 'front',
  });

  // 2. Bathroom Privacy Door
  const bathDoorPivot = new THREE.Group();
  bathDoorPivot.position.set(2.6, 0, 34.8);
  const bathDoorLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.65, 0.1)), oakWoodMat);
  bathDoorLeaf.position.set(0.875, 1.325, 0);
  bathDoorPivot.add(bathDoorLeaf);
  group.add(bathDoorPivot);

  const bathDoorCollider: AABBCollider = {
    id: 'door_bathroom',
    label: 'Bathroom Door',
    minX: 2.55,
    maxX: 4.45,
    minY: 0,
    maxY: 2.7,
    minZ: 34.65,
    maxZ: 34.95,
    solid: true,
  };
  colliders.push(bathDoorCollider);
  interactables.push({
    id: 'interact_bath_door',
    label: 'Bathroom Door',
    actionVerb: 'Open / Close Door',
    kind: 'toggle_door',
    position: { x: 3.5, y: 0, z: 34.8 },
    radius: 2.3,
    targetId: 'bathroom',
  });

  // 3. Balcony French Doors (2nd Floor — 1.9m cozy framed doors with 100% opaque privacy panels when closed!)
  const buildBalconyDoorLeaf = (sign: 1 | -1) => {
    const pivot = new THREE.Group();
    pivot.position.set(sign === 1 ? -0.95 : 0.95, H_FLOOR2, 28.05);
    const leafW = 0.96;
    const cx = sign * (leafW * 0.5);
    const frameOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 2.74, 0.14)), darkWoodMat);
    frameOuter.position.set(sign * 0.045, 1.37, 0);
    const frameInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 2.74, 0.14)), darkWoodMat);
    frameInner.position.set(sign * (leafW - 0.045), 1.37, 0);
    const kickPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.72, 0.13)), darkWoodMat);
    kickPlate.position.set(cx, 0.36, 0);
    const topRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW, 0.12, 0.13)), darkWoodMat);
    topRail.position.set(cx, 2.68, 0);
    const glassLeaf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(leafW - 0.14, 1.92, 0.04)), glassMat);
    glassLeaf.position.set(cx, 1.68, -0.02);
    // 100% Opaque solid privacy shutter panel covering the glass completely when closed so outside cannot see inside!
    const privacyPanel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW - 0.06, 1.96, 0.1)),
      privacyShutterMat,
    );
    privacyPanel.position.set(cx, 1.68, 0.01);
    const privacyTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(leafW - 0.18, 1.78, 0.115)),
      privacyShutterTrimMat,
    );
    privacyTrim.position.set(cx, 1.68, 0.005);
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.045, 8, 8)), goldMat);
    knob.position.set(sign * (leafW - 0.12), 1.15, 0.09);
    pivot.add(frameOuter, frameInner, kickPlate, topRail, glassLeaf, privacyPanel, privacyTrim, knob);
    return { pivot, privacyPanel, privacyTrim };
  };
  const balDoorL = buildBalconyDoorLeaf(1);
  const balDoorR = buildBalconyDoorLeaf(-1);
  const balDoorLeft = balDoorL.pivot;
  const balDoorRight = balDoorR.pivot;
  group.add(balDoorLeft, balDoorRight);

  const balDoorCollider: AABBCollider = {
    id: 'door_balcony',
    label: 'Balcony French Doors',
    minX: -0.98,
    maxX: 0.98,
    minY: H_FLOOR2,
    maxY: H_FLOOR2 + 2.7,
    minZ: 27.85,
    maxZ: 28.25,
    solid: true,
  };
  colliders.push(balDoorCollider);
  interactables.push({
    id: 'interact_balcony_door',
    label: 'Balcony French Doors',
    actionVerb: 'Open / Close Balcony',
    kind: 'toggle_door',
    position: { x: 0, y: H_FLOOR2, z: 28.05 },
    radius: 2.5,
    targetId: 'balcony',
  });

  // =========================================================================
  // 3. LIVING ROOM (Sofa x2, Fireplace, TV, Indoor Tree, Curtains, Windows, Lights)
  // =========================================================================
  // Plush Romantic Living Room Sofa at (-2.0, 0, 34.6) facing South (+Z) toward Fireplace & TV
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(-2.0, 0, 34.6);
  group.add(sofaGroup);

  const sofaBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.34, 0.96)), sofaFabricMat);
  sofaBase.position.y = 0.28;
  sofaBase.castShadow = true;
  // Oak wooden sofa legs & twin sculpted seat cushions for real anime furniture depth
  for (const [lx, lz] of [
    [-1.46, -0.38],
    [1.46, -0.38],
    [-1.46, 0.38],
    [1.46, 0.38],
  ] as const) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.025, 0.14, 8)), darkWoodMat);
    leg.position.set(lx, 0.07, lz);
    sofaGroup.add(leg);
  }
  const sofaSeatL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.14, 0.78)), pillowMat);
  sofaSeatL.position.set(-0.71, 0.48, 0.06);
  const sofaSeatR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.14, 0.78)), pillowMat);
  sofaSeatR.position.set(0.71, 0.48, 0.06);
  const sofaBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.62, 0.24)), sofaFabricMat);
  sofaBack.position.set(0, 0.68, -0.38);
  const sofaArmL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.56, 0.96)), sofaFabricMat);
  sofaArmL.position.set(-1.5, 0.48, 0);
  const sofaArmR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.56, 0.96)), sofaFabricMat);
  sofaArmR.position.set(1.5, 0.48, 0);
  const cushion1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.16)), accentPillowMat);
  cushion1.position.set(-1.05, 0.68, -0.18);
  cushion1.rotation.z = 0.12;
  const cushion2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.36, 0.16)), curtainMat);
  cushion2.position.set(1.05, 0.68, -0.18);
  cushion2.rotation.z = -0.1;
  sofaGroup.add(sofaBase, sofaSeatL, sofaSeatR, sofaBack, sofaArmL, sofaArmR, cushion1, cushion2);

  colliders.push({
    id: 'house_sofa',
    label: 'Living Room Sofa',
    minX: -3.65,
    maxX: -0.35,
    minY: 0,
    maxY: 1.0,
    minZ: 34.1,
    maxZ: 35.15,
    solid: true,
  });

  // Two side-by-side aligned Sofa Seat Anchors!
  for (const [id, label, sx] of [
    ['sofa_left', 'Living Room Sofa (Left)', -2.65],
    ['sofa_right', 'Living Room Sofa (Right)', -1.35],
  ] as const) {
    anchors.push({
      id,
      label,
      kind: 'sofa',
      seatPosition: { x: sx, y: 0, z: 34.72 },
      facingYaw: 0, // Faces +Z toward fireplace & TV
      exitPosition: { x: sx, y: 0, z: 35.7 },
      interactRadius: 2.1,
    });
    interactables.push({
      id: `interact_${id}`,
      label,
      actionVerb: 'Sit on Sofa',
      kind: 'sit',
      position: { x: sx, y: 0, z: 34.8 },
      radius: 2.1,
      anchorId: id,
    });
  }

  // Sculpted Modern Coffee Table with tapered oak legs, open book & twin hot cocoa mugs
  const coffeeTableGroup = new THREE.Group();
  coffeeTableGroup.position.set(-2.0, 0, 36.7);
  const ctTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.08, 0.88)), oakWoodMat);
  ctTop.position.y = 0.42;
  const ctShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.04, 0.68)), darkWoodMat);
  ctShelf.position.y = 0.16;
  coffeeTableGroup.add(ctTop, ctShelf);
  for (const [lx, lz] of [
    [-0.76, -0.34],
    [0.76, -0.34],
    [-0.76, 0.34],
    [0.76, 0.34],
  ] as const) {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.022, 0.42, 8)), darkWoodMat);
    leg.position.set(lx, 0.21, lz);
    coffeeTableGroup.add(leg);
  }
  const ctMug1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 10)), curtainMat);
  ctMug1.position.set(-0.35, 0.515, 0.12);
  const ctMug2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 10)), accentPillowMat);
  ctMug2.position.set(0.28, 0.515, -0.1);
  coffeeTableGroup.add(ctMug1, ctMug2);
  group.add(coffeeTableGroup);
  colliders.push({
    id: 'house_coffee_table',
    label: 'Coffee Table',
    minX: -2.88,
    maxX: -1.12,
    minY: 0,
    maxY: 0.5,
    minZ: 36.25,
    maxZ: 37.15,
    solid: true,
  });

  // Stone-Brick Fireplace against South Wall at (-2.2, 0, 39.25) WITH SOLID COLLIDER!
  const fpMantel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 1.62, 0.92)), exteriorWallMat);
  fpMantel.position.set(-2.2, 0.81, 39.24);
  const fpShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.75, 0.14, 1.05)), darkWoodMat);
  fpShelf.position.set(-2.2, 1.66, 39.2);
  const fpChimneyBreast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 2.1, 0.55)), exteriorWallMat);
  fpChimneyBreast.position.set(-2.2, 2.72, 39.42);
  // Framed Parisian winter artwork above fireplace mantel
  const artFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.85, 0.06)), goldMat);
  artFrame.position.set(-2.2, 2.55, 39.12);
  const artCanvas = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.1, 0.7)),
    trackMat(new THREE.MeshStandardMaterial({ map: tvTex, roughness: 0.6 })),
  );
  artCanvas.rotation.y = Math.PI;
  artCanvas.position.set(-2.2, 2.55, 39.08);
  group.add(fpMantel, fpShelf, fpChimneyBreast, artFrame, artCanvas);

  const fpHearth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.88, 0.55)), ironMat);
  fpHearth.position.set(-2.2, 0.45, 38.94);
  const fpLog1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 8)), darkWoodMat);
  fpLog1.rotation.z = Math.PI / 2;
  fpLog1.position.set(-2.2, 0.18, 38.72);
  group.add(fpHearth, fpLog1);

  const flameMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff8c32' }));
  const flameInnerMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffe078' }));
  const fpFlames = new THREE.Group();
  fpFlames.position.set(-2.2, 0.28, 38.72);
  for (const fx of [-0.26, 0, 0.26]) {
    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.16, 0.5, 7)), flameMat);
    flame.position.set(fx, 0.18, 0);
    const inner = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.09, 0.3, 6)), flameInnerMat);
    inner.position.set(fx, 0.12, -0.02);
    fpFlames.add(flame, inner);
  }
  group.add(fpFlames);

  // Solid Fireplace Collider so player NEVER clips inside the fireplace!
  colliders.push({
    id: 'house_fireplace',
    label: 'Cozy Fireplace',
    minX: -3.55,
    maxX: -0.85,
    minY: 0,
    maxY: 3.7,
    minZ: 38.62,
    maxZ: 39.85,
    solid: true,
  });

  interactables.push({
    id: 'interact_fireplace',
    label: 'Cozy Fireplace',
    actionVerb: 'Toggle Fireplace',
    kind: 'toggle_fireplace',
    position: { x: -2.2, y: 0, z: 38.1 },
    radius: 2.4,
  });

  // Wall-mounted Television at (+0.4, 1.65, 39.58) with cozy snowy Paris scene texture
  const tvFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.12, 0.08)), ironMat);
  tvFrame.position.set(0.4, 1.65, 39.58);
  group.add(tvFrame);
  const tvScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tvTex,
      color: '#ffffff',
      emissive: '#9dc4f0',
      emissiveMap: tvTex,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    }),
  );
  const tvScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.74, 0.96)), tvScreenMat);
  tvScreen.rotation.y = Math.PI;
  tvScreen.position.set(0.4, 1.65, 39.52);
  group.add(tvScreen);
  interactables.push({
    id: 'interact_tv',
    label: 'Living Room TV',
    actionVerb: 'Turn TV On / Off',
    kind: 'toggle_tv',
    position: { x: 0.4, y: 0, z: 38.8 },
    radius: 2.6,
  });

  // Indoor Living Room Christmas Tree at (-4.3, 0, 29.8)
  const hTree = new THREE.Group();
  hTree.position.set(-4.3, 0, 29.8);
  group.add(hTree);
  const hTreeTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 8)), darkWoodMat);
  hTreeTrunk.position.y = 0.25;
  hTree.add(hTreeTrunk);
  for (const [ty, tr, th] of [
    [1.0, 0.95, 1.1],
    [1.75, 0.72, 1.0],
    [2.35, 0.44, 0.85],
  ] as const) {
    const b = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(tr, th, 10)), pineMat);
    b.position.y = ty;
    hTree.add(b);
  }
  const hTreeGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe082',
      emissive: '#ffbe45',
      emissiveIntensity: 1.9,
      roughness: 0.25,
    }),
  );
  const hTreeStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), hTreeGlowMat);
  hTreeStar.position.y = 2.9;
  hTree.add(hTreeStar);
  colliders.push({
    id: 'house_tree',
    label: 'Indoor Christmas Tree',
    minX: -5.1,
    maxX: -3.5,
    minY: 0,
    maxY: 3.0,
    minZ: 29.0,
    maxZ: 30.6,
    solid: true,
  });
  interactables.push({
    id: 'interact_house_tree',
    label: 'Indoor Christmas Tree',
    actionVerb: 'Toggle Tree Lights',
    kind: 'toggle_tree_lights',
    position: { x: -4.3, y: 0, z: 29.8 },
    radius: 2.3,
    targetId: 'house',
  });

  // Living Room Oak TV Media Console, Tall Anime Bookshelf & Lush Potted Plant (matching reference interior!)
  const tvConsole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.54, 0.52)), oakWoodMat);
  tvConsole.position.set(0.4, 0.27, 39.32);
  group.add(tvConsole);

  // Open-front Tall Anime Bookshelf facing -Z into the living room with colorful illustrated book spines!
  const bookcase = new THREE.Group();
  bookcase.position.set(-4.65, 0, 39.35);
  const bcBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 2.42, 0.06)), darkWoodMat);
  bcBack.position.set(0, 1.21, 0.19);
  const bcSideL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.42, 0.44)), oakWoodMat);
  bcSideL.position.set(-0.68, 1.21, 0);
  const bcSideR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.42, 0.44)), oakWoodMat);
  bcSideR.position.set(0.68, 1.21, 0);
  bookcase.add(bcBack, bcSideL, bcSideR);
  for (let s = 0; s <= 4; s++) {
    const shelfBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.06, 0.42)), oakWoodMat);
    shelfBoard.position.set(0, 0.14 + s * 0.54, 0);
    bookcase.add(shelfBoard);
  }
  const bookPalette = ['#d46a7e', '#6f8ac7', '#e5b869', '#5a9478', '#b884cc', '#e88b6b'];
  for (let shelf = 0; shelf < 4; shelf++) {
    for (let b = 0; b < 6; b++) {
      const bh = 0.32 + (b % 3) * 0.04;
      const book = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.165, bh, 0.3)),
        trackMat(new THREE.MeshStandardMaterial({ color: bookPalette[(shelf * 2 + b) % bookPalette.length], roughness: 0.65 })),
      );
      book.position.set(-0.46 + b * 0.185, 0.17 + shelf * 0.54 + bh * 0.5, -0.02);
      bookcase.add(book);
    }
  }
  group.add(bookcase);

  // Potted Indoor Plant in Living Room ONLY (removed 2nd-floor stair flowerpot!) + solid colliders for console/bookcase/plant
  const addPottedPlant = (px: number, py: number, pz: number) => {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 12)), brickMat);
    pot.position.set(px, py + 0.19, pz);
    group.add(pot);
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 10, 8)), pineMat);
      leaf.scale.set(0.9, 1.35, 0.9);
      leaf.position.set(px + Math.cos(a) * 0.14, py + 0.58 + (f % 2) * 0.14, pz + Math.sin(a) * 0.14);
      group.add(leaf);
    }
  };
  addPottedPlant(1.55, 0, 39.1);
  colliders.push(
    {
      id: 'house_tv_console',
      label: 'TV Console',
      minX: -0.82,
      maxX: 1.62,
      minY: 0,
      maxY: 0.65,
      minZ: 39.02,
      maxZ: 39.65,
      solid: true,
    },
    {
      id: 'house_living_bookcase',
      label: 'Bookshelf',
      minX: -5.42,
      maxX: -3.88,
      minY: 0,
      maxY: 2.45,
      minZ: 39.08,
      maxZ: 39.65,
      solid: true,
    },
    {
      id: 'house_living_plant',
      label: 'Living Room Plant',
      minX: 1.24,
      maxX: 1.86,
      minY: 0,
      maxY: 1.0,
      minZ: 38.78,
      maxZ: 39.42,
      solid: true,
    },
  );

  // Interactive Heavy Living Room Curtains on North Panoramic Window (x = -4.3)
  const curtainLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 2.3, 0.1)), curtainMat);
  curtainLeft.position.set(-5.7, 1.85, 28.42);
  const curtainRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 2.3, 0.1)), curtainMat);
  curtainRight.position.set(-2.9, 1.85, 28.42);
  group.add(curtainLeft, curtainRight);

  interactables.push({
    id: 'interact_curtains',
    label: 'Living Room Curtains',
    actionVerb: 'Open / Close Curtains',
    kind: 'toggle_curtains',
    position: { x: -2.1, y: 0, z: 29.15 },
    radius: 2.0,
  });

  // Living Room Warm Ceiling Light Fixture + Visible Wall Switch Plate
  const livingBulbMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#fff3d1', emissive: '#ffd080', emissiveIntensity: 1.8 }),
  );
  const livingSwitchLedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ffe6a3', emissive: '#ffbe55', emissiveIntensity: 1.2 }),
  );
  const livingLamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24, 12, 10)), livingBulbMat);
  livingLamp.position.set(-1.5, 3.45, 34.0);
  group.add(livingLamp);
  const livingPointLight = new THREE.PointLight('#ffd494', 8.2, 13.5, 1.8);
  livingPointLight.position.set(-1.5, 3.2, 34.0);
  group.add(livingPointLight);

  const addWallSwitchPlate = (
    sx: number,
    sy: number,
    sz: number,
    facingSignZ: 1 | -1,
    ledMat: THREE.Material,
  ) => {
    const swGroup = new THREE.Group();
    swGroup.position.set(sx, sy, sz);
    const backing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.26, 0.018)), darkWoodMat);
    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.22, 0.025)), pillowMat);
    plate.position.z = facingSignZ * 0.008;
    const rocker = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.085, 0.032)), goldMat);
    rocker.position.set(0, -0.015, facingSignZ * 0.018);
    const led = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 8, 8)), ledMat);
    led.position.set(0, 0.068, facingSignZ * 0.024);
    swGroup.add(backing, plate, rocker, led);
    group.add(swGroup);
  };
  addWallSwitchPlate(-1.6, 1.32, 28.28, 1, livingSwitchLedMat);

  interactables.push({
    id: 'interact_living_lights',
    label: 'Living Room Lights',
    actionVerb: 'Toggle Living Lights',
    kind: 'toggle_house_lights',
    position: { x: -1.6, y: 0, z: 29.0 },
    radius: 2.2,
    targetId: 'living',
  });

  // =========================================================================
  // 4. KITCHEN (Fridge, Stove/Oven, Sink, Dining Table & 2 Chairs)
  // =========================================================================
  // Kitchen Counters along East Wall (x = 7.0, z = 30.2..34.0)
  const kitchenCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.92, 3.8)), interiorWallMat);
  kitchenCounter.position.set(7.1, 0.46, 32.1);
  group.add(kitchenCounter);
  const counterSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.08, 3.9)), darkWoodMat);
  counterSlab.position.set(7.1, 0.94, 32.1);
  group.add(counterSlab);

  // Stove Burners + Baking Glow
  const stoveBurnerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#333', emissive: '#ff5226', emissiveIntensity: 0.0 }),
  );
  const burner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14)), stoveBurnerMat);
  burner.position.set(7.05, 1.0, 32.4);
  group.add(burner);

  // Kitchen Sink Basin
  const sink = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.08, 0.85)), steelMat);
  sink.position.set(7.05, 0.98, 30.9);
  group.add(sink);

  // Refrigerator at (7.05, 0, 29.1) with Hinged Door
  const fridgeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.05, 0.95)), steelMat);
  fridgeBody.position.set(7.1, 1.025, 29.15);
  group.add(fridgeBody);
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(6.6, 0, 28.68);
  const fridgeDoorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.0, 0.92)), steelMat);
  fridgeDoorMesh.position.set(0, 1.02, 0.46);
  fridgeDoorPivot.add(fridgeDoorMesh);
  group.add(fridgeDoorPivot);

  colliders.push({
    id: 'house_kitchen_counters',
    label: 'Kitchen Counters & Fridge',
    minX: 6.45,
    maxX: 7.75,
    minY: 0,
    maxY: 2.2,
    minZ: 28.5,
    maxZ: 34.3,
    solid: true,
  });

  interactables.push(
    {
      id: 'interact_fridge',
      label: 'Kitchen Refrigerator',
      actionVerb: 'Open / Close Fridge',
      kind: 'toggle_fridge',
      position: { x: 6.2, y: 0, z: 29.0 },
      radius: 1.65,
    },
    {
      id: 'interact_stove',
      label: 'Kitchen Stove & Oven',
      actionVerb: 'Cook / Bake Christmas Treats',
      kind: 'cook_stove',
      position: { x: 5.25, y: 0, z: 32.0 },
      radius: 3.1,
    },
  );

  // Dining Table & 2 Aligned Dining Chairs at (3.8, 0, 31.6)
  const diningTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.7, 0.08, 1.1)), oakWoodMat);
  diningTop.position.set(3.8, 0.78, 31.6);
  const diningPed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.76, 0.26)), darkWoodMat);
  diningPed.position.set(3.8, 0.38, 31.6);
  group.add(diningTop, diningPed);
  colliders.push({
    id: 'house_dining_table',
    label: 'Dining Table',
    minX: 2.95,
    maxX: 4.65,
    minY: 0,
    maxY: 0.85,
    minZ: 31.05,
    maxZ: 32.15,
    solid: true,
  });

  for (const [id, label, cx, cz, yaw, ex, ez] of [
    ['dining_chair_n', 'Dining Chair (North)', 3.8, 30.55, 0, 3.8, 29.55],
    ['dining_chair_s', 'Dining Chair (South)', 3.8, 32.65, Math.PI, 3.8, 33.65],
  ] as const) {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz);
    ch.rotation.y = yaw;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.06, 0.48)), oakWoodMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.46, 0.06)), oakWoodMat);
    back.position.set(0, 0.7, -0.22);
    ch.add(seat, back);
    group.add(ch);
    anchors.push({
      id,
      label,
      kind: 'chair',
      seatPosition: { x: cx, y: 0, z: cz },
      facingYaw: yaw,
      exitPosition: { x: ex, y: 0, z: ez },
      interactRadius: 1.35,
    });
    interactables.push({
      id: `interact_${id}`,
      label,
      actionVerb: 'Sit at Dining Table',
      kind: 'sit',
      position: { x: cx, y: 0, z: cz },
      radius: 1.35,
      anchorId: id,
    });
  }

  // =========================================================================
  // 5. BATHROOM (Washbasin, Mirror & Glass Shower with Water Spray)
  // =========================================================================
  const vanity = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.84, 1.3)), interiorWallMat);
  vanity.position.set(7.2, 0.42, 36.2);
  const mirror = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 1.15)), steelMat);
  mirror.rotation.y = -Math.PI / 2;
  mirror.position.set(7.68, 1.65, 36.2);
  group.add(vanity, mirror);

  // Shower Enclosure in SE corner (x = 6.6, z = 38.6)
  const showerGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 2.2, 0.08)), glassMat);
  showerGlass.position.set(6.7, 1.1, 37.75);
  group.add(showerGlass);

  const showerSpray = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.14, 0.42, 1.9, 10, 1, true)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#b8e3ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide })),
  );
  showerSpray.position.set(6.8, 1.05, 38.75);
  showerSpray.visible = false;
  group.add(showerSpray);

  colliders.push(
    {
      id: 'house_bathroom_vanity',
      label: 'Bathroom Vanity',
      minX: 6.7,
      maxX: 7.75,
      minY: 0,
      maxY: 1.2,
      minZ: 35.4,
      maxZ: 37.1,
      solid: true,
    },
    {
      id: 'house_shower_glass',
      label: 'Shower Glass Partition',
      minX: 5.9,
      maxX: 7.55,
      minY: 0,
      maxY: 2.3,
      minZ: 37.62,
      maxZ: 37.9,
      solid: true,
    },
  );
  interactables.push({
    id: 'interact_shower',
    label: 'Warm Shower',
    actionVerb: 'Turn Shower On / Off',
    kind: 'toggle_shower',
    position: { x: 5.8, y: 0, z: 38.5 },
    radius: 2.3,
  });

  // =========================================================================
  // 6. 2ND FLOOR BEDROOM (Double Bed x2 Lie Anchors, Wardrobe, Lamps)
  // =========================================================================
  const bedGroup = new THREE.Group();
  bedGroup.position.set(1.8, H_FLOOR2, 37.4);
  group.add(bedGroup);

  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.42, 2.3)), darkWoodMat);
  bedFrame.position.y = 0.21;
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.54, 0.26, 2.15)), pillowMat);
  mattress.position.y = 0.5;
  const duvet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 0.22, 1.48)), sofaFabricMat);
  duvet.position.set(0, 0.54, -0.32);
  const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.75, 1.25, 0.16)), darkWoodMat);
  headboard.position.set(0, 0.72, 1.12);
  const pillowL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.18, 0.48)), pillowMat);
  pillowL.position.set(-0.62, 0.7, 0.72);
  const pillowR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.18, 0.48)), pillowMat);
  pillowR.position.set(0.62, 0.7, 0.72);
  bedGroup.add(bedFrame, mattress, duvet, headboard, pillowL, pillowR);

  colliders.push({
    id: 'house_bed',
    label: 'Romantic Double Bed',
    minX: 0.4,
    maxX: 3.2,
    minY: H_FLOOR2,
    maxY: H_FLOOR2 + 0.95,
    minZ: 36.2,
    maxZ: 38.7,
    solid: true,
  });

  // Two Aligned Lying / Cuddling Bed Anchors (with open bedside interactables so E always triggers Sleep Together!)
  for (const [id, label, bx, ex, ix] of [
    ['bed_left', 'Double Bed (Left Side)', 1.18, -0.15, 0.15],
    ['bed_right', 'Double Bed (Right Side)', 2.42, 3.75, 3.45],
  ] as const) {
    anchors.push({
      id,
      label,
      kind: 'bed',
      seatPosition: { x: bx, y: H_FLOOR2 + 0.62, z: 37.35 },
      facingYaw: Math.PI, // Head on pillows toward South headboard, feet pointing North
      exitPosition: { x: ex, y: H_FLOOR2, z: 37.2 },
      interactRadius: 2.5,
    });
    interactables.push({
      id: `interact_${id}`,
      label,
      actionVerb: 'Lie Down on Bed',
      kind: 'lie',
      position: { x: ix, y: H_FLOOR2, z: 37.2 },
      radius: 2.5,
      anchorId: id,
    });
  }

  // Wardrobe along East Wall (2nd floor) with swinging doors
  const wardrobeBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.3, 2.2)), darkWoodMat);
  wardrobeBody.position.set(7.1, H_FLOOR2 + 1.15, 32.0);
  group.add(wardrobeBody);
  const wardrobeDoorPivot = new THREE.Group();
  wardrobeDoorPivot.position.set(6.6, H_FLOOR2, 30.92);
  const wDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.2, 1.05)), oakWoodMat);
  wDoor.position.set(0, 1.12, 0.52);
  wardrobeDoorPivot.add(wDoor);
  group.add(wardrobeDoorPivot);

  colliders.push({
    id: 'house_wardrobe',
    label: 'Bedroom Wardrobe',
    minX: 6.55,
    maxX: 7.75,
    minY: H_FLOOR2,
    maxY: H_FLOOR2 + 2.4,
    minZ: 30.8,
    maxZ: 33.2,
    solid: true,
  });
  interactables.push({
    id: 'interact_wardrobe',
    label: 'Bedroom Wardrobe',
    actionVerb: 'Open / Close Wardrobe',
    kind: 'toggle_wardrobe',
    position: { x: 6.0, y: H_FLOOR2, z: 32.0 },
    radius: 2.2,
  });

  // 2nd Floor Parisian Lighting Suite:
  // Chandelier, Twin Bedside Nightstand Lamps, 4 Wall Sconces, Romantic Fairy Lights & 2 Visible Wall Switches
  const bedLampMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ffe29c', emissive: '#ffaa38', emissiveIntensity: 1.9 }),
  );
  const bedShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffe3a8',
      emissive: '#ff9f38',
      emissiveIntensity: 1.25,
      roughness: 0.52,
      side: THREE.DoubleSide,
    }),
  );
  const bedSwitchLedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#ffe07a', emissive: '#ffa828', emissiveIntensity: 1.4 }),
  );

  // 1) Ornate Parisian Brass Ceiling Chandelier centered over the 2nd Floor Bedroom
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0.4, H_FLOOR2 + 3.66, 33.4);
  const chCanopy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 12)), goldMat);
  const chRod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8)), goldMat);
  chRod.position.y = -0.32;
  const chRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.58, 0.028, 8, 24)), goldMat);
  chRing.rotation.x = Math.PI / 2;
  chRing.position.y = -0.6;
  const chCenterCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.12, 0.07, 12)), goldMat);
  chCenterCap.position.y = -0.58;
  const chCenterGlobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 12, 10)), bedLampMat);
  chCenterGlobe.position.y = -0.69;
  chandelierGroup.add(chCanopy, chRod, chRing, chCenterCap, chCenterGlobe);

  const chArmGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.024, 0.56));
  const chBulbGeo = trackGeo(new THREE.SphereGeometry(0.082, 10, 8));
  const chSocketGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const bx = Math.cos(angle) * 0.58;
    const bz = Math.sin(angle) * 0.58;
    if (i < 3) {
      const arm = new THREE.Mesh(chArmGeo, goldMat);
      arm.position.y = -0.6;
      arm.rotation.y = angle;
      arm.scale.z = 2.0;
      chandelierGroup.add(arm);
    }
    const socket = new THREE.Mesh(chSocketGeo, goldMat);
    socket.position.set(bx, -0.54, bz);
    const bulb = new THREE.Mesh(chBulbGeo, bedLampMat);
    bulb.position.set(bx, -0.45, bz);
    chandelierGroup.add(socket, bulb);
  }
  group.add(chandelierGroup);

  const bedPointLight = new THREE.PointLight('#ffd68c', 10.5, 18.5, 1.55);
  bedPointLight.position.set(0.4, H_FLOOR2 + 2.78, 33.4);
  group.add(bedPointLight);

  // 2) Twin Romantic Bedside Nightstands + Warm Fabric Table Lamps flanking the Double Bed
  const nightstandBodyGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.54, 0.52));
  const lampBaseGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.115, 0.065, 10));
  const lampStemGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.03, 0.25, 8));
  const lampShadeGeo = trackGeo(new THREE.CylinderGeometry(0.115, 0.185, 0.24, 12, 1, true));
  const lampShadeRimGeo = trackGeo(new THREE.TorusGeometry(0.185, 0.01, 6, 16));
  const lampCoreGeo = trackGeo(new THREE.SphereGeometry(0.06, 8, 8));
  for (const [nid, nx] of [
    ['left', -0.25],
    ['right', 3.85],
  ] as const) {
    const ns = new THREE.Group();
    ns.position.set(nx, H_FLOOR2, 39.25);
    const body = new THREE.Mesh(nightstandBodyGeo, darkWoodMat);
    body.position.y = 0.27;
    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.025, 8, 8)), goldMat);
    knob.position.set(0, 0.34, -0.27);
    const base = new THREE.Mesh(lampBaseGeo, goldMat);
    base.position.y = 0.57;
    const stem = new THREE.Mesh(lampStemGeo, goldMat);
    stem.position.y = 0.72;
    const shade = new THREE.Mesh(lampShadeGeo, bedShadeMat);
    shade.position.y = 0.89;
    const rim = new THREE.Mesh(lampShadeRimGeo, goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.77;
    const core = new THREE.Mesh(lampCoreGeo, bedLampMat);
    core.position.y = 0.88;
    ns.add(body, knob, base, stem, shade, rim, core);
    group.add(ns);

    colliders.push({
      id: `house_nightstand_${nid}`,
      label: 'Bedside Nightstand',
      minX: nx - 0.3,
      maxX: nx + 0.3,
      minY: H_FLOOR2,
      maxY: H_FLOOR2 + 1.05,
      minZ: 38.94,
      maxZ: 39.58,
      solid: true,
    });
  }

  // 3) Four Warm Parisian Wall Sconces (2 flanking Balcony Doors + 2 flanking Bed Headboard)
  const sconcePlateGeo = trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.032, 10));
  const sconceArmGeo = trackGeo(new THREE.BoxGeometry(0.028, 0.028, 0.15));
  const sconceCollarGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.045, 10));
  const sconceShadeGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.06, 0.19, 10));
  const addBedroomSconce = (sx: number, sy: number, sz: number, dirZ: 1 | -1) => {
    const sc = new THREE.Group();
    sc.position.set(sx, sy, sz);
    const plate = new THREE.Mesh(sconcePlateGeo, darkWoodMat);
    plate.rotation.x = Math.PI / 2;
    const brassRing = new THREE.Mesh(sconceCollarGeo, goldMat);
    brassRing.position.set(0, -0.02, dirZ * 0.13);
    const arm = new THREE.Mesh(sconceArmGeo, goldMat);
    arm.position.set(0, -0.02, dirZ * 0.07);
    const shade = new THREE.Mesh(sconceShadeGeo, bedLampMat);
    shade.position.set(0, 0.09, dirZ * 0.13);
    sc.add(plate, brassRing, arm, shade);
    group.add(sc);
  };
  addBedroomSconce(-1.75, H_FLOOR2 + 2.15, 28.29, 1);
  addBedroomSconce(1.75, H_FLOOR2 + 2.15, 28.29, 1);
  addBedroomSconce(-0.25, H_FLOOR2 + 2.18, 39.71, -1);
  addBedroomSconce(3.85, H_FLOOR2 + 2.18, 39.71, -1);

  // 4) Warm Romantic Fairy String Lights above Balcony French Doors & Bed Headboard (with crisp dark wire!)
  const f2FairyBulbGeo = trackGeo(new THREE.SphereGeometry(0.046, 8, 8));
  const addFairyGarland = (
    startX: number,
    endX: number,
    baseY: number,
    sagDepth: number,
    zPos: number,
    count: number,
  ) => {
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const fx = startX + t * (endX - startX);
      const fy = baseY - Math.sin(t * Math.PI) * sagDepth;
      const bulb = new THREE.Mesh(f2FairyBulbGeo, bedLampMat);
      bulb.position.set(fx, fy, zPos);
      group.add(bulb);
      if (i < count) {
        const tNext = (i + 1) / count;
        const nx = startX + tNext * (endX - startX);
        const ny = baseY - Math.sin(tNext * Math.PI) * sagDepth;
        const dx = nx - fx;
        const dy = ny - fy;
        const segLen = Math.hypot(dx, dy);
        const wire = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segLen, 0.012, 0.012)), ironMat);
        wire.position.set((fx + nx) * 0.5, (fy + ny) * 0.5 + 0.03, zPos);
        wire.rotation.z = Math.atan2(dy, dx);
        group.add(wire);
      }
    }
  };
  addFairyGarland(-1.7, 1.7, H_FLOOR2 + 3.12, 0.2, 28.31, 8);
  addFairyGarland(-0.5, 4.1, H_FLOOR2 + 2.8, 0.26, 39.69, 12);

  // 5) Two Visible Wall Light Switches on the 2nd Floor (by Balcony Door & near Stairs/Bed)
  addWallSwitchPlate(-1.6, H_FLOOR2 + 1.32, 28.28, 1, bedSwitchLedMat);
  addWallSwitchPlate(-4.2, H_FLOOR2 + 1.32, 39.72, -1, bedSwitchLedMat);

  interactables.push(
    {
      id: 'interact_bedroom_lights',
      label: '2nd Floor Lights Switch',
      actionVerb: 'Toggle 2nd Floor Lights',
      kind: 'toggle_house_lights',
      position: { x: -1.6, y: H_FLOOR2, z: 29.0 },
      radius: 2.6,
      targetId: 'bedroom',
    },
    {
      id: 'interact_bedroom_lights_bedside',
      label: '2nd Floor Lights Switch',
      actionVerb: 'Toggle 2nd Floor Lights',
      kind: 'toggle_house_lights',
      position: { x: -4.2, y: H_FLOOR2, z: 38.8 },
      radius: 2.6,
      targetId: 'bedroom',
    },
  );

  // =========================================================================
  // 7. PARIS-VIEW BALCONY (Overlooking Eiffel Tower, Railings & 2 Chairs)
  // =========================================================================
  // Ornate Wrought-Iron Parisian Balcony Guardrails + solid colliders (vertical iron balusters!)
  const balusterGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.96, 6));
  const addBalconyRail = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), ironMat);
    railTop.position.set(cx, H_FLOOR2 + 1.04, cz);
    const railBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.06, d)), ironMat);
    railBot.position.set(cx, H_FLOOR2 + 0.08, cz);
    group.add(railTop, railBot);

    const horizontalSpan = Math.max(w, d);
    const count = Math.max(4, Math.floor(horizontalSpan / 0.34));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const b = new THREE.Mesh(balusterGeo, ironMat);
      b.position.set(
        w >= d ? minX + t * w : cx,
        H_FLOOR2 + 0.56,
        d > w ? minZ + t * d : cz,
      );
      group.add(b);
    }

    colliders.push({
      id: `balcony_rail_${id}`,
      label: 'Balcony Railing',
      minX,
      maxX,
      minY: H_FLOOR2,
      maxY: H_FLOOR2 + 1.3,
      minZ,
      maxZ,
      solid: true,
    });
  };
  addBalconyRail('north', -4.6, 4.6, 24.2, 24.42);
  addBalconyRail('west', -4.65, -4.42, 24.2, 28.0);
  addBalconyRail('east', 4.42, 4.65, 24.2, 28.0);

  // Two Aligned Balcony Chairs facing North directly toward the Eiffel Tower!
  for (const [id, label, bx] of [
    ['balcony_chair_l', 'Eiffel Balcony Chair (Left)', -2.4],
    ['balcony_chair_r', 'Eiffel Balcony Chair (Right)', 2.4],
  ] as const) {
    const ch = new THREE.Group();
    ch.position.set(bx, H_FLOOR2, 25.8);
    ch.rotation.y = Math.PI; // Faces -Z (North, Eiffel Tower!)
    const seat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14)), oakWoodMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.44, 0.06)), ironMat);
    back.position.set(0, 0.7, -0.22);
    ch.add(seat, back);
    group.add(ch);

    anchors.push({
      id,
      label,
      kind: 'chair',
      seatPosition: { x: bx, y: H_FLOOR2, z: 25.8 },
      facingYaw: Math.PI,
      exitPosition: { x: bx, y: H_FLOOR2, z: 26.85 },
      interactRadius: 1.9,
    });
    interactables.push({
      id: `interact_${id}`,
      label,
      actionVerb: 'Sit on Balcony',
      kind: 'sit',
      position: { x: bx, y: H_FLOOR2, z: 25.8 },
      radius: 1.9,
      anchorId: id,
    });
  }

  // =========================================================================
  // 8. PRIVATE GARDEN (West Yard: x = -15..-8.5, z = 26..40)
  // =========================================================================
  const gardenSoil = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.8, 0.06, 12.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#2b4734', roughness: 0.92 })),
  );
  gardenSoil.position.set(-11.8, 0.01, 33.4);
  group.add(gardenSoil);

  // Lush Anime Pink-Blossom & Snow-Dusted Villa Garden Trees flanking the Private House (matches reference board!)
  const sakuraMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f7b2d4', roughness: 0.84 }));
  const sakuraLightMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ffd9ec', roughness: 0.86 }));
  const addVillaBlossomTree = (tx: number, tz: number, scale = 1.0) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);
    tGroup.scale.setScalar(scale);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.28, 2.8, 10)), darkWoodMat);
    trunk.position.y = 1.4;
    trunk.castShadow = true;
    tGroup.add(trunk);

    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 3.25, 0, 1.35, false],
      [-1.0, 2.95, 0.45, 1.05, true],
      [1.05, 3.05, -0.35, 1.1, false],
      [0.35, 3.75, 0.55, 0.95, true],
      [-0.55, 3.65, -0.65, 0.98, false],
      [0.1, 4.15, 0, 0.85, true],
    ];
    for (const [px, py, pz, r, light] of puffs) {
      const puff = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(r, 2)),
        light ? sakuraLightMat : sakuraMat,
      );
      puff.position.set(px, py, pz);
      puff.scale.set(1.12, 0.84, 1.08);
      puff.castShadow = true;
      tGroup.add(puff);
    }
    group.add(tGroup);
  };
  addVillaBlossomTree(-10.2, 24.4, 1.05);
  addVillaBlossomTree(10.2, 25.4, 1.12);

  // Low Wrought-Iron Garden Fence with Glowing Lantern Posts & wide North entrance gate (x = -13..-10.4)
  const addGardenFence = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const railTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), ironMat);
    railTop.position.set(cx, 0.88, cz);
    const railBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), ironMat);
    railBot.position.set(cx, 0.16, cz);
    group.add(railTop, railBot);
    const span = Math.max(w, d);
    const posts = Math.max(3, Math.floor(span / 0.55));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const p = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.92, 6)), ironMat);
      p.position.set(w >= d ? minX + t * w : cx, 0.46, d > w ? minZ + t * d : cz);
      group.add(p);
    }
    colliders.push({
      id: `garden_fence_${id}`,
      label: 'Garden Fence',
      minX,
      maxX,
      minY: 0,
      maxY: 1.0,
      minZ,
      maxZ,
      solid: true,
    });
  };
  addGardenFence('west', -15.2, -14.95, 26.5, 40.0);
  addGardenFence('south', -15.2, -8.2, 39.8, 40.05);
  addGardenFence('north_w', -15.2, -13.2, 26.5, 26.75);
  addGardenFence('north_e', -10.2, -8.2, 26.5, 26.75);

  // Glowing Garden Gate Lanterns flanking walkway
  for (const gx of [-13.2, -10.2, -4.8, 4.8]) {
    const gPost = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 1.35, 8)), ironMat);
    gPost.position.set(gx, 0.67, gx < -8 ? 26.6 : 24.4);
    const gLantern = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 8)), warmWinMat);
    gLantern.position.set(gx, 1.42, gx < -8 ? 26.6 : 24.4);
    group.add(gPost, gLantern);
  }

  // Interactive Waterable Flower Beds (bloom taller as water level increases 0..3!)
  const gardenFlowers = new THREE.Group();
  gardenFlowers.position.set(-13.4, 0, 32.8);
  group.add(gardenFlowers);

  const bedBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.36, 4.4)), darkWoodMat);
  bedBox.position.y = 0.18;
  gardenFlowers.add(bedBox);

  const plantStems: THREE.Group[] = [];
  const flowerColors = ['#e84a5f', '#f4c97a', '#d46ea8', '#fff0e0'];
  for (let i = 0; i < 6; i++) {
    const plant = new THREE.Group();
    plant.position.set((i % 2 === 0 ? -0.3 : 0.3), 0.36, -1.6 + i * 0.64);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 6)), pineMat);
    stem.position.y = 0.22;
    const bloom = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 8, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.6 })),
    );
    bloom.position.y = 0.48;
    plant.add(stem, bloom);
    gardenFlowers.add(plant);
    plantStems.push(plant);
  }

  colliders.push({
    id: 'garden_flower_bed',
    label: 'Garden Flower Bed',
    minX: -14.2,
    maxX: -12.6,
    minY: 0,
    maxY: 0.9,
    minZ: 30.5,
    maxZ: 35.1,
    solid: true,
  });
  interactables.push({
    id: 'interact_water_garden',
    label: 'Private Garden Flowers',
    actionVerb: 'Water Garden Plants',
    kind: 'water_garden',
    position: { x: -12.4, y: 0, z: 32.8 },
    radius: 2.8,
  });

  // Garden Bench (aligned anchor)
  const gBench = new THREE.Group();
  gBench.position.set(-9.6, 0, 34.5);
  gBench.rotation.y = -Math.PI / 2;
  const gbSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.08, 0.54)), oakWoodMat);
  gbSeat.position.y = 0.44;
  const gbBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.42, 0.07)), oakWoodMat);
  gbBack.position.set(0, 0.7, -0.22);
  gBench.add(gbSeat, gbBack);
  group.add(gBench);
  colliders.push({
    id: 'garden_bench_col',
    label: 'Garden Bench',
    minX: -10.0,
    maxX: -9.2,
    minY: 0,
    maxY: 0.95,
    minZ: 33.5,
    maxZ: 35.5,
    solid: true,
  });
  anchors.push({
    id: 'garden_bench',
    label: 'Private Garden Bench',
    kind: 'bench',
    seatPosition: { x: -9.65, y: 0, z: 34.5 },
    facingYaw: -Math.PI / 2,
    exitPosition: { x: -10.75, y: 0, z: 34.5 },
    interactRadius: 2.2,
  });
  interactables.push({
    id: 'interact_garden_bench',
    label: 'Private Garden Bench',
    actionVerb: 'Sit on Garden Bench',
    kind: 'sit',
    position: { x: -9.6, y: 0, z: 34.5 },
    radius: 2.2,
    anchorId: 'garden_bench',
  });

  // Garden Snowman Spot at (-12.0, 0, 37.8)
  const gSnowman = new THREE.Group();
  gSnowman.position.set(-12.0, 0, 37.8);
  group.add(gSnowman);
  const gs1 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.62, 14, 12)), snowMat);
  gs1.position.y = 0.55;
  const gs2 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.44, 14, 12)), snowMat);
  gs2.position.y = 1.38;
  const gs3 = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 12, 10)), snowMat);
  gs3.position.y = 2.02;
  gSnowman.add(gs1, gs2, gs3);

  interactables.push({
    id: 'interact_garden_snowman',
    label: 'Garden Snowman',
    actionVerb: 'Build Garden Snowman',
    kind: 'snowman_build',
    position: { x: -12.0, y: 0, z: 37.8 },
    radius: 2.6,
    targetId: 'garden',
  });

  const indoorZone: ZoneRect = {
    id: 'private_house',
    label: 'Private Parisian House',
    minX: -8.0,
    maxX: 8.0,
    minZ: 28.0,
    maxZ: 40.0,
  };
  const gardenZone: ZoneRect = {
    id: 'private_garden',
    label: 'Private Winter Garden',
    minX: -15.2,
    maxX: -8.2,
    minZ: 26.5,
    maxZ: 40.0,
  };

  // =========================================================================
  // 8. SHARED PERSISTENT ROMANTIC CHRISTMAS DECORATIONS (Stage 3 Cloud Sync)
  // =========================================================================
  const decoStockings = new THREE.Group();
  for (const sx of [-2.85, -2.2, -1.55]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.34, 0.08)), curtainMat);
    leg.position.set(sx, 1.4, 38.68);
    const cuff = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.09, 0.09)), snowMat);
    cuff.position.set(sx, 1.56, 38.68);
    const toe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.13, 0.08)), curtainMat);
    toe.position.set(sx + 0.05, 1.24, 38.68);
    decoStockings.add(leg, cuff, toe);
  }
  group.add(decoStockings);

  const decoRoses = new THREE.Group();
  decoRoses.position.set(-2.0, 0.46, 36.7);
  const roseVaseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#f7f3ee', roughness: 0.22, metalness: 0.08 }));
  const roseVase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.06, 0.24, 10)), roseVaseMat);
  roseVase.position.y = 0.12;
  decoRoses.add(roseVase);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bloom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), curtainMat);
    bloom.position.set(Math.cos(a) * 0.08, 0.29 + (i % 2) * 0.04, Math.sin(a) * 0.08);
    decoRoses.add(bloom);
  }
  group.add(decoRoses);

  const decoCandles = new THREE.Group();
  const candleFlameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fff1b8',
      emissive: '#ffbb42',
      emissiveIntensity: 2.2,
    }),
  );
  for (const [cx, ch] of [
    [-3.1, 0.22],
    [-2.92, 0.16],
    [-1.3, 0.2],
  ] as const) {
    const wax = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.042, ch, 8)), snowMat);
    wax.position.set(cx, 1.73 + ch * 0.5, 38.92);
    const wick = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.025, 0.07, 6)), candleFlameMat);
    wick.position.set(cx, 1.76 + ch, 38.92);
    decoCandles.add(wax, wick);
  }
  group.add(decoCandles);

  const decoBalconyGarland = new THREE.Group();
  const balGarlandMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.9, 0.14, 0.16)), pineMat);
  balGarlandMesh.position.set(0, H_FLOOR2 + 0.92, 24.34);
  decoBalconyGarland.add(balGarlandMesh);
  for (let i = 0; i <= 10; i++) {
    const gx = -4.2 + (i / 10) * 8.4;
    const bow = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 7, 7)), i % 2 === 0 ? curtainMat : goldMat);
    bow.position.set(gx, H_FLOOR2 + 0.92, 24.24);
    decoBalconyGarland.add(bow);
  }
  group.add(decoBalconyGarland);

  const decoGiftStack = new THREE.Group();
  for (const [gx, gz, gw, gh, col] of [
    [-3.55, 30.35, 0.42, 0.34, '#c43248'],
    [-4.95, 30.45, 0.36, 0.28, '#2b614e'],
    [-4.2, 30.65, 0.32, 0.42, '#d8a64a'],
  ] as const) {
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(gw, gh, gw)),
      trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.48 })),
    );
    box.position.set(gx, gh * 0.5, gz);
    const ribbon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw + 0.02, 0.05, gw + 0.02)), goldMat);
    ribbon.position.set(gx, gh * 0.55, gz);
    decoGiftStack.add(box, ribbon);
  }
  group.add(decoGiftStack);

  const decoStarProjector = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 1.4 + (i % 3) * 1.1;
    const starDot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.07, 0)), candleFlameMat);
    starDot.position.set(0.5 + Math.cos(a) * r, WALL_H * 2 - 0.18, 34.2 + Math.sin(a) * r);
    decoStarProjector.add(starDot);
  }
  group.add(decoStarProjector);

  const applyDecorations = (decorations: SharedDecorations) => {
    decoStockings.visible = decorations.fireplaceStockings;
    decoRoses.visible = decorations.roseBouquet;
    decoCandles.visible = decorations.candlelightTable;
    decoBalconyGarland.visible = decorations.balconyGarland;
    decoGiftStack.visible = decorations.giftStack;
    decoStarProjector.visible = decorations.starProjector;
  };
  applyDecorations(DEFAULT_SHARED_DECORATIONS);

  // Smooth animated targets
  let states: HouseObjectStates = { ...DEFAULT_HOUSE_STATES };
  let lastSyncedGlobalWindowsOpen = DEFAULT_HOUSE_STATES.windowsOpen;
  let houseIndoors = false;

  const syncIndoorLightVisibility = () => {
    livingPointLight.visible = houseIndoors && states.livingLightsOn;
    bedPointLight.visible = houseIndoors && states.bedroomLightsOn;
  };

  const toggleWindow = (windowId: string): boolean => {
    const ctrl = windowControls.get(windowId);
    if (!ctrl) return false;
    ctrl.isOpen = !ctrl.isOpen;
    return ctrl.isOpen;
  };

  const isWindowOpen = (windowId: string): boolean => {
    return windowControls.get(windowId)?.isOpen ?? false;
  };

  const getWindowLabel = (windowId: string): string => {
    return windowControls.get(windowId)?.label ?? 'House Window';
  };

  const getOpenWindowRatio = (): number => {
    if (windowControls.size === 0) return 0;
    let openCount = 0;
    windowControls.forEach((ctrl) => {
      if (ctrl.isOpen) openCount++;
    });
    return openCount / windowControls.size;
  };

  const applyStates = (next: HouseObjectStates) => {
    states = { ...next };

    // Sync global windowsOpen flag if changed externally (e.g. cloud room sync)
    if (next.windowsOpen !== lastSyncedGlobalWindowsOpen) {
      const anyCurrentlyOpen = getOpenWindowRatio() > 0;
      if (next.windowsOpen !== anyCurrentlyOpen) {
        windowControls.forEach((ctrl) => {
          ctrl.isOpen = next.windowsOpen;
        });
      }
      lastSyncedGlobalWindowsOpen = next.windowsOpen;
    }

    // Toggle door solid colliders cleanly so open doors are walkable & closed doors are solid
    frontDoorCollider.solid = !states.frontDoorOpen;
    bathDoorCollider.solid = !states.bathroomDoorOpen;
    balDoorCollider.solid = !states.balconyDoorOpen;

    // Balcony privacy shutter visibility: 100% opaque when closed, retracted when open
    const showBalPrivacy = !states.balconyDoorOpen;
    balDoorL.privacyPanel.visible = showBalPrivacy;
    balDoorL.privacyTrim.visible = showBalPrivacy;
    balDoorR.privacyPanel.visible = showBalPrivacy;
    balDoorR.privacyTrim.visible = showBalPrivacy;

    // Lights + Ceiling Cove LED strips turn completely dark when OFF!
    livingPointLight.intensity = states.livingLightsOn ? 8.2 : 0;
    livingBulbMat.emissiveIntensity = states.livingLightsOn ? 1.8 : 0;
    livingBulbMat.color.set(states.livingLightsOn ? '#fff3d1' : '#3a3942');
    livingSwitchLedMat.emissiveIntensity = states.livingLightsOn ? 1.2 : 0.32;
    gfCoveLightMat.emissiveIntensity = states.livingLightsOn ? 1.5 : 0;
    gfCoveLightMat.color.set(states.livingLightsOn ? '#fff4d8' : '#2d2d36');

    bedPointLight.intensity = states.bedroomLightsOn ? 10.5 : 0;
    bedLampMat.emissiveIntensity = states.bedroomLightsOn ? 1.9 : 0;
    bedLampMat.color.set(states.bedroomLightsOn ? '#ffe29c' : '#3a3942');
    bedShadeMat.emissiveIntensity = states.bedroomLightsOn ? 1.25 : 0;
    bedShadeMat.color.set(states.bedroomLightsOn ? '#ffe3a8' : '#4a464f');
    bedSwitchLedMat.emissiveIntensity = states.bedroomLightsOn ? 1.4 : 0.32;
    f2CoveLightMat.emissiveIntensity = states.bedroomLightsOn ? 1.5 : 0;
    f2CoveLightMat.color.set(states.bedroomLightsOn ? '#fff4d8' : '#2d2d36');
    syncIndoorLightVisibility();

    // Fireplace, TV, Indoor Tree, Stove, Shower
    fpFlames.visible = states.fireplaceOn;
    tvScreenMat.emissiveIntensity = states.tvOn ? 1.15 : 0.0;
    tvScreenMat.color.set(states.tvOn ? '#ffffff' : '#11151d');
    hTreeGlowMat.emissiveIntensity = states.houseTreeLightsOn ? 1.9 : 0.0;
    stoveBurnerMat.emissiveIntensity = states.stoveCooking ? 2.2 : 0.0;
    showerSpray.visible = states.showerOn;

    // Garden water level scales plant blooms cleanly (0..3)
    const plantScale = 0.55 + states.gardenWaterLevel * 0.25;
    plantStems.forEach((p) => p.scale.setScalar(plantScale));

    // Garden snowman stages
    gs1.visible = states.gardenSnowmanStage >= 1;
    gs2.visible = states.gardenSnowmanStage >= 2;
    gs3.visible = states.gardenSnowmanStage >= 3;
  };

  applyStates(DEFAULT_HOUSE_STATES);

  return {
    group,
    colliders,
    floorSurfaces,
    anchors,
    interactables,
    indoorZone,
    gardenZone,
    applyStates,
    applyDecorations,
    setIndoors(indoors: boolean) {
      if (houseIndoors === indoors) return;
      houseIndoors = indoors;
      syncIndoorLightVisibility();
    },
    toggleWindow,
    isWindowOpen,
    getOpenWindowRatio,
    getWindowLabel,
    update(dt: number, elapsed: number) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

      // Smooth hinged door animations
      frontDoorPivot.rotation.y = THREE.MathUtils.damp(
        frontDoorPivot.rotation.y,
        states.frontDoorOpen ? -Math.PI * 0.48 : 0,
        8,
        safeDt,
      );
      bathDoorPivot.rotation.y = THREE.MathUtils.damp(
        bathDoorPivot.rotation.y,
        states.bathroomDoorOpen ? -Math.PI * 0.48 : 0,
        8,
        safeDt,
      );
      balDoorLeft.rotation.y = THREE.MathUtils.damp(
        balDoorLeft.rotation.y,
        states.balconyDoorOpen ? -Math.PI * 0.44 : 0,
        8,
        safeDt,
      );
      balDoorRight.rotation.y = THREE.MathUtils.damp(
        balDoorRight.rotation.y,
        states.balconyDoorOpen ? Math.PI * 0.44 : 0,
        8,
        safeDt,
      );
      fridgeDoorPivot.rotation.y = THREE.MathUtils.damp(
        fridgeDoorPivot.rotation.y,
        states.fridgeOpen ? -Math.PI * 0.45 : 0,
        8,
        safeDt,
      );
      wardrobeDoorPivot.rotation.y = THREE.MathUtils.damp(
        wardrobeDoorPivot.rotation.y,
        states.wardrobeOpen ? -Math.PI * 0.48 : 0,
        8,
        safeDt,
      );

      // Heavy Living Room drapes slide cleanly
      curtainLeft.position.x = THREE.MathUtils.damp(
        curtainLeft.position.x,
        states.curtainsOpen ? -5.75 : -4.88,
        7,
        safeDt,
      );
      curtainRight.position.x = THREE.MathUtils.damp(
        curtainRight.position.x,
        states.curtainsOpen ? -2.85 : -3.72,
        7,
        safeDt,
      );

      // Animate ALL 8 house windows: sliding sash + 100% opaque privacy shutters retracting to jambs when opened!
      windowControls.forEach((ctrl) => {
        const targetPaneY = ctrl.isOpen ? ctrl.openPaneY : ctrl.closedPaneY;
        ctrl.pane.position.y = THREE.MathUtils.damp(ctrl.pane.position.y, targetPaneY, 8, safeDt);
        const targetShutterScale = ctrl.isOpen ? 0.08 : 1.0;
        if (ctrl.axis === 'z') {
          ctrl.shutterL.scale.x = THREE.MathUtils.damp(ctrl.shutterL.scale.x, targetShutterScale, 9, safeDt);
          ctrl.shutterR.scale.x = THREE.MathUtils.damp(ctrl.shutterR.scale.x, targetShutterScale, 9, safeDt);
        } else {
          ctrl.shutterL.scale.z = THREE.MathUtils.damp(ctrl.shutterL.scale.z, targetShutterScale, 9, safeDt);
          ctrl.shutterR.scale.z = THREE.MathUtils.damp(ctrl.shutterR.scale.z, targetShutterScale, 9, safeDt);
        }
      });

      // Animated cozy fireplace flicker, rising chimney smoke, & gentle TV glow
      if (states.fireplaceOn) {
        const flicker = 0.85 + Math.sin(elapsed * 14) * 0.14 + Math.cos(elapsed * 23) * 0.08;
        fpFlames.scale.set(1, flicker, 1);
      }
      for (let i = 0; i < smokePuffs.length; i++) {
        const puff = smokePuffs[i];
        puff.visible = states.fireplaceOn;
        if (states.fireplaceOn) {
          const cycle = (elapsed * 0.42 + i * 0.25) % 1;
          puff.position.set(
            -2.2 + Math.sin(elapsed * 0.9 + i) * 0.35 + cycle * 0.7,
            roofY + 4.35 + cycle * 3.4,
            38.6 + Math.cos(elapsed * 0.7 + i) * 0.25,
          );
          const s = 0.65 + cycle * 1.45;
          puff.scale.setScalar(s);
        }
      }
      if (states.tvOn) {
        tvScreenMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 1.4) * 0.14;
      }
      if (states.showerOn) {
        showerSpray.rotation.y = elapsed * 3.0;
      }
      hTreeStar.rotation.y = elapsed * 0.9;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
