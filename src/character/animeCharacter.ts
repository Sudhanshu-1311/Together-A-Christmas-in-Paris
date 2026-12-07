import * as THREE from 'three';
import type { AnimationState, FacialExpression, PlayerRole } from '../types/game';
import {
  createAnimeFaceTexture,
  getSharedAnimeToonGradient,
  getSharedContactShadowTexture,
} from '../world/proceduralTextures';
import { sampleBallroomPose, type BallroomSequenceId } from './ballroomChoreography';

export interface AnimeCharacterPalette {
  coatHex?: string;
  scarfHex?: string;
  hairHex?: string;
  pantsHex?: string;
  beretHex?: string;
  eyeHex?: string;
  // CharacterCustomization compatibility aliases (used by parisNpcs.ts)
  coatColor?: string;
  scarfColor?: string;
  hairColor?: string;
  eyeColor?: string;
  hairStyle?: string;
}

export interface AnimeCharacterRig {
  root: THREE.Group;
  role: PlayerRole;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  scarfTail: THREE.Mesh;
  hairBack: THREE.Group | null;
  cocoaCup: THREE.Group;
  contactShadow: THREE.Mesh;
  setHoldingCocoa: (holding: boolean) => void;
  setHeldItem: (item: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box') => void;
  setExpression: (expression: FacialExpression) => void;
  setBathAttire: (active: boolean) => void;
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

function damp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}

/**
 * Builds a high-craft cel-shaded 3D Anime Character Rig styled after the Anime Romance Reference Board:
 * - Organic LatheGeometry sculpted torso, pleated skirt, tapered arms/sleeves, tapered legs & boots/sneakers
 * - Flowing curved TubeGeometry layered anime hair locks + iconic crimson twin-tail ribbon bow (Girlfriend)
 * - Messy layered spiky anime hair + dark zip jacket over light hoodie with golden crown emblem (Boyfriend)
 * - Subtle inverted-hull anime ink outlines + 4-band MeshToonMaterial cel shading + 1024x1024 anime face
 * - Articulated waist-pivoted coat drape when sitting (zero seat clipping) + floor-locked jump shadow
 */
export function createAnimeCharacter(
  role: PlayerRole,
  paletteOverride?: AnimeCharacterPalette,
  options?: { isNpc?: boolean },
): AnimeCharacterRig {
  const isGirl = role === 'GIRLFRIEND';
  const isNpc = Boolean(options?.isNpc);
  const faceSize = isNpc ? 256 : 512;
  const root = new THREE.Group();
  root.name = `AnimeCharacter_${role}`;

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

  const toonGrad = getSharedAnimeToonGradient();

  const toon = (color: string, extra?: Partial<THREE.MeshToonMaterialParameters>) =>
    trackMat(
      new THREE.MeshToonMaterial({
        color,
        gradientMap: toonGrad,
        ...extra,
      }),
    );

  // Subtle warm dark-plum anime ink outline material (inverted hull, heroes only to cut NPC draw calls in half)
  const outlineMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#2e1d29',
      side: THREE.BackSide,
    }),
  );

  const addWithOutline = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    outlineScale = 1.032,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !isNpc;
    mesh.receiveShadow = !isNpc;
    parent.add(mesh);

    if (!isNpc && outlineScale > 1.0) {
      const outline = new THREE.Mesh(geo, outlineMat);
      outline.scale.setScalar(outlineScale);
      outline.castShadow = false;
      outline.receiveShadow = false;
      mesh.add(outline);
    }
    return mesh;
  };

  // Reference-Board Anime Color Palette
  const skinHex = isGirl ? '#ffece3' : '#fce4d6';
  const eyeHex = paletteOverride?.eyeHex ?? paletteOverride?.eyeColor ?? (isGirl ? '#a85a46' : '#5e3d36');
  const hairHex = paletteOverride?.hairHex ?? paletteOverride?.hairColor ?? (isGirl ? '#613c32' : '#282026');
  const coatHex = paletteOverride?.coatHex ?? paletteOverride?.coatColor ?? (isGirl ? '#f5ede4' : '#272a39');
  const scarfHex = paletteOverride?.scarfHex ?? paletteOverride?.scarfColor ?? '#c93142';
  const innerHex = isGirl ? '#352e3b' : '#e6e8f0';
  const pantsHex = paletteOverride?.pantsHex ?? (isGirl ? '#372a32' : '#2a2d3c');
  const bootHex = isGirl ? '#f3ece4' : '#f2f4fa';

  const faceTexCache = new Map<FacialExpression, THREE.CanvasTexture>();
  const faceTex = createAnimeFaceTexture({
    skinHex,
    eyeHex,
    role,
    expression: 'neutral',
    size: faceSize,
  });
  faceTexCache.set('neutral', faceTex);
  const shadowTex = getSharedContactShadowTexture();
  textures.push(faceTex);

  const skinMat = toon(skinHex);
  const faceMat = toon('#ffffff', { map: faceTex });
  let currentExpression: FacialExpression = 'neutral';

  const setExpression = (nextExpr: FacialExpression) => {
    if (currentExpression === nextExpr) return;
    currentExpression = nextExpr;
    let tex = faceTexCache.get(nextExpr);
    if (!tex) {
      tex = createAnimeFaceTexture({
        skinHex,
        eyeHex,
        role,
        expression: nextExpr,
        size: faceSize,
      });
      faceTexCache.set(nextExpr, tex);
      textures.push(tex);
    }
    faceMat.map = tex;
    faceMat.needsUpdate = true;
  };
  const hairMat = toon(hairHex);
  const hairHighlightMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: isGirl ? '#a67668' : '#584b5c',
      transparent: true,
      opacity: 0.48,
    }),
  );
  const coatMat = toon(coatHex);
  const scarfMat = toon(scarfHex);
  const ribbonMat = toon('#cc2b40');
  const innerMat = toon(innerHex);
  const furTrimMat = toon('#fcf8f4');
  const pantsMat = toon(pantsHex);
  const bootMat = toon(bootHex);
  const soleMat = toon(isGirl ? '#9e7d69' : '#6c7286');
  const buttonMat = toon('#785240');
  const bathUnderwearMat = toon(isGirl ? '#e588a4' : '#263859');
  const bathTrimMat = toon(isGirl ? '#fff5f8' : '#4a6491');
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f2c76e',
      emissive: '#a67428',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.72,
    }),
  );

  // Track outerwear vs PG-13 modest bath attire meshes for clean Bath Together transitions
  const winterOnlyObjects: THREE.Object3D[] = [];
  const bathOnlyObjects: THREE.Object3D[] = [];
  const pantsSwappableMeshes: THREE.Mesh[] = [];
  const sleeveSwappableMeshes: THREE.Mesh[] = [];

  // Floor-locked soft radial contact shadow (stays strictly on floor during jumps!)
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.38, 22)), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  // Slender anime human proportions matching Reference Board (Girlfriend ~1.58m, Boyfriend ~1.72m)
  const hipHeight = isGirl ? 0.78 : 0.85;
  const torsoHeight = isGirl ? 0.41 : 0.47;
  const headRadius = isGirl ? 0.165 : 0.16;

  // Pelvis root
  const pelvis = new THREE.Group();
  pelvis.position.y = hipHeight;
  root.add(pelvis);

  // Sculpted organic hip / inner skirt base
  const hipGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, -0.05),
        new THREE.Vector2(isGirl ? 0.115 : 0.12, -0.03),
        new THREE.Vector2(isGirl ? 0.125 : 0.125, 0.03),
        new THREE.Vector2(isGirl ? 0.095 : 0.115, 0.08),
        new THREE.Vector2(0.01, 0.08),
      ],
      16,
    ),
  );
  const hipCore = new THREE.Mesh(hipGeo, isGirl ? innerMat : pantsMat);
  hipCore.scale.set(1.04, 1, 0.78);
  pelvis.add(hipCore);

  // Sculpted Anime Legs (LatheGeometry organic thighs/calves + fur boots / high-top sneakers!)
  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * (isGirl ? 0.068 : 0.08), -0.02, 0);
    pelvis.add(hip);

    const upperLen = isGirl ? 0.37 : 0.41;
    const lowerLen = isGirl ? 0.37 : 0.4;

    const thighGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -upperLen),
          new THREE.Vector2(isGirl ? 0.041 : 0.049, -upperLen),
          new THREE.Vector2(isGirl ? 0.053 : 0.06, -upperLen * 0.45),
          new THREE.Vector2(isGirl ? 0.056 : 0.064, -0.02),
          new THREE.Vector2(0.01, 0),
        ],
        14,
      ),
    );
    const thighMesh = addWithOutline(hip, thighGeo, pantsMat, 1.035);
    pantsSwappableMeshes.push(thighMesh);

    // Modest boxer-trunk leg band for Boyfriend during Bath Together
    if (!isGirl) {
      const trunkBand = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.068, 0.064, 0.14, 14)),
        bathUnderwearMat,
      );
      trunkBand.position.y = -0.075;
      trunkBand.visible = false;
      hip.add(trunkBand);
      bathOnlyObjects.push(trunkBand);
    }

    const knee = new THREE.Group();
    knee.position.y = -upperLen;
    hip.add(knee);

    const calfGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -lowerLen + 0.06),
          new THREE.Vector2(isGirl ? 0.034 : 0.044, -lowerLen + 0.06),
          new THREE.Vector2(isGirl ? 0.032 : 0.042, -lowerLen * 0.72),
          new THREE.Vector2(isGirl ? 0.043 : 0.05, -lowerLen * 0.32),
          new THREE.Vector2(isGirl ? 0.04 : 0.048, -0.01),
          new THREE.Vector2(0.01, 0),
        ],
        14,
      ),
    );
    const calfMesh = addWithOutline(knee, calfGeo, pantsMat, 1.035);
    pantsSwappableMeshes.push(calfMesh);

    // Footwear container (hidden during bath) + bare anime foot (shown during bath)
    const bootY = -lowerLen + 0.05;
    const footwearGroup = new THREE.Group();
    knee.add(footwearGroup);
    winterOnlyObjects.push(footwearGroup);

    const bareFoot = addWithOutline(
      knee,
      trackGeo(new THREE.SphereGeometry(isGirl ? 0.042 : 0.048, 12, 10)),
      skinMat,
      1.04,
    );
    bareFoot.scale.set(0.84, 0.62, 1.55);
    bareFoot.position.set(0, bootY - 0.03, 0.025);
    bareFoot.visible = false;
    bathOnlyObjects.push(bareFoot);

    if (isGirl) {
      const bootShaftGeo = trackGeo(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.048, 0.0),
            new THREE.Vector2(0.045, 0.06),
            new THREE.Vector2(0.048, 0.14),
          ],
          14,
        ),
      );
      const bootShaft = addWithOutline(footwearGroup, bootShaftGeo, bootMat, 1.035);
      bootShaft.position.y = bootY - 0.02;

      const furCuff = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.046, 0.016, 10, 16)),
        furTrimMat,
      );
      furCuff.rotation.x = Math.PI / 2;
      furCuff.position.y = bootY + 0.125;
      footwearGroup.add(furCuff);

      const foot = addWithOutline(
        footwearGroup,
        trackGeo(new THREE.SphereGeometry(0.052, 12, 10)),
        bootMat,
        1.05,
      );
      foot.scale.set(0.86, 0.72, 1.65);
      foot.position.set(0, bootY - 0.022, 0.032);

      const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.024, 0.175)), soleMat);
      sole.position.set(0, bootY - 0.052, 0.028);
      footwearGroup.add(sole);
    } else {
      const cuff = addWithOutline(
        footwearGroup,
        trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.1, 12)),
        bootMat,
        1.05,
      );
      cuff.position.y = bootY + 0.03;

      const sneakerUpper = addWithOutline(
        footwearGroup,
        trackGeo(new THREE.SphereGeometry(0.058, 12, 10)),
        bootMat,
        1.05,
      );
      sneakerUpper.scale.set(0.88, 0.72, 1.78);
      sneakerUpper.position.set(0, bootY - 0.02, 0.042);

      const sneakerSole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.102, 0.03, 0.215)), soleMat);
      sneakerSole.position.set(0, bootY - 0.054, 0.036);
      footwearGroup.add(sneakerSole);
    }

    return { hip, knee };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);

  // Sculpted Anime Torso (organic tailored LatheGeometry silhouette — NO boxes!)
  const torso = new THREE.Group();
  torso.position.y = 0.04;
  pelvis.add(torso);

  const torsoGeo = trackGeo(
    new THREE.LatheGeometry(
      isGirl
        ? [
            new THREE.Vector2(0.01, 0),
            new THREE.Vector2(0.102, 0.01),
            new THREE.Vector2(0.092, torsoHeight * 0.24),
            new THREE.Vector2(0.118, torsoHeight * 0.62),
            new THREE.Vector2(0.122, torsoHeight * 0.88),
            new THREE.Vector2(0.072, torsoHeight + 0.01),
            new THREE.Vector2(0.01, torsoHeight + 0.01),
          ]
        : [
            new THREE.Vector2(0.01, 0),
            new THREE.Vector2(0.128, 0.01),
            new THREE.Vector2(0.125, torsoHeight * 0.35),
            new THREE.Vector2(0.152, torsoHeight * 0.78),
            new THREE.Vector2(0.155, torsoHeight * 0.92),
            new THREE.Vector2(0.088, torsoHeight + 0.01),
            new THREE.Vector2(0.01, torsoHeight + 0.01),
          ],
      18,
    ),
  );
  const torsoMesh = addWithOutline(torso, torsoGeo, coatMat, 1.045);
  torsoMesh.scale.set(1.06, 1, 0.76);

  // Winter torso trim group (hidden during Bath Together)
  const torsoOuterGroup = new THREE.Group();
  torso.add(torsoOuterGroup);
  winterOnlyObjects.push(torsoOuterGroup);

  // PG-13 Modest Anime Bath Attire (undergarments / bathwear) shown ONLY during Bath Together
  const torsoBathGroup = new THREE.Group();
  torsoBathGroup.visible = false;
  torso.add(torsoBathGroup);
  bathOnlyObjects.push(torsoBathGroup);

  if (isGirl) {
    // Modest rose-blush bandeau bath top + soft white trim & slender shoulder straps
    const bandeau = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.123, 0.118, 0.135, 18)),
      bathUnderwearMat,
    );
    bandeau.scale.set(1.09, 1, 0.8);
    bandeau.position.set(0, torsoHeight * 0.66, 0.004);
    const bandeauTrim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.123, 0.008, 8, 18)),
      bathTrimMat,
    );
    bandeauTrim.rotation.x = Math.PI / 2;
    bandeauTrim.scale.set(1.09, 0.8, 1);
    bandeauTrim.position.set(0, torsoHeight * 0.82, 0.004);
    torsoBathGroup.add(bandeau, bandeauTrim);
    for (const side of [-1, 1]) {
      const strap = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.018, 0.13, 0.095)),
        bathUnderwearMat,
      );
      strap.position.set(side * 0.075, torsoHeight * 0.89, 0.002);
      torsoBathGroup.add(strap);
    }
    const briefWaist = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.122, 0.011, 8, 18)),
      bathTrimMat,
    );
    briefWaist.rotation.x = Math.PI / 2;
    briefWaist.scale.set(1.04, 0.82, 1);
    briefWaist.position.set(0, 0.015, 0);
    torsoBathGroup.add(briefWaist);
  } else {
    // Boyfriend modest dark-navy bath/boxer waistband accent
    const boxerBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.134, 0.136, 0.045, 16)),
      bathTrimMat,
    );
    boxerBand.scale.set(1.05, 1, 0.8);
    boxerBand.position.set(0, 0.018, 0);
    torsoBathGroup.add(boxerBand);
  }

  // Front open coat inner layer (Hoodie for Boyfriend, crisp shirt/sweater lapel for Girlfriend)
  const frontPlacket = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(isGirl ? 0.068 : 0.095, torsoHeight * 0.86, 0.04)),
    innerMat,
  );
  frontPlacket.position.set(0, torsoHeight * 0.46, isGirl ? 0.082 : 0.102);
  torsoOuterGroup.add(frontPlacket);

  // Sculpted coat lapel collars / Boyfriend hoodie hood + golden crown emblem
  if (isGirl) {
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.18, 0.025)), coatMat);
      lapel.position.set(side * 0.056, torsoHeight * 0.76, 0.095);
      lapel.rotation.z = side * 0.24;
      torsoOuterGroup.add(lapel);
    }
    const btnGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 8));
    btnGeo.rotateX(Math.PI / 2);
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1]) {
        const btn = new THREE.Mesh(btnGeo, buttonMat);
        btn.position.set(side * 0.046, 0.1 + row * 0.095, 0.1);
        torsoOuterGroup.add(btn);
      }
    }
  } else {
    const hoodCollar = addWithOutline(
      torsoOuterGroup,
      trackGeo(new THREE.TorusGeometry(0.108, 0.036, 10, 18)),
      innerMat,
      1.05,
    );
    hoodCollar.rotation.x = Math.PI / 2 + 0.25;
    hoodCollar.position.set(0, torsoHeight - 0.01, -0.025);

    const hoodBack = addWithOutline(
      torsoOuterGroup,
      trackGeo(new THREE.SphereGeometry(0.095, 12, 10)),
      innerMat,
      1.05,
    );
    hoodBack.scale.set(1.15, 0.8, 0.65);
    hoodBack.position.set(0, torsoHeight - 0.055, -0.105);

    for (const side of [-1, 1]) {
      const ds = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6)), furTrimMat);
      ds.position.set(side * 0.028, torsoHeight - 0.12, 0.122);
      torsoOuterGroup.add(ds);
    }

    const crownEmblem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), goldMat);
    crownEmblem.scale.set(1.2, 0.85, 0.4);
    crownEmblem.position.set(0.072, torsoHeight * 0.66, 0.116);
    torsoOuterGroup.add(crownEmblem);
  }

  // Waist-pivoted lower coat & pleated skirt (smoothly folds over lap during sitting; hidden during bath!)
  const coatLowerPivot = new THREE.Group();
  coatLowerPivot.position.set(0, 0.02, 0);
  torso.add(coatLowerPivot);
  winterOnlyObjects.push(coatLowerPivot);

  if (isGirl) {
    // Cream-ivory winter coat lower flare (strictly bottom-to-top for outward normals!)
    const coatFlareGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.16, -0.23),
          new THREE.Vector2(0.165, -0.22),
          new THREE.Vector2(0.135, -0.09),
          new THREE.Vector2(0.105, 0.02),
        ],
        18,
      ),
    );
    const coatFlare = addWithOutline(coatLowerPivot, coatFlareGeo, coatMat, 1.03);
    coatFlare.scale.set(1.06, 1, 0.86);

    // Dark charcoal pleated mini-skirt peeking gracefully beneath the cream coat (exact reference board!)
    const skirtGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.172, -0.32),
          new THREE.Vector2(0.155, -0.27),
          new THREE.Vector2(0.115, -0.14),
        ],
        20,
      ),
    );
    const skirt = addWithOutline(coatLowerPivot, skirtGeo, innerMat, 1.028);
    skirt.scale.set(1.04, 1, 0.88);
  } else {
    // Boyfriend's tailored jacket hem + white ribbed inner hoodie edge
    const jacketHemGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.146, -0.15),
          new THREE.Vector2(0.142, -0.09),
          new THREE.Vector2(0.13, 0.02),
        ],
        16,
      ),
    );
    const jacketHem = addWithOutline(coatLowerPivot, jacketHemGeo, coatMat, 1.03);
    jacketHem.scale.set(1.06, 1, 0.8);

    const innerHem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.136, 0.14, 0.04, 16)),
      innerMat,
    );
    innerHem.scale.set(1.04, 1, 0.78);
    innerHem.position.y = -0.165;
    coatLowerPivot.add(innerHem);
  }

  // Closed hip seat cap inside lower coat so sitting NEVER exposes a hollow dark underside
  const hipCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(isGirl ? 0.132 : 0.138, 14, 10)),
    isGirl ? innerMat : pantsMat,
  );
  hipCap.scale.set(1.04, 0.42, 0.84);
  hipCap.position.set(0, -0.05, 0.01);
  coatLowerPivot.add(hipCap);

  // Cozy crimson knitted scarf (hidden during Bath Together)
  const scarfCollar = addWithOutline(
    torsoOuterGroup,
    trackGeo(new THREE.TorusGeometry(isGirl ? 0.096 : 0.104, isGirl ? 0.04 : 0.028, 12, 20)),
    scarfMat,
    1.045,
  );
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.set(0, torsoHeight + 0.015, 0.012);

  const scarfTailGeo = trackGeo(new THREE.BoxGeometry(isGirl ? 0.072 : 0.056, isGirl ? 0.27 : 0.16, 0.028));
  const scarfTail = addWithOutline(torsoOuterGroup, scarfTailGeo, scarfMat, 1.05);
  scarfTail.position.set(0.062, torsoHeight - (isGirl ? 0.125 : 0.08), isGirl ? 0.115 : 0.118);
  scarfTail.rotation.z = -0.12;
  if (!isGirl) {
    scarfTail.visible = false;
  }

  // Articulated 2-Segment Anime Arms (Upper Arm + Elbow Forearm Joint + Fur Cuff + Hand)
  const sleeveLen = isGirl ? 0.37 : 0.42;
  const upperArmLen = sleeveLen * 0.52;
  const forearmLen = sleeveLen - upperArmLen;

  const buildArm = (side: -1 | 1): { shoulder: THREE.Group; forearm: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isGirl ? 0.148 : 0.185), torsoHeight - 0.035, 0);
    torso.add(shoulder);

    const upperSleeveGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -upperArmLen),
          new THREE.Vector2(isGirl ? 0.039 : 0.045, -upperArmLen),
          new THREE.Vector2(isGirl ? 0.041 : 0.048, -upperArmLen * 0.45),
          new THREE.Vector2(isGirl ? 0.044 : 0.052, 0.0),
          new THREE.Vector2(0.01, 0.02),
        ],
        12,
      ),
    );
    const upperSleeveMesh = addWithOutline(shoulder, upperSleeveGeo, coatMat, 1.035);
    sleeveSwappableMeshes.push(upperSleeveMesh);

    const forearm = new THREE.Group();
    forearm.position.set(0, -upperArmLen, 0);
    shoulder.add(forearm);

    const elbowCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(isGirl ? 0.038 : 0.044, 10, 8)),
      coatMat,
    );
    forearm.add(elbowCap);
    sleeveSwappableMeshes.push(elbowCap);

    const lowerSleeveGeo = trackGeo(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.01, -forearmLen),
          new THREE.Vector2(isGirl ? 0.044 : 0.041, -forearmLen),
          new THREE.Vector2(isGirl ? 0.04 : 0.044, -forearmLen * 0.45),
          new THREE.Vector2(isGirl ? 0.038 : 0.044, 0.0),
          new THREE.Vector2(0.01, 0.01),
        ],
        12,
      ),
    );
    const lowerSleeveMesh = addWithOutline(forearm, lowerSleeveGeo, coatMat, 1.035);
    sleeveSwappableMeshes.push(lowerSleeveMesh);

    // Fur cuff on Girlfriend's cream winter coat (hidden during Bath Together)
    if (isGirl) {
      const cuff = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.043, 0.014, 8, 14)),
        furTrimMat,
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -forearmLen + 0.012;
      forearm.add(cuff);
      winterOnlyObjects.push(cuff);
    }

    // Soft sculpted anime hand
    const hand = addWithOutline(
      forearm,
      trackGeo(new THREE.SphereGeometry(0.035, 10, 10)),
      skinMat,
      1.06,
    );
    hand.position.y = -forearmLen - 0.024;
    hand.scale.set(0.86, 1.18, 0.72);

    return { shoulder, forearm };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);
  const leftArm = leftArmBuilt.shoulder;
  const rightArm = rightArmBuilt.shoulder;
  const leftForearm = leftArmBuilt.forearm;
  const rightForearm = rightArmBuilt.forearm;

  // Hot Cocoa / Coffee Mug Prop in Right Hand (attached to rightForearm so it follows elbow bends)
  const cocoaCup = new THREE.Group();
  cocoaCup.position.set(0, -(forearmLen + 0.03), 0.055);
  const cupBody = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.095, 12)),
    toon('#c83e4d'),
  );
  cocoaCup.add(cupBody);
  const creamTop = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.038, 10, 8)), furTrimMat);
  creamTop.position.y = 0.048;
  creamTop.scale.set(1, 0.55, 1);
  cocoaCup.add(creamTop);
  cocoaCup.visible = false;
  rightForearm.add(cocoaCup);

  // Wrapped Christmas Gift Box Prop in Right Hand
  const giftProp = new THREE.Group();
  giftProp.position.set(0, -(forearmLen + 0.04), 0.11);
  const giftBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.16, 0.18)), toon('#c93142'));
  const ribbonA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.17, 0.036)), goldMat);
  const ribbonB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.17, 0.19)), goldMat);
  giftProp.add(giftBox, ribbonA, ribbonB);
  giftProp.visible = false;
  rightForearm.add(giftProp);

  // Open Velvet Proposal Ring Box with Sparkling Diamond (Boyfriend Propose Prop!)
  const ringBoxProp = new THREE.Group();
  ringBoxProp.position.set(0, -(forearmLen + 0.045), 0.11);
  const velvetMat = toon('#9c1b33');
  const boxBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.055, 0.11)), velvetMat);
  const boxLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.025, 0.11)), velvetMat);
  boxLid.position.set(0, 0.068, -0.048);
  boxLid.rotation.x = -1.18;
  const ringBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.006, 8, 16)), goldMat);
  ringBand.position.set(0, 0.045, 0);
  const diamondMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#cceeff',
      emissiveIntensity: 1.5,
      roughness: 0.05,
      metalness: 0.25,
    }),
  );
  const diamond = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.02, 0)), diamondMat);
  diamond.position.set(0, 0.074, 0);
  ringBoxProp.add(boxBase, boxLid, ringBand, diamond);
  ringBoxProp.visible = false;
  rightForearm.add(ringBoxProp);

  // =========================================================================
  // SCULPTED ANIME HEAD, LAYERED FLOWING HAIR & CRIMSON RIBBON BOW
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, torsoHeight + 0.055, 0);
  torso.add(head);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.044, 0.085, 10)), skinMat);
  neck.position.y = 0.015;
  head.add(neck);

  // Sculpted anime head with crisp 1024x1024 face UV alignment
  const headGeo = trackGeo(new THREE.SphereGeometry(headRadius, 28, 24));
  const headMesh = addWithOutline(head, headGeo, faceMat, 1.035);
  headMesh.position.y = headRadius + 0.025;
  headMesh.rotation.y = -Math.PI / 2;
  headMesh.scale.set(0.94, 1.02, 0.93);

  // Orbiting 3D Golden Dizzy Stars Halo (visible when hit by a snowball — chakkar!)
  const dizzyHalo = new THREE.Group();
  dizzyHalo.position.set(0, headRadius * 2 + 0.22, 0);
  const dizzyStarMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#ffe44d' }),
  );
  const dizzyRingMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#fff3a1', transparent: true, opacity: 0.85 }),
  );
  const dizzyRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.27, 0.016, 8, 24)),
    dizzyRingMat,
  );
  dizzyRing.rotation.x = Math.PI / 2;
  dizzyHalo.add(dizzyRing);
  const dizzyStarGeo = trackGeo(new THREE.OctahedronGeometry(0.056, 0));
  for (let s = 0; s < 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const star = new THREE.Mesh(dizzyStarGeo, dizzyStarMat);
    star.position.set(Math.cos(a) * 0.27, Math.sin(a * 2) * 0.03, Math.sin(a) * 0.27);
    dizzyHalo.add(star);
  }
  dizzyHalo.visible = false;
  head.add(dizzyHalo);

  // Soft sculpted anime hair crown (cleanly above eyebrows so eyes & expressions are 100% visible!)
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(headRadius * 1.07, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
  );
  const hairCap = addWithOutline(head, hairCapGeo, hairMat, 1.038);
  hairCap.position.set(0, headRadius + 0.045, -0.018);
  hairCap.rotation.x = -0.34;

  // Glossy anime angel-ring hair specular highlight arc
  const hairHalo = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(headRadius * 0.96, 0.011, 6, 20, Math.PI * 0.72)),
    hairHighlightMat,
  );
  hairHalo.rotation.x = Math.PI / 2 - 0.25;
  hairHalo.rotation.z = Math.PI * 0.14;
  hairHalo.position.set(0, headRadius * 1.56, 0.02);
  head.add(hairHalo);

  // Helper to build organic curved anime hair strands via TubeGeometry with tapered tip
  const addCurvedHairLock = (
    parent: THREE.Object3D,
    pts: Array<[number, number, number]>,
    radius: number,
    withOutline = true,
  ) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const geo = trackGeo(new THREE.TubeGeometry(curve, 12, radius, 8, false));
    // Taper vertices smoothly along curve length so hair locks end in crisp anime points!
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const radialSegs = 8;
    const tubSegs = 12;
    for (let i = 0; i <= tubSegs; i++) {
      const t = i / tubSegs;
      const center = curve.getPointAt(t);
      // Full near root/mid, tapers to sharp anime tip at end
      const taper = t < 0.2 ? 0.78 + t * 1.1 : Math.max(0.08, 1.0 - Math.pow((t - 0.2) / 0.8, 1.55));
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        const vx = posAttr.getX(idx);
        const vy = posAttr.getY(idx);
        const vz = posAttr.getZ(idx);
        posAttr.setXYZ(
          idx,
          center.x + (vx - center.x) * taper,
          center.y + (vy - center.y) * taper,
          center.z + (vz - center.z) * taper,
        );
      }
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
    return addWithOutline(parent, geo, hairMat, withOutline ? 1.05 : 1.0);
  };

  // Wispy curved anime front bangs framing forehead cleanly above the eyes!
  const bangSpecs: Array<Array<[number, number, number]>> = isGirl
    ? [
        [[-0.084, headRadius * 1.72, 0.095], [-0.098, headRadius * 1.44, 0.142], [-0.086, headRadius * 1.18, 0.148]],
        [[-0.032, headRadius * 1.76, 0.11], [-0.036, headRadius * 1.48, 0.156], [-0.022, headRadius * 1.24, 0.156]],
        [[0.028, headRadius * 1.76, 0.11], [0.034, headRadius * 1.48, 0.156], [0.02, headRadius * 1.24, 0.156]],
        [[0.084, headRadius * 1.72, 0.095], [0.098, headRadius * 1.44, 0.142], [0.086, headRadius * 1.18, 0.148]],
      ]
    : [
        [[-0.086, headRadius * 1.74, 0.082], [-0.102, headRadius * 1.46, 0.138], [-0.082, headRadius * 1.22, 0.146]],
        [[-0.034, headRadius * 1.78, 0.098], [-0.038, headRadius * 1.5, 0.154], [-0.015, headRadius * 1.26, 0.154]],
        [[0.026, headRadius * 1.78, 0.098], [0.036, headRadius * 1.52, 0.154], [0.048, headRadius * 1.26, 0.148]],
        [[0.086, headRadius * 1.72, 0.082], [0.102, headRadius * 1.46, 0.138], [0.084, headRadius * 1.22, 0.144]],
      ];

  for (const pts of bangSpecs) {
    addCurvedHairLock(head, pts, isGirl ? 0.025 : 0.026, false);
  }

  let hairBack: THREE.Group | null = null;

  if (isGirl) {
    // Cheek-framing curved anime side locks flowing past shoulders
    for (const side of [-1, 1]) {
      addCurvedHairLock(
        head,
        [
          [side * 0.125, headRadius * 1.48, 0.04],
          [side * 0.152, headRadius * 0.92, 0.085],
          [side * 0.135, headRadius * 0.25, 0.095],
          [side * 0.115, -0.14, 0.075],
        ],
        0.036,
      );
    }

    // Long flowing chestnut-brown anime back hair (7 layered flowing locks swaying with breeze!)
    hairBack = new THREE.Group();
    hairBack.position.set(0, headRadius * 1.25, -headRadius * 0.58);
    head.add(hairBack);

    const backAngles = [-0.125, -0.084, -0.042, 0, 0.042, 0.084, 0.125];
    backAngles.forEach((bx, idx) => {
      const lenMul = 1.0 - Math.abs(idx - 3) * 0.07;
      const spread = bx * 1.45;
      addCurvedHairLock(
        hairBack!,
        [
          [bx, 0.02, 0.0],
          [bx * 1.15, -0.16 * lenMul, -0.055],
          [spread, -0.35 * lenMul, -0.075],
          [spread * 1.08, -0.52 * lenMul, -0.045],
        ],
        idx === 3 ? 0.058 : 0.048,
      );
    });

    // Iconic Large Crimson Satin Ribbon Bow + Flowing Twin Ribbon Tails (EXACT match to Reference Board!)
    const ribbonGroup = new THREE.Group();
    ribbonGroup.position.set(0, -0.03, -0.095);
    hairBack.add(ribbonGroup);

    const bowKnot = addWithOutline(
      ribbonGroup,
      trackGeo(new THREE.SphereGeometry(0.028, 10, 8)),
      ribbonMat,
      1.06,
    );
    bowKnot.scale.set(1.1, 0.85, 0.85);

    // Sculpted left & right satin bow loops
    for (const side of [-1, 1]) {
      const loop = addWithOutline(
        ribbonGroup,
        trackGeo(new THREE.SphereGeometry(0.055, 12, 10)),
        ribbonMat,
        1.05,
      );
      loop.scale.set(1.45, 0.72, 0.42);
      loop.position.set(side * 0.068, 0.01, -0.008);
      loop.rotation.z = side * 0.22;
      loop.rotation.y = -side * 0.25;

      // Flowing twin satin ribbon tails draping down her chestnut hair!
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.015, -0.01, -0.01),
        new THREE.Vector3(side * 0.055, -0.11, -0.032),
        new THREE.Vector3(side * 0.088, -0.24, -0.024),
      ]);
      const tailGeo = trackGeo(new THREE.TubeGeometry(tailCurve, 10, 0.018, 6, false));
      const tailMesh = addWithOutline(ribbonGroup, tailGeo, ribbonMat, 1.05);
      tailMesh.scale.set(1.25, 1, 0.35);
    }
  } else {
    // Boyfriend's messy spiky anime crown & nape hair tufts (matching reference board!)
    for (const side of [-1, 1]) {
      addCurvedHairLock(
        head,
        [
          [side * 0.13, headRadius * 1.4, 0.02],
          [side * 0.148, headRadius * 0.95, 0.05],
          [side * 0.125, headRadius * 0.52, 0.03],
        ],
        0.03,
      );
    }

    // Playful crown anime ahoge & layered back spikes
    const spikeCoords: Array<Array<[number, number, number]>> = [
      [[0.0, headRadius * 2.02, 0.0], [0.035, headRadius * 2.26, -0.02], [0.09, headRadius * 2.16, -0.05]],
      [[-0.08, headRadius * 1.88, -0.05], [-0.14, headRadius * 1.98, -0.11], [-0.17, headRadius * 1.76, -0.14]],
      [[0.08, headRadius * 1.88, -0.05], [0.14, headRadius * 1.98, -0.11], [0.17, headRadius * 1.76, -0.14]],
      [[-0.09, headRadius * 1.15, -0.11], [-0.11, headRadius * 0.72, -0.15], [-0.08, headRadius * 0.42, -0.12]],
      [[0.0, headRadius * 1.18, -0.12], [0.0, headRadius * 0.7, -0.16], [0.0, headRadius * 0.38, -0.12]],
      [[0.09, headRadius * 1.15, -0.11], [0.11, headRadius * 0.72, -0.15], [0.08, headRadius * 0.42, -0.12]],
    ];
    for (const pts of spikeCoords) {
      addCurvedHairLock(head, pts, 0.032, false);
    }
  }

  let gaitPhase = 0;
  let heldItem: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box' = 'none';
  let prevState: AnimationState = 'idle';
  let landingSquash = 0;

  const updateAnimation = (
    state: AnimationState,
    dt: number,
    elapsed: number,
    horizontalSpeed: number,
    verticalVelocity: number,
    airHeight = 0,
  ) => {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    if (prevState === 'jump' && state !== 'jump') {
      landingSquash = 1;
    }
    prevState = state;
    landingSquash = damp(landingSquash, 0, 12, safeDt);

    const squashY = 1 - landingSquash * 0.09;
    const invSquash = 1 / Math.sqrt(squashY);
    root.scale.set(invSquash, squashY, invSquash);

    let targetPelvisY = hipHeight;
    let targetPelvisXRot = 0;
    let targetPelvisYRot = 0;
    let targetPelvisZRot = 0;
    let targetTorsoX = 0;
    let targetTorsoY = 0;
    let targetTorsoZ = 0;
    let targetHeadX = 0;
    let targetHeadY = Math.sin(elapsed * 0.9) * 0.05;
    let targetHeadZ = 0;
    let targetLLegX = 0;
    let targetRLegX = 0;
    let targetLLegZ = 0;
    let targetRLegZ = 0;
    let targetLKneeX = 0;
    let targetRKneeX = 0;
    let targetLArmX = 0;
    let targetRArmX = 0;
    // NOTE: leftArm sits at -X (negative Z swings OUTWARD left); rightArm sits at +X (positive Z swings OUTWARD right)
    let targetLArmZ = -0.08;
    let targetRArmZ = 0.08;
    let targetLElbowX = 0;
    let targetLElbowZ = 0;
    let targetRElbowX = 0;
    let targetRElbowZ = 0;
    let targetCoatRotX = 0;
    let targetCoatPosY = 0.02;
    let targetCoatPosZ = 0;
    let targetCoatScaleY = 1;

    const holdingSomething = heldItem !== 'none';

    if (state === 'walk' || state === 'run') {
      const isRun = state === 'run';
      const strideRate = Math.max(horizontalSpeed * (isRun ? 1.55 : 1.95), isRun ? 7.5 : 4.2);
      gaitPhase += strideRate * safeDt;

      const swing = Math.sin(gaitPhase);
      const legAmp = isRun ? 0.72 : 0.44;
      const armAmp = isRun ? 0.65 : 0.36;

      targetLLegX = swing * legAmp;
      targetRLegX = -swing * legAmp;
      targetLKneeX = Math.max(0, -swing) * (isRun ? 0.78 : 0.36);
      targetRKneeX = Math.max(0, swing) * (isRun ? 0.78 : 0.36);

      targetLArmX = -swing * armAmp;
      targetRArmX = holdingSomething ? -0.85 : swing * armAmp;
      targetTorsoX = isRun ? 0.14 : 0.05;
      targetPelvisY = hipHeight + Math.abs(Math.cos(gaitPhase)) * (isRun ? 0.055 : 0.025);
      targetHeadY = 0;
    } else if (state === 'skate') {
      // Realistic ice-skating carving stride: deep support knee bend, diagonal push-off leg, lateral edge lean!
      gaitPhase += Math.max(horizontalSpeed * 0.78, 1.7) * safeDt;
      const push = Math.sin(gaitPhase);
      const leftPush = Math.max(0, push);
      const rightPush = Math.max(0, -push);

      targetPelvisY = hipHeight - 0.095 + Math.abs(Math.cos(gaitPhase)) * 0.032;
      targetPelvisZRot = -push * 0.14;
      targetTorsoX = 0.24;
      targetTorsoZ = -push * 0.16;
      targetTorsoY = push * 0.14;

      // Support leg bends forward deeply; push leg extends backward AND outward on edge
      targetLLegX = -0.34 + leftPush * 0.85;
      targetRLegX = -0.34 + rightPush * 0.85;
      targetLLegZ = -leftPush * 0.32;
      targetRLegZ = rightPush * 0.32;
      targetLKneeX = 0.52 - leftPush * 0.28;
      targetRKneeX = 0.52 - rightPush * 0.28;

      // Balanced counter-swinging skater arms
      targetLArmX = -0.38 - push * 0.48;
      targetRArmX = holdingSomething ? -0.82 : -0.38 + push * 0.48;
      targetLArmZ = -0.34 - rightPush * 0.22;
      targetRArmZ = 0.34 + leftPush * 0.22;
      targetHeadY = -push * 0.12;
      targetHeadZ = push * 0.08;
    } else if (state === 'skate_romance') {
      // Realistic Pairs Figure Skating: carving lean into curve, inner hands linked cleanly, graceful arabesque free leg!
      const glide = Math.sin(elapsed * 1.9);
      const spiralPhase = Math.max(0, Math.sin(elapsed * 0.95));
      targetPelvisY = hipHeight - 0.08 + Math.abs(glide) * 0.03;
      targetPelvisZRot = (isGirl ? -0.13 : -0.1) + glide * 0.07;
      targetTorsoX = 0.2;
      targetTorsoZ = (isGirl ? -0.14 : -0.1) + glide * 0.08;

      // Gliding knee bent, trailing skate extends gracefully behind in figure-skating spiral!
      targetLLegX = -0.32 + Math.max(0, glide) * 0.45;
      targetRLegX = 0.48 + spiralPhase * 0.42;
      targetLLegZ = -0.08;
      targetRLegZ = 0.18 + spiralPhase * 0.16;
      targetLKneeX = 0.5;
      targetRKneeX = 0.22;

      if (isGirl) {
        // Girlfriend on inner/right side: left arm (-X) reaches OUTWARD left to Boyfriend; right arm (+X) sweeps gracefully out!
        targetLArmX = -0.52;
        targetLArmZ = -0.44;
        targetRArmX = -0.45 + glide * 0.18;
        targetRArmZ = 0.92 + spiralPhase * 0.25;
        targetHeadY = -0.18;
      } else {
        // Boyfriend on outer/left side: right arm (+X) reaches OUTWARD right to Girlfriend; left arm (-X) sweeps out!
        targetRArmX = -0.52;
        targetRArmZ = 0.44;
        targetLArmX = -0.45 - glide * 0.18;
        targetLArmZ = -0.82 - spiralPhase * 0.2;
        targetHeadY = 0.18;
      }
      targetHeadZ = glide * 0.08;
    } else if (state === 'jump') {
      const rising = verticalVelocity > 0;
      targetLLegX = rising ? -0.35 : -0.15;
      targetRLegX = rising ? 0.22 : 0.15;
      targetLKneeX = 0.55;
      targetRKneeX = 0.35;
      targetLArmX = -0.55;
      targetRArmX = holdingSomething ? -0.88 : -0.55;
      targetLArmZ = -0.35;
      targetRArmZ = 0.35;
      targetTorsoX = 0.08;
    } else if (state === 'sit') {
      // Clean seated posture with zero dark hollow skirt hole or seat clipping!
      targetPelvisY = isGirl ? 0.49 : 0.51;
      targetLLegX = -1.48;
      targetRLegX = -1.48;
      targetLKneeX = 1.44;
      targetRKneeX = 1.44;
      targetTorsoX = -0.02;
      targetLArmX = -0.34;
      targetRArmX = holdingSomething ? -0.92 : -0.34;
      targetLArmZ = -0.1;
      targetRArmZ = 0.1;
      targetHeadY = Math.sin(elapsed * 0.7) * 0.12;
      // Gently fold lower coat & skirt flat along upper hips (NO -1.44 hollow cone flip!)
      targetCoatRotX = -0.32;
      targetCoatPosY = 0.06;
      targetCoatPosZ = 0.03;
      targetCoatScaleY = 0.44;
    } else if (state === 'lie') {
      targetPelvisY = 0.18;
      targetPelvisXRot = -Math.PI / 2;
      targetLLegX = 0.08;
      targetRLegX = -0.04;
      targetLKneeX = 0.12;
      targetRKneeX = 0.08;
      targetLArmZ = -0.22;
      targetRArmZ = 0.22;
      targetLArmX = -0.18;
      targetRArmX = -0.18;
      targetHeadX = 0.22;
      targetHeadY = Math.sin(elapsed * 0.45) * 0.1;
    } else if (state === 'sleep_chest_cuddle') {
      // Classic "Head on Chest": Boyfriend lies warm on his back with arm around her; Girlfriend curls snugly with head on his chest!
      const breath = Math.sin(elapsed * 1.4) * 0.012;
      targetPelvisY = 0.18 + breath;
      targetPelvisXRot = -Math.PI / 2;
      if (!isGirl) {
        targetPelvisYRot = -0.16;
        targetTorsoZ = -0.06;
        targetHeadX = 0.24;
        targetHeadY = -0.34;
        targetHeadZ = -0.14;
        // Left arm (-X = Girlfriend's side) wraps lovingly over her shoulder
        targetLArmX = -0.62;
        targetLArmZ = -0.82;
        targetLElbowX = -0.68;
        // Right arm rests relaxed at side
        targetRArmX = -0.28;
        targetRArmZ = 0.24;
        targetRElbowX = -0.35;
        targetLLegX = 0.06;
        targetRLegX = -0.04;
        targetLKneeX = 0.14;
        targetRKneeX = 0.1;
      } else {
        targetPelvisYRot = 0.78;
        targetTorsoZ = -0.18;
        targetTorsoX = 0.1;
        targetHeadX = 0.16;
        targetHeadY = 0.28;
        targetHeadZ = -0.22;
        // Right arm drapes affectionately over his chest
        targetRArmX = -1.18;
        targetRArmZ = -0.34;
        targetRElbowX = -0.78;
        targetLArmX = -0.58;
        targetLArmZ = -0.12;
        targetLElbowX = -0.65;
        targetLLegX = -0.36;
        targetRLegX = -0.24;
        targetLKneeX = 0.52;
        targetRKneeX = 0.38;
      }
    } else if (state === 'sleep_spooning') {
      // Warm Spooning: both curled softly on the same side with Boyfriend embracing Girlfriend from behind!
      const breath = Math.sin(elapsed * 1.35) * 0.012;
      targetPelvisY = 0.19 + breath;
      targetPelvisXRot = -Math.PI / 2;
      targetPelvisYRot = -0.96;
      if (!isGirl) {
        targetTorsoX = 0.12;
        targetHeadX = 0.22;
        targetHeadY = -0.14;
        // Right (top) arm reaches lovingly around her waist
        targetRArmX = -1.24;
        targetRArmZ = -0.28;
        targetRElbowX = -0.78;
        targetLArmX = -0.85;
        targetLArmZ = -0.18;
        targetLElbowX = -0.55;
        targetLLegX = -0.44;
        targetRLegX = -0.4;
        targetLKneeX = 0.7;
        targetRKneeX = 0.66;
      } else {
        targetTorsoX = 0.16;
        targetHeadX = 0.2;
        targetHeadY = 0.1;
        // Cozy tucked arms against chest/his hand
        targetLArmX = -0.88;
        targetLArmZ = 0.16;
        targetLElbowX = -0.92;
        targetRArmX = -0.98;
        targetRArmZ = -0.18;
        targetRElbowX = -0.86;
        targetLLegX = -0.54;
        targetRLegX = -0.48;
        targetLKneeX = 0.85;
        targetRKneeX = 0.78;
      }
    } else if (state === 'sleep_face_to_face') {
      // Face-to-Face: rolled toward each other with foreheads nearly touching and hands reaching softly!
      const breath = Math.sin(elapsed * 1.45) * 0.012;
      targetPelvisY = 0.19 + breath;
      targetPelvisXRot = -Math.PI / 2;
      targetPelvisYRot = isGirl ? 1.04 : -1.04;
      targetTorsoX = 0.12;
      targetHeadX = 0.18;
      targetHeadY = isGirl ? 0.12 : -0.12;
      if (!isGirl) {
        targetRArmX = -1.16;
        targetRArmZ = -0.22;
        targetRElbowX = -0.72;
        targetLArmX = -0.78;
        targetLArmZ = -0.14;
        targetLElbowX = -0.68;
      } else {
        targetLArmX = -1.16;
        targetLArmZ = 0.22;
        targetLElbowX = -0.72;
        targetRArmX = -0.78;
        targetRArmZ = 0.14;
        targetRElbowX = -0.68;
      }
      targetLLegX = -0.34;
      targetRLegX = -0.28;
      targetLKneeX = 0.56;
      targetRKneeX = 0.48;
    } else if (state === 'sleep_arm_pillow') {
      // Arm Pillow: Boyfriend stretches left arm out softly while Girlfriend rests her head peacefully on his shoulder/arm!
      const breath = Math.sin(elapsed * 1.3) * 0.012;
      targetPelvisY = 0.18 + breath;
      targetPelvisXRot = -Math.PI / 2;
      if (!isGirl) {
        targetPelvisYRot = -0.1;
        targetHeadX = 0.22;
        targetHeadY = -0.28;
        targetLArmX = -0.18;
        targetLArmZ = -1.42;
        targetLElbowX = -0.45;
        targetRArmX = -0.62;
        targetRArmZ = -0.18;
        targetRElbowX = -0.72;
        targetLLegX = 0.04;
        targetRLegX = -0.06;
        targetLKneeX = 0.14;
        targetRKneeX = 0.1;
      } else {
        targetPelvisYRot = 0.48;
        targetTorsoZ = -0.12;
        targetHeadX = 0.2;
        targetHeadY = 0.34;
        targetHeadZ = -0.16;
        targetRArmX = -0.96;
        targetRArmZ = -0.32;
        targetRElbowX = -0.72;
        targetLArmX = -0.42;
        targetLArmZ = -0.2;
        targetLLegX = -0.22;
        targetRLegX = -0.12;
        targetLKneeX = 0.36;
        targetRKneeX = 0.22;
      }
    } else if (state === 'sleep_cozy_hug') {
      // Cozy Bed Hug: tightly cuddled face-in-chest full-body blanket hug!
      const breath = Math.sin(elapsed * 1.5) * 0.014;
      targetPelvisY = 0.19 + breath;
      targetPelvisXRot = -Math.PI / 2;
      targetPelvisYRot = isGirl ? 0.88 : -0.84;
      targetTorsoX = 0.16;
      targetHeadX = isGirl ? 0.24 : 0.18;
      targetHeadY = isGirl ? 0.18 : -0.18;
      targetLArmX = -1.32;
      targetRArmX = -1.32;
      targetLArmZ = 0.28;
      targetRArmZ = -0.28;
      targetLElbowX = -0.82;
      targetRElbowX = -0.82;
      targetLLegX = -0.4;
      targetRLegX = -0.24;
      targetLKneeX = 0.62;
      targetRKneeX = 0.42;
    } else if (state === 'back_hug') {
      // Romantic Back Hug: back partner wraps both arms tightly around waist/shoulders; front partner leans back smiling!
      const sway = Math.sin(elapsed * 1.8) * 0.05;
      targetPelvisY = hipHeight - 0.01 + Math.abs(sway) * 0.12;
      targetTorsoZ = sway;
      if (!isGirl) {
        // Boyfriend hugging warmly from behind (or initiator)
        targetTorsoX = 0.12;
        targetLArmX = -1.22;
        targetRArmX = -1.22;
        targetLArmZ = 0.24;
        targetRArmZ = -0.24;
        targetLElbowX = -0.68;
        targetRElbowX = -0.68;
        targetHeadX = 0.14;
        targetHeadY = 0.24;
        targetHeadZ = -0.16;
      } else {
        // Girlfriend leaning softly back into embrace holding his hands!
        targetTorsoX = -0.06;
        targetLArmX = -0.82;
        targetRArmX = -0.82;
        targetLArmZ = 0.22;
        targetRArmZ = -0.22;
        targetLElbowX = -0.78;
        targetRElbowX = -0.78;
        targetHeadX = -0.1;
        targetHeadY = -0.28;
        targetHeadZ = 0.14;
      }
    } else if (state === 'cheek_kiss') {
      // Sweet Cheek Kiss: one leans in affectionately toward partner's cheek while partner blushes with hands to cheeks!
      const pulse = Math.sin(elapsed * 2.1) * 0.015;
      targetPelvisY = hipHeight + pulse;
      if (!isGirl) {
        targetTorsoX = 0.18;
        targetTorsoY = 0.16;
        targetHeadX = 0.12;
        targetHeadY = 0.18;
        targetHeadZ = -0.12;
        targetLArmX = -1.05;
        targetRArmX = -1.15;
        targetLArmZ = 0.2;
        targetRArmZ = -0.18;
        targetLElbowX = -0.5;
        targetRElbowX = -0.55;
      } else {
        targetTorsoX = -0.04;
        targetTorsoZ = 0.08;
        targetHeadY = -0.22;
        targetHeadZ = 0.14;
        targetLArmX = -1.65;
        targetRArmX = -1.65;
        targetLArmZ = 0.24;
        targetRArmZ = -0.24;
        targetLElbowX = -0.65;
        targetRElbowX = -0.65;
      }
    } else if (state === 'hand_kiss') {
      // Chivalrous Parisian Hand Kiss: Boyfriend bows gracefully holding her hand up to kiss it; Girlfriend extends hand shyly!
      const breath = Math.sin(elapsed * 1.8) * 0.012;
      if (!isGirl) {
        targetPelvisY = hipHeight - 0.08 + breath;
        targetTorsoX = 0.44;
        targetHeadX = 0.34;
        targetRArmX = -1.35;
        targetRArmZ = -0.16;
        targetRElbowX = -0.62;
        targetLArmX = 0.24;
        targetLArmZ = -0.32;
        targetLElbowX = -0.55;
        targetLLegX = -0.22;
        targetRLegX = 0.18;
        targetLKneeX = 0.28;
      } else {
        targetPelvisY = hipHeight + breath;
        targetTorsoX = -0.04;
        targetTorsoZ = 0.06;
        targetHeadX = 0.14;
        targetHeadZ = 0.12;
        targetRArmX = -0.96;
        targetRArmZ = -0.06;
        targetRElbowX = -0.24;
        targetLArmX = -1.52;
        targetLArmZ = 0.24;
        targetLElbowX = -0.7;
      }
    } else if (state === 'piggyback_carry') {
      // Carrier leans slightly forward with arms bent back supporting partner's legs; walks smoothly!
      if (horizontalSpeed > 0.15) {
        gaitPhase += Math.max(horizontalSpeed * 1.8, 3.8) * safeDt;
        const swing = Math.sin(gaitPhase);
        targetLLegX = swing * 0.36;
        targetRLegX = -swing * 0.36;
        targetLKneeX = Math.max(0, -swing) * 0.34;
        targetRKneeX = Math.max(0, swing) * 0.34;
        targetPelvisY = hipHeight - 0.03 + Math.abs(Math.cos(gaitPhase)) * 0.025;
      } else {
        targetPelvisY = hipHeight - 0.03 + Math.sin(elapsed * 2.0) * 0.012;
      }
      targetTorsoX = 0.18;
      targetLArmX = 0.56;
      targetRArmX = 0.56;
      targetLArmZ = -0.24;
      targetRArmZ = 0.24;
      targetLElbowX = -0.85;
      targetRElbowX = -0.85;
      targetHeadX = -0.14;
    } else if (state === 'piggyback_ride') {
      // Rider wraps arms happily around carrier's shoulders and legs snugly around carrier's waist!
      const bounce = horizontalSpeed > 0.15 ? Math.abs(Math.cos(elapsed * 7.5)) * 0.03 : Math.sin(elapsed * 2.0) * 0.012;
      targetPelvisY = hipHeight + bounce;
      targetTorsoX = 0.16;
      targetLArmX = -1.48;
      targetRArmX = -1.48;
      targetLArmZ = 0.26;
      targetRArmZ = -0.26;
      targetLElbowX = -0.78;
      targetRElbowX = -0.78;
      targetLLegX = -1.12;
      targetRLegX = -1.12;
      targetLLegZ = -0.34;
      targetRLegZ = 0.34;
      targetLKneeX = 1.18;
      targetRKneeX = 1.18;
      targetHeadX = -0.06;
      targetHeadZ = Math.sin(elapsed * 2.4) * 0.08;
      targetCoatRotX = -0.28;
      targetCoatPosY = 0.05;
      targetCoatScaleY = 0.55;
    } else if (state === 'pinky_promise') {
      // Sweet Pinky Promise: both reach right hands forward & up, gently bobbing locked pinkies!
      const bob = Math.sin(elapsed * 4.2) * 0.08;
      targetPelvisY = hipHeight + Math.abs(bob) * 0.12;
      targetTorsoX = 0.08;
      targetRArmX = -1.28 + bob;
      targetRArmZ = -0.12;
      targetRElbowX = -0.45;
      targetLArmX = -0.28;
      targetLArmZ = -0.14;
      targetHeadZ = isGirl ? 0.12 : -0.1;
      targetHeadX = 0.04;
    } else if (state === 'whisper_love') {
      // Whisper Sweet Nothings: leaning warmly close to partner's ear while partner giggles shyly!
      const sway = Math.sin(elapsed * 2.0) * 0.04;
      targetPelvisY = hipHeight + Math.abs(sway) * 0.1;
      if (!isGirl) {
        targetTorsoX = 0.16;
        targetTorsoZ = -0.14 + sway;
        targetHeadY = 0.26;
        targetHeadZ = -0.14;
        targetRArmX = -1.42;
        targetRArmZ = -0.18;
        targetRElbowX = -0.82;
        targetLArmX = -0.92;
        targetLArmZ = 0.22;
      } else {
        targetTorsoZ = 0.12 + sway;
        targetHeadY = -0.22;
        targetHeadZ = 0.18;
        targetLArmX = -1.48;
        targetRArmX = -1.48;
        targetLArmZ = 0.24;
        targetRArmZ = -0.24;
        targetLElbowX = -0.72;
        targetRElbowX = -0.72;
      }
    } else if (state === 'wave') {
      targetPelvisY = hipHeight + Math.sin(elapsed * 2.4) * 0.015;
      targetRArmX = -2.35;
      targetRArmZ = 0.38 + Math.sin(elapsed * 10) * 0.32;
      targetLArmZ = -0.12;
      targetHeadY = Math.sin(elapsed * 2.2) * 0.1;
      targetHeadZ = -0.06;
    } else if (state === 'happy_cheer') {
      const bounce = Math.abs(Math.sin(elapsed * 6.5));
      targetPelvisY = hipHeight + bounce * 0.09;
      targetLArmX = -2.55;
      targetRArmX = -2.55;
      targetLArmZ = -0.42 - Math.sin(elapsed * 8) * 0.22;
      targetRArmZ = 0.42 + Math.sin(elapsed * 8) * 0.22;
      targetLLegX = Math.sin(elapsed * 6.5) * 0.18;
      targetRLegX = -Math.sin(elapsed * 6.5) * 0.18;
      targetTorsoZ = Math.sin(elapsed * 4) * 0.08;
      targetHeadX = -0.1;
    } else if (state === 'shy_pose') {
      const sway = Math.sin(elapsed * 2.4);
      targetPelvisY = hipHeight - 0.015;
      targetTorsoX = 0.06;
      targetTorsoZ = sway * 0.06;
      targetLArmX = -1.15;
      targetRArmX = -1.15;
      targetLArmZ = 0.24;
      targetRArmZ = -0.24;
      targetHeadX = 0.14;
      targetHeadY = sway * 0.14;
      targetHeadZ = 0.12;
    } else if (state === 'shocked_pose') {
      const jitter = Math.sin(elapsed * 22) * 0.03;
      targetPelvisY = hipHeight + 0.02;
      targetTorsoX = -0.14;
      targetTorsoZ = jitter;
      targetLArmX = -2.1;
      targetRArmX = -2.1;
      targetLArmZ = 0.14;
      targetRArmZ = -0.14;
      targetHeadX = -0.12;
      targetHeadY = jitter * 1.5;
    } else if (state === 'kiss') {
      const pulse = Math.sin(elapsed * 2.2) * 0.02;
      targetPelvisY = hipHeight - 0.01 + pulse;
      targetTorsoX = 0.16;
      targetHeadX = isGirl ? -0.12 : 0.1;
      targetHeadZ = isGirl ? 0.14 : -0.14;
      targetHeadY = 0;
      targetLArmX = -1.05;
      targetRArmX = -1.05;
      targetLArmZ = 0.2;
      targetRArmZ = -0.2;
    } else if (state === 'hug') {
      // Warm romantic embrace: arms wrapped snugly around partner's waist/shoulders + soft gentle sway!
      const sway = Math.sin(elapsed * 1.9);
      targetPelvisY = hipHeight - 0.01 + Math.abs(sway) * 0.014;
      targetTorsoX = 0.12;
      targetTorsoZ = sway * 0.07;
      targetLArmX = -1.32;
      targetRArmX = -1.32;
      targetLArmZ = 0.34;
      targetRArmZ = -0.34;
      targetHeadX = isGirl ? -0.06 : 0.1;
      targetHeadY = isGirl ? 0.22 : -0.22;
      targetHeadZ = isGirl ? 0.18 : -0.14;
    } else if (state === 'forehead_kiss') {
      // Boyfriend leans tenderly forward to kiss Girlfriend's forehead while she blushes softly!
      const breath = Math.sin(elapsed * 2.0) * 0.015;
      if (!isGirl) {
        targetPelvisY = hipHeight + breath;
        targetTorsoX = 0.22;
        targetHeadX = 0.24;
        targetHeadY = 0;
        targetLArmX = -1.18;
        targetRArmX = -1.18;
        targetLArmZ = 0.22;
        targetRArmZ = -0.22;
      } else {
        targetPelvisY = hipHeight - 0.02 + breath;
        targetTorsoX = -0.05;
        targetHeadX = -0.22;
        targetHeadZ = 0.08;
        targetLArmX = -1.1;
        targetRArmX = -1.1;
        targetLArmZ = 0.28;
        targetRArmZ = -0.28;
      }
    } else if (
      state === 'dance' ||
      state === 'ballroom_twirl' ||
      state === 'ballroom_tango' ||
      state === 'romantic_dip'
    ) {
      // Motion-Captured Keyframe Romantic Ballroom Choreography (23 articulated joints incl. curved elbows!)
      const seqId: BallroomSequenceId =
        state === 'ballroom_twirl'
          ? 'ballroom_twirl'
          : state === 'ballroom_tango'
            ? 'ballroom_tango'
            : state === 'romantic_dip'
              ? 'ballroom_dip'
              : 'ballroom_waltz';
      const pose = sampleBallroomPose(seqId, elapsed, role);
      targetPelvisY = hipHeight + pose.pelvisYOffset;
      targetPelvisXRot = pose.pelvisRotX;
      targetPelvisZRot = pose.pelvisRotZ;
      targetTorsoX = pose.torsoX;
      targetTorsoY = pose.torsoY;
      targetTorsoZ = pose.torsoZ;
      targetHeadX = pose.headX;
      targetHeadY = pose.headY;
      targetHeadZ = pose.headZ;
      targetLArmX = pose.lArmX;
      targetLArmZ = pose.lArmZ;
      targetLElbowX = pose.lElbowX;
      targetLElbowZ = pose.lElbowZ;
      targetRArmX = pose.rArmX;
      targetRArmZ = pose.rArmZ;
      targetRElbowX = pose.rElbowX;
      targetRElbowZ = pose.rElbowZ;
      targetLLegX = pose.lLegX;
      targetLLegZ = pose.lLegZ;
      targetLKneeX = pose.lKneeX;
      targetRLegX = pose.rLegX;
      targetRLegZ = pose.rLegZ;
      targetRKneeX = pose.rKneeX;
    } else if (state === 'stargaze') {
      // Standing side-by-side leaning head tenderly on shoulder watching Paris night sky!
      const sway = Math.sin(elapsed * 1.5) * 0.03;
      targetPelvisY = hipHeight + Math.abs(sway) * 0.2;
      if (isGirl) {
        // Girlfriend on +X side leans head left (-X) onto Boyfriend's shoulder!
        targetTorsoZ = 0.12 + sway;
        targetHeadZ = 0.24;
        targetHeadX = -0.22;
        targetLArmX = -0.62;
        targetLArmZ = -0.36;
        targetRArmX = -0.25;
        targetRArmZ = 0.08;
      } else {
        // Boyfriend on -X side wraps right arm around Girlfriend's shoulder & gazes up!
        targetTorsoZ = -0.05 + sway;
        targetHeadZ = -0.1;
        targetHeadX = -0.24;
        targetRArmX = -0.82;
        targetRArmZ = 0.48;
        targetLArmX = -0.15;
        targetLArmZ = -0.08;
      }
    } else if (state === 'hold_hands') {
      // FIXED outward hand-holding direction!
      // Boyfriend stands at local -X -> rightArm (+X) reaches OUTWARD right (+Z rotation) to clasp Girlfriend!
      // Girlfriend stands at local +X -> leftArm (-X) reaches OUTWARD left (-Z rotation) to clasp Boyfriend!
      if (horizontalSpeed > 0.15) {
        gaitPhase += Math.max(horizontalSpeed * 1.85, 4.0) * safeDt;
        const swing = Math.sin(gaitPhase);
        targetLLegX = swing * 0.4;
        targetRLegX = -swing * 0.4;
        targetLKneeX = Math.max(0, -swing) * 0.34;
        targetRKneeX = Math.max(0, swing) * 0.34;
        targetPelvisY = hipHeight + Math.abs(Math.cos(gaitPhase)) * 0.022;
      } else {
        targetPelvisY = hipHeight + Math.sin(elapsed * 2.1) * 0.012;
      }
      const gentleSwing = horizontalSpeed > 0.15 ? Math.sin(gaitPhase) * 0.28 : Math.sin(elapsed * 1.8) * 0.04;
      if (isGirl) {
        // Girlfriend is on +X side -> her INNER arm is leftArm (-X) -> rotate -Z to swing outward left toward BF!
        targetLArmX = -0.28 + gentleSwing * 0.35;
        targetLArmZ = -0.38;
        // Outer rightArm (+X) hangs outward right (+Z) and swings naturally
        targetRArmX = -gentleSwing;
        targetRArmZ = 0.1;
        targetHeadY = -0.12;
      } else {
        // Boyfriend is on -X side -> his INNER arm is rightArm (+X) -> rotate +Z to swing outward right toward GF!
        targetRArmX = -0.28 + gentleSwing * 0.35;
        targetRArmZ = 0.38;
        // Outer leftArm (-X) hangs outward left (-Z) and swings naturally
        targetLArmX = -gentleSwing;
        targetLArmZ = -0.1;
        targetHeadY = 0.12;
      }
      targetHeadZ = Math.sin(elapsed * 1.8) * 0.045;
    } else if (state === 'cook') {
      const stir = Math.sin(elapsed * 5.2);
      const stirCos = Math.cos(elapsed * 5.2);
      targetPelvisY = hipHeight + Math.abs(stir) * 0.012;
      targetTorsoX = 0.1;
      targetLArmX = -1.08 + stir * 0.14;
      targetRArmX = -1.16 - stirCos * 0.2;
      targetLArmZ = -0.14;
      targetRArmZ = 0.12 + stir * 0.16;
      targetHeadX = 0.14;
      targetHeadY = stir * 0.1;
    } else if (state === 'bath') {
      const sway = Math.sin(elapsed * 2.0);
      targetPelvisY = hipHeight - 0.02 + Math.abs(sway) * 0.014;
      targetTorsoZ = sway * 0.05;
      targetLArmX = -0.85 + sway * 0.15;
      targetRArmX = -0.95 - sway * 0.15;
      targetLArmZ = 0.15;
      targetRArmZ = -0.15;
      targetHeadX = -0.06;
      targetHeadZ = sway * 0.08;
    } else if (state === 'propose_kneel') {
      targetPelvisY = hipHeight * 0.54;
      targetTorsoX = 0.06;
      targetLLegX = -1.42;
      targetLKneeX = 1.42;
      targetRLegX = 0.18;
      targetRKneeX = 1.48;
      targetRArmX = -1.48;
      targetRArmZ = -0.06;
      targetLArmX = -0.45;
      targetLArmZ = -0.2;
      targetHeadX = -0.26;
      targetHeadY = 0;
      targetCoatRotX = -0.34;
      targetCoatPosY = 0.05;
      targetCoatPosZ = 0.03;
      targetCoatScaleY = 0.5;
    } else if (state === 'propose_react') {
      const happyHop = Math.abs(Math.sin(elapsed * 5.0));
      targetPelvisY = hipHeight + happyHop * 0.035;
      targetTorsoX = 0.05;
      targetLArmX = -2.05;
      targetRArmX = -2.05;
      targetLArmZ = 0.26;
      targetRArmZ = -0.26;
      targetHeadX = 0.16;
      targetHeadZ = Math.sin(elapsed * 3.5) * 0.1;
    } else if (state === 'slap_swing') {
      const swingWave = Math.sin(Math.min(elapsed * 10, Math.PI * 1.35));
      targetPelvisY = hipHeight + 0.02;
      targetTorsoX = 0.16;
      targetTorsoZ = -0.16 * swingWave;
      targetRArmX = -1.55;
      targetRArmZ = 0.9 - swingWave * 1.55;
      targetLArmX = -0.35;
      targetLArmZ = -0.25;
      targetHeadY = -0.12;
    } else if (state === 'slap_recoil') {
      const wobble = Math.sin(elapsed * 16) * 0.05;
      targetPelvisY = hipHeight - 0.03;
      targetTorsoX = -0.24;
      targetTorsoZ = 0.2 + wobble;
      targetHeadY = 0.72;
      targetHeadZ = 0.28 + wobble;
      targetHeadX = -0.12;
      targetRArmX = -2.15;
      targetRArmZ = -0.22;
      targetLArmX = -0.55;
      targetLArmZ = -0.55;
    } else if (state === 'throw_snowball') {
      // Energetic snowball overhand pitch!
      const pitch = Math.sin(Math.min(elapsed * 12, Math.PI * 1.2));
      targetPelvisY = hipHeight - 0.02;
      targetTorsoX = 0.24 * pitch;
      targetTorsoY = -0.35 + pitch * 0.7;
      targetRArmX = -2.6 + pitch * 1.6;
      targetRArmZ = 0.35;
      targetLArmX = -0.85;
      targetLArmZ = -0.35;
      targetLLegX = -0.28;
      targetRLegX = 0.28;
      targetHeadY = 0.08;
    } else if (state === 'dizzy') {
      // Classic anime chakkar wobble when hit by a snowball!
      const sway = Math.sin(elapsed * 4.8);
      const swayCos = Math.cos(elapsed * 4.8);
      targetPelvisY = hipHeight - 0.04 + Math.abs(sway) * 0.02;
      targetPelvisZRot = sway * 0.16;
      targetTorsoX = 0.1 + swayCos * 0.12;
      targetTorsoZ = sway * 0.22;
      targetHeadX = 0.14 + swayCos * 0.14;
      targetHeadZ = -sway * 0.28;
      targetHeadY = Math.sin(elapsed * 3.2) * 0.28;
      // One hand holding forehead, other arm flailing for balance!
      targetRArmX = -2.25;
      targetRArmZ = -0.16;
      targetLArmX = -0.45;
      targetLArmZ = -0.78 - sway * 0.25;
      targetLLegX = sway * 0.14;
      targetRLegX = -sway * 0.14;
      targetLKneeX = 0.18;
      targetRKneeX = 0.18;
    } else if (state === 'selfie_peace') {
      // Cute selfie pose: outer arms lifted cheerfully outward (cos(-2.25) < 0 so Z signs flip!), inner hands clasped!
      targetPelvisY = hipHeight;
      targetTorsoZ = isGirl ? 0.1 : -0.09;
      targetHeadZ = isGirl ? 0.12 : -0.1;
      targetHeadY = 0;
      if (isGirl) {
        targetRArmX = -2.25;
        targetRArmZ = -0.46;
        targetLArmX = -0.3;
        targetLArmZ = -0.34;
      } else {
        targetLArmX = -2.25;
        targetLArmZ = 0.46;
        targetRArmX = -0.3;
        targetRArmZ = 0.34;
      }
    } else if (state === 'selfie_heart') {
      // Big couple heart arch overhead: outer arms curve UP & INWARD over heads (cos(-2.55) < 0!), inner hands hold cleanly!
      targetPelvisY = hipHeight;
      targetTorsoZ = isGirl ? 0.08 : -0.08;
      targetHeadZ = isGirl ? 0.08 : -0.08;
      targetHeadY = 0;
      if (isGirl) {
        targetRArmX = -2.55;
        targetRArmZ = 0.56;
        targetLArmX = -0.32;
        targetLArmZ = -0.35;
      } else {
        targetLArmX = -2.55;
        targetLArmZ = -0.56;
        targetRArmX = -0.32;
        targetRArmZ = 0.35;
      }
    } else if (state === 'selfie_cheek_kiss') {
      // Sweet cheek-kiss selfie facing the camera!
      targetPelvisY = hipHeight;
      if (!isGirl) {
        targetTorsoZ = -0.16;
        targetHeadY = 0.42;
        targetHeadZ = -0.12;
        targetRArmX = -0.9;
        targetRArmZ = 0.42;
        targetLArmX = -0.3;
        targetLArmZ = -0.12;
      } else {
        targetTorsoZ = 0.08;
        targetHeadY = -0.1;
        targetHeadZ = 0.14;
        targetLArmX = -1.8;
        targetLArmZ = 0.18;
        targetRArmX = -1.8;
        targetRArmZ = -0.18;
      }
    } else if (state === 'selfie_hug') {
      // Side-by-side cozy arm-around-shoulder hug selfie facing the camera!
      targetPelvisY = hipHeight;
      targetTorsoZ = isGirl ? 0.14 : -0.12;
      targetHeadZ = isGirl ? 0.18 : -0.14;
      targetHeadY = 0;
      if (!isGirl) {
        targetRArmX = -1.15;
        targetRArmZ = 0.58;
        targetLArmX = -0.4;
        targetLArmZ = -0.14;
      } else {
        targetLArmX = -1.1;
        targetLArmZ = -0.52;
        targetRArmX = -1.35;
        targetRArmZ = -0.18;
      }
    } else if (state === 'selfie_funny') {
      // Hilarious shocked anime selfie with hands on cheeks!
      targetPelvisY = hipHeight + 0.02;
      targetTorsoZ = isGirl ? -0.1 : 0.1;
      targetHeadZ = isGirl ? -0.14 : 0.14;
      targetHeadY = 0;
      targetLArmX = -2.18;
      targetRArmX = -2.18;
      targetLArmZ = 0.16;
      targetRArmZ = -0.16;
    } else if (state === 'selfie_ring') {
      // Sparkling diamond ring selfie!
      targetPelvisY = hipHeight;
      targetTorsoZ = isGirl ? 0.1 : -0.1;
      targetHeadZ = isGirl ? 0.12 : -0.1;
      targetHeadY = 0;
      if (!isGirl) {
        targetRArmX = -1.55;
        targetRArmZ = -0.05;
        targetLArmX = -0.5;
        targetLArmZ = -0.2;
      } else {
        targetLArmX = -1.95;
        targetLArmZ = 0.22;
        targetRArmX = -1.95;
        targetRArmZ = -0.22;
      }
    } else {
      targetPelvisY = hipHeight + Math.sin(elapsed * 2.1) * 0.012;
      targetRArmX = holdingSomething ? -0.82 : Math.sin(elapsed * 1.4) * 0.03;
      targetLArmX = -Math.sin(elapsed * 1.4) * 0.03;
    }

    // Spin 3D dizzy stars halo whenever dizzy!
    dizzyHalo.visible = state === 'dizzy';
    if (dizzyHalo.visible) {
      dizzyHalo.rotation.y = elapsed * 5.2;
      dizzyHalo.rotation.z = Math.sin(elapsed * 4.5) * 0.16;
    }

    const isBallroomState =
      state === 'dance' ||
      state === 'ballroom_twirl' ||
      state === 'ballroom_tango' ||
      state === 'romantic_dip';
    const rate =
      state === 'slap_swing' || state === 'slap_recoil' || state === 'throw_snowball'
        ? 22
        : isBallroomState
          ? 16
          : 13;
    const targetCoatScaleXZ = state === 'sit' || state === 'propose_kneel' ? 0.88 : 1;
    pelvis.position.y = damp(pelvis.position.y, targetPelvisY, rate, safeDt);
    pelvis.rotation.x = damp(pelvis.rotation.x, targetPelvisXRot, rate, safeDt);
    pelvis.rotation.y = damp(pelvis.rotation.y, targetPelvisYRot, rate, safeDt);
    pelvis.rotation.z = damp(pelvis.rotation.z, targetPelvisZRot, rate, safeDt);
    torso.rotation.x = damp(torso.rotation.x, targetTorsoX, rate, safeDt);
    torso.rotation.y = damp(torso.rotation.y, targetTorsoY, rate, safeDt);
    torso.rotation.z = damp(torso.rotation.z, targetTorsoZ, rate, safeDt);
    head.rotation.x = damp(head.rotation.x, targetHeadX, rate, safeDt);
    head.rotation.y = damp(
      head.rotation.y,
      targetHeadY,
      state === 'slap_recoil' ? 20 : isBallroomState ? 15 : 8,
      safeDt,
    );
    head.rotation.z = damp(head.rotation.z, targetHeadZ, rate, safeDt);

    coatLowerPivot.rotation.x = damp(coatLowerPivot.rotation.x, targetCoatRotX, rate, safeDt);
    coatLowerPivot.position.y = damp(coatLowerPivot.position.y, targetCoatPosY, rate, safeDt);
    coatLowerPivot.position.z = damp(coatLowerPivot.position.z, targetCoatPosZ, rate, safeDt);
    coatLowerPivot.scale.x = damp(coatLowerPivot.scale.x, targetCoatScaleXZ, rate, safeDt);
    coatLowerPivot.scale.y = damp(coatLowerPivot.scale.y, targetCoatScaleY, rate, safeDt);
    coatLowerPivot.scale.z = damp(coatLowerPivot.scale.z, targetCoatScaleXZ, rate, safeDt);

    leftLegBuilt.hip.rotation.x = damp(leftLegBuilt.hip.rotation.x, targetLLegX, rate, safeDt);
    rightLegBuilt.hip.rotation.x = damp(rightLegBuilt.hip.rotation.x, targetRLegX, rate, safeDt);
    leftLegBuilt.hip.rotation.z = damp(leftLegBuilt.hip.rotation.z, targetLLegZ, rate, safeDt);
    rightLegBuilt.hip.rotation.z = damp(rightLegBuilt.hip.rotation.z, targetRLegZ, rate, safeDt);
    leftLegBuilt.knee.rotation.x = damp(leftLegBuilt.knee.rotation.x, targetLKneeX, rate, safeDt);
    rightLegBuilt.knee.rotation.x = damp(rightLegBuilt.knee.rotation.x, targetRKneeX, rate, safeDt);

    leftArm.rotation.x = damp(leftArm.rotation.x, targetLArmX, rate, safeDt);
    rightArm.rotation.x = damp(rightArm.rotation.x, targetRArmX, rate, safeDt);
    leftArm.rotation.z = damp(leftArm.rotation.z, targetLArmZ, rate, safeDt);
    rightArm.rotation.z = damp(rightArm.rotation.z, targetRArmZ, rate, safeDt);
    leftForearm.rotation.x = damp(leftForearm.rotation.x, targetLElbowX, rate, safeDt);
    leftForearm.rotation.z = damp(leftForearm.rotation.z, targetLElbowZ, rate, safeDt);
    rightForearm.rotation.x = damp(rightForearm.rotation.x, targetRElbowX, rate, safeDt);
    rightForearm.rotation.z = damp(rightForearm.rotation.z, targetRElbowZ, rate, safeDt);

    const windSway = Math.sin(elapsed * 2.6) * 0.05 + Math.min(horizontalSpeed * 0.04, 0.24);
    scarfTail.rotation.x = damp(scarfTail.rotation.x, windSway, 8, safeDt);
    if (hairBack) {
      hairBack.rotation.x = damp(hairBack.rotation.x, 0.05 + windSway * 0.78, 8, safeDt);
    }

    // Contact shadow stays locked strictly on the ground/floor below the player (hidden when sitting, sleeping, or piggybacking!)
    const isSleepingState =
      state === 'lie' ||
      state === 'sleep_chest_cuddle' ||
      state === 'sleep_spooning' ||
      state === 'sleep_face_to_face' ||
      state === 'sleep_arm_pillow' ||
      state === 'sleep_cozy_hug';
    const clampedAir = Math.max(0, airHeight);
    contactShadow.visible = state !== 'sit' && !isSleepingState && state !== 'piggyback_ride';
    contactShadow.position.y = -clampedAir / squashY + 0.018;
    const airScale = 1 / (1 + clampedAir * 0.45);
    contactShadow.scale.set(airScale / invSquash, airScale / invSquash, 1);
    contactShadowMat.opacity = 0.48 / (1 + clampedAir * 0.85);
  };

  const setHeldItem = (item: 'none' | 'cocoa' | 'coffee' | 'gift' | 'ring_box') => {
    heldItem = item;
    cocoaCup.visible = item === 'cocoa' || item === 'coffee';
    giftProp.visible = item === 'gift';
    ringBoxProp.visible = item === 'ring_box';
  };

  const setBathAttire = (active: boolean) => {
    winterOnlyObjects.forEach((obj) => {
      obj.visible = !active;
    });
    bathOnlyObjects.forEach((obj) => {
      obj.visible = active;
    });
    torsoMesh.material = active ? skinMat : coatMat;
    hipCore.material = active ? bathUnderwearMat : isGirl ? innerMat : pantsMat;
    pantsSwappableMeshes.forEach((m) => {
      m.material = active ? skinMat : pantsMat;
    });
    sleeveSwappableMeshes.forEach((m) => {
      m.material = active ? skinMat : coatMat;
    });
  };

  return {
    root,
    role,
    pelvis,
    torso,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg: leftLegBuilt.hip,
    rightLeg: rightLegBuilt.hip,
    leftKnee: leftLegBuilt.knee,
    rightKnee: rightLegBuilt.knee,
    scarfTail,
    hairBack,
    cocoaCup,
    contactShadow,
    setHoldingCocoa(holding: boolean) {
      setHeldItem(holding ? 'cocoa' : 'none');
    },
    setHeldItem,
    setExpression,
    setBathAttire,
    updateAnimation,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
