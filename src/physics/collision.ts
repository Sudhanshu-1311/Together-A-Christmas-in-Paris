import type { AABBCollider, FloorSurface, FurnitureAnchor, Vec3, ZoneRect } from '../types/game';

export interface WorldBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StepMovementInput {
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  /** Desired horizontal velocity in world space (m/s) */
  desiredVx: number;
  desiredVz: number;
  jumpRequested: boolean;
  dt: number;
  playerRadius: number;
  playerHeight: number;
  colliders: readonly AABBCollider[];
  worldBounds: WorldBounds;
  floorSurfaces?: readonly FloorSurface[];
  /** Low-friction ice skating glide mode */
  onIce?: boolean;
}

export interface StepMovementResult {
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  collidedIds: string[];
}

export const GRAVITY = -22;
export const JUMP_SPEED = 7.4;

/**
 * Checks whether an XZ coordinate falls within a ZoneRect.
 */
export function isPointInZone(x: number, z: number, zone: ZoneRect): boolean {
  return x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ;
}

/**
 * Computes the walkable floor height at (x, z) given the player's current elevation
 * so multi-story houses and walkable staircases behave smoothly without snapping through ceilings.
 */
export function sampleFloorElevation(
  x: number,
  z: number,
  currentY: number,
  surfaces: readonly FloorSurface[] = [],
): number {
  let bestY = 0;

  for (let i = 0; i < surfaces.length; i++) {
    const s = surfaces[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;

    let surfaceY = s.elevation;
    if (
      s.rampAxis &&
      s.rampStartY !== undefined &&
      s.rampEndY !== undefined
    ) {
      const span = s.rampAxis === 'x' ? s.maxX - s.minX : s.maxZ - s.minZ;
      const offset = s.rampAxis === 'x' ? x - s.minX : z - s.minZ;
      const t = span > 1e-5 ? Math.max(0, Math.min(1, offset / span)) : 0;
      surfaceY = s.rampStartY + (s.rampEndY - s.rampStartY) * t;
    }

    // Only step onto floors that are below or within a reasonable step-up tolerance (+0.75m)
    if (surfaceY <= currentY + 0.75 && surfaceY > bestY) {
      bestY = surfaceY;
    }
  }

  return bestY;
}

/**
 * Resolves a vertical cylinder (character capsule footprint) against a static AABB
 * in the XZ plane, pushing the circle out along the minimum penetration axis.
 */
export function resolveCircleVsAABB(
  x: number,
  z: number,
  radius: number,
  box: AABBCollider,
): { x: number; z: number; collided: boolean } {
  const closestX = Math.max(box.minX, Math.min(x, box.maxX));
  const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x, z, collided: false };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    return {
      x: x + (dx / dist) * overlap,
      z: z + (dz / dist) * overlap,
      collided: true,
    };
  }

  const penLeft = Math.abs(x - box.minX);
  const penRight = Math.abs(box.maxX - x);
  const penBack = Math.abs(z - box.minZ);
  const penFront = Math.abs(box.maxZ - z);
  const minPen = Math.min(penLeft, penRight, penBack, penFront);

  if (minPen === penLeft) return { x: box.minX - radius, z, collided: true };
  if (minPen === penRight) return { x: box.maxX + radius, z, collided: true };
  if (minPen === penBack) return { x, z: box.minZ - radius, collided: true };
  return { x, z: box.maxZ + radius, collided: true };
}

/**
 * Advances player character physics by one clamped frame with deterministic
 * multi-iteration AABB collision resolution, multi-floor/staircase elevation,
 * ice-rink gliding inertia, and world perimeter clamping.
 */
export function stepCharacterPhysics(input: StepMovementInput): StepMovementResult {
  const dt = Math.min(Math.max(input.dt, 0), 0.05);

  // Smooth gliding inertia on the ice-skating rink, crisp footwork on pavement/floors
  let vx: number;
  let vz: number;
  if (input.onIce) {
    const blend = 1 - Math.exp(-2.8 * dt);
    vx = input.velocity.x + (input.desiredVx - input.velocity.x) * blend;
    vz = input.velocity.z + (input.desiredVz - input.velocity.z) * blend;
  } else {
    vx = input.desiredVx;
    vz = input.desiredVz;
  }

  let vy = input.velocity.y;
  let grounded = input.grounded;

  if (input.jumpRequested && grounded) {
    vy = JUMP_SPEED;
    grounded = false;
  }

  vy += GRAVITY * dt;

  let nextX = input.position.x + vx * dt;
  let nextY = input.position.y + vy * dt;
  let nextZ = input.position.z + vz * dt;

  const collidedSet = new Set<string>();
  const playerBottom = nextY;
  const playerTop = nextY + input.playerHeight;

  // Run 3 solver passes to eliminate corner jitter between adjacent wall/furniture colliders
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < input.colliders.length; i++) {
      const box = input.colliders[i];
      if (!box.solid) continue;
      if (playerTop <= box.minY + 0.06 || playerBottom >= box.maxY - 0.06) {
        continue;
      }
      const res = resolveCircleVsAABB(nextX, nextZ, input.playerRadius, box);
      if (res.collided) {
        nextX = res.x;
        nextZ = res.z;
        collidedSet.add(box.id);
      }
    }
  }

  // Sample walkable floor / stair ramp height at resolved XZ
  const floorY = sampleFloorElevation(
    nextX,
    nextZ,
    input.position.y,
    input.floorSurfaces,
  );

  // Ground / stair clamping: smoothly follow ramps going down as well as up
  if (nextY <= floorY || (grounded && !input.jumpRequested && input.position.y - floorY <= 0.45 && vy <= 0)) {
    nextY = floorY;
    vy = 0;
    grounded = true;
  } else {
    grounded = false;
  }

  // Clamp to world playable perimeter
  const minX = input.worldBounds.minX + input.playerRadius;
  const maxX = input.worldBounds.maxX - input.playerRadius;
  const minZ = input.worldBounds.minZ + input.playerRadius;
  const maxZ = input.worldBounds.maxZ - input.playerRadius;

  if (nextX < minX) {
    nextX = minX;
    vx = 0;
  } else if (nextX > maxX) {
    nextX = maxX;
    vx = 0;
  }

  if (nextZ < minZ) {
    nextZ = minZ;
    vz = 0;
  } else if (nextZ > maxZ) {
    nextZ = maxZ;
    vz = 0;
  }

  return {
    position: { x: nextX, y: nextY, z: nextZ },
    velocity: { x: vx, y: vy, z: vz },
    grounded,
    collidedIds: Array.from(collidedSet),
  };
}

/**
 * Checks whether a point is free of all solid colliders (used to verify spawn
 * and furniture exit anchors are never stuck inside obstacles).
 */
export function isPositionClear(
  pos: Vec3,
  radius: number,
  height: number,
  colliders: readonly AABBCollider[],
): boolean {
  for (const box of colliders) {
    if (!box.solid) continue;
    if (pos.y + height <= box.minY + 0.06 || pos.y >= box.maxY - 0.06) {
      continue;
    }
    const res = resolveCircleVsAABB(pos.x, pos.z, radius, box);
    if (res.collided) return false;
  }
  return true;
}

/**
 * Returns the nearest interactable anchor within trigger distance, or null.
 */
export function findNearestAnchor(
  pos: Vec3,
  anchors: readonly FurnitureAnchor[],
): FurnitureAnchor | null {
  let best: FurnitureAnchor | null = null;
  let bestDistSq = Infinity;
  for (const anchor of anchors) {
    const dx = pos.x - anchor.seatPosition.x;
    const dy = pos.y - anchor.seatPosition.y;
    const dz = pos.z - anchor.seatPosition.z;
    if (Math.abs(dy) > 1.5) continue;
    const distSq = dx * dx + dz * dz;
    const maxSq = anchor.interactRadius * anchor.interactRadius;
    if (distSq <= maxSq && distSq < bestDistSq) {
      bestDistSq = distSq;
      best = anchor;
    }
  }
  return best;
}

/**
 * Ray-vs-AABB intersection for 3rd-person camera pull-in so the camera never clips through walls or ceilings.
 */
export function computeCameraObstructionT(
  origin: Vec3,
  desired: Vec3,
  colliders: readonly AABBCollider[],
  padding = 0.24,
): number {
  const dirX = desired.x - origin.x;
  const dirY = desired.y - origin.y;
  const dirZ = desired.z - origin.z;
  let closestT = 1.0;

  for (const box of colliders) {
    if (!box.solid) continue;
    const h = box.maxY - box.minY;
    const w = box.maxX - box.minX;
    const d = box.maxZ - box.minZ;
    // Skip low/medium props (benches, coffee tables, 2nd-floor beds), keep walls, roofs, and wide thin ceiling slabs
    const isCeilingSlab = h >= 0.14 && h <= 0.65 && w >= 5.0 && d >= 5.0 && box.minY >= 2.4;
    if (h < 1.15 && !isCeilingSlab) continue;
    if (
      !isCeilingSlab &&
      h < 1.45 &&
      origin.x >= box.minX - padding &&
      origin.x <= box.maxX + padding &&
      origin.y >= box.minY - padding &&
      origin.y <= box.maxY + padding &&
      origin.z >= box.minZ - padding &&
      origin.z <= box.maxZ + padding
    ) {
      continue;
    }

    let tmin = 0.0;
    let tmax = 1.0;

    if (Math.abs(dirX) < 1e-8) {
      if (origin.x < box.minX - padding || origin.x > box.maxX + padding) continue;
    } else {
      const inv = 1 / dirX;
      let t1 = (box.minX - padding - origin.x) * inv;
      let t2 = (box.maxX + padding - origin.x) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dirY) < 1e-8) {
      if (origin.y < box.minY - padding || origin.y > box.maxY + padding) continue;
    } else {
      const inv = 1 / dirY;
      let t1 = (box.minY - padding - origin.y) * inv;
      let t2 = (box.maxY + padding - origin.y) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (Math.abs(dirZ) < 1e-8) {
      if (origin.z < box.minZ - padding || origin.z > box.maxZ + padding) continue;
    } else {
      const inv = 1 / dirZ;
      let t1 = (box.minZ - padding - origin.z) * inv;
      let t2 = (box.maxZ + padding - origin.z) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // If ray hits wall (including right behind player's head at tmin === 0), pull in cleanly
    if (tmax > 0.01 && tmin < closestT) {
      closestT = Math.max(0.04, tmin);
    }
  }

  return closestT;
}

export interface PartnerFollowInput {
  playerPos: Vec3;
  playerYaw: number;
  currentPartnerPos: Vec3;
  partnerSide: -1 | 1;
  preferredSpacing?: number;
  partnerRadius?: number;
  partnerHeight?: number;
  colliders: readonly AABBCollider[];
  floorSurfaces: readonly FloorSurface[];
  dt: number;
}

export interface PartnerFollowResult {
  position: Vec3;
  mode: 'side_by_side' | 'single_file';
}

/**
 * Computes a collision-free follow position for the partner while holding hands / walking together.
 * - Prefers side-by-side (`0.54m`) on open boulevards & wide rooms so clasped hands align naturally.
 * - Automatically falls back to single-file trailing behind the player on narrow staircases,
 *   doorways, or next to walls/furniture, then resolves against ALL solid AABBs & floor surfaces
 *   so the partner NEVER overlaps walls, windows, railings, or furniture!
 */
export function resolvePartnerFollowPosition(input: PartnerFollowInput): PartnerFollowResult {
  const safeDt = Math.min(Math.max(input.dt, 0.001), 0.05);
  const spacing = input.preferredSpacing ?? 0.54;
  const radius = input.partnerRadius ?? 0.34;
  const height = input.partnerHeight ?? 1.65;

  const forwardX = Math.sin(input.playerYaw);
  const forwardZ = Math.cos(input.playerYaw);
  const rightX = Math.cos(input.playerYaw);
  const rightZ = -Math.sin(input.playerYaw);

  const isSpotSafe = (x: number, z: number): { ok: boolean; floorY: number } => {
    const floorY = sampleFloorElevation(x, z, input.playerPos.y, input.floorSurfaces);
    if (Math.abs(floorY - input.playerPos.y) > 0.72) {
      return { ok: false, floorY };
    }
    const clear = isPositionClear({ x, y: floorY, z }, radius, height, input.colliders);
    return { ok: clear, floorY };
  };

  // Candidate 1: Ideal side-by-side holding-hands position
  const idealX = input.playerPos.x + rightX * (spacing * input.partnerSide);
  const idealZ = input.playerPos.z + rightZ * (spacing * input.partnerSide);
  const idealCheck = isSpotSafe(idealX, idealZ);

  let targetX = idealX;
  let targetY = idealCheck.floorY;
  let targetZ = idealZ;
  let mode: 'side_by_side' | 'single_file' = 'side_by_side';

  if (!idealCheck.ok) {
    // Candidate 2: Slightly tucked diagonal trailing behind on narrow corridors / stairs
    const trailDist = 0.76;
    const trailX = input.playerPos.x - forwardX * trailDist;
    const trailZ = input.playerPos.z - forwardZ * trailDist;
    const trailCheck = isSpotSafe(trailX, trailZ);

    if (trailCheck.ok) {
      targetX = trailX;
      targetY = trailCheck.floorY;
      targetZ = trailZ;
      mode = 'single_file';
    } else {
      // Candidate 3: Opposite side if walking hugging a wall on partner's side
      const oppX = input.playerPos.x - rightX * (spacing * input.partnerSide);
      const oppZ = input.playerPos.z - rightZ * (spacing * input.partnerSide);
      const oppCheck = isSpotSafe(oppX, oppZ);
      if (oppCheck.ok) {
        targetX = oppX;
        targetY = oppCheck.floorY;
        targetZ = oppZ;
        mode = 'side_by_side';
      } else {
        // Candidate 4: Close behind player (guaranteed near player's own clear footprint)
        targetX = input.playerPos.x - forwardX * 0.56;
        targetZ = input.playerPos.z - forwardZ * 0.56;
        targetY = sampleFloorElevation(targetX, targetZ, input.playerPos.y, input.floorSurfaces);
        mode = 'single_file';
      }
    }
  }

  // Smooth exponential follow toward the safe target
  const followK = 1 - Math.exp(-12 * safeDt);
  let nextX = input.currentPartnerPos.x + (targetX - input.currentPartnerPos.x) * followK;
  let nextZ = input.currentPartnerPos.z + (targetZ - input.currentPartnerPos.z) * followK;
  let nextY = sampleFloorElevation(nextX, nextZ, Math.max(input.currentPartnerPos.y, input.playerPos.y), input.floorSurfaces);

  // Snap smoothly if partner was far away (e.g. just teleported floor)
  if (Math.hypot(nextX - input.playerPos.x, nextZ - input.playerPos.z) > 3.2) {
    nextX = targetX;
    nextZ = targetZ;
    nextY = targetY;
  }

  // 3-pass solid AABB collision resolution so partner NEVER penetrates walls, windows, railings, or furniture
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < input.colliders.length; i++) {
      const box = input.colliders[i];
      if (!box.solid) continue;
      if (nextY + height <= box.minY + 0.06 || nextY >= box.maxY - 0.06) continue;
      const res = resolveCircleVsAABB(nextX, nextZ, radius, box);
      if (res.collided) {
        nextX = res.x;
        nextZ = res.z;
      }
    }
  }

  // Re-sample floor elevation after collision push so feet stay strictly on stairs/floor
  nextY = sampleFloorElevation(nextX, nextZ, input.playerPos.y, input.floorSurfaces);

  // Keep minimum body separation so partner never merges inside player's torso
  const pdx = nextX - input.playerPos.x;
  const pdz = nextZ - input.playerPos.z;
  const pDist = Math.hypot(pdx, pdz);
  const minSep = 0.44;
  if (pDist < minSep && pDist > 1e-5) {
    const push = minSep - pDist;
    nextX += (pdx / pDist) * push;
    nextZ += (pdz / pDist) * push;
    // One final wall guard after separation push
    for (let i = 0; i < input.colliders.length; i++) {
      const box = input.colliders[i];
      if (!box.solid) continue;
      if (nextY + height <= box.minY + 0.06 || nextY >= box.maxY - 0.06) continue;
      const res = resolveCircleVsAABB(nextX, nextZ, radius, box);
      if (res.collided) {
        nextX = res.x;
        nextZ = res.z;
      }
    }
  }

  return {
    position: { x: nextX, y: nextY, z: nextZ },
    mode,
  };
}

