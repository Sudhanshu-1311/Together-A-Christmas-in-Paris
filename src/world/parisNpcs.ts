import * as THREE from 'three';
import { createAnimeCharacter, type AnimeCharacterRig } from '../character/animeCharacter';
import { resolveCircleVsAABB } from '../physics/collision';
import type { AABBCollider, CharacterCustomization, PlayerRole, Vec3 } from '../types/game';

interface PatrollingNpc {
  rig: AnimeCharacterRig;
  mode: 'patrol' | 'skate' | 'greet';
  waypoints: Vec3[];
  currentTarget: number;
  speed: number;
  position: Vec3;
  yaw: number;
  phaseOffset: number;
  waveTimer: number;
  waveCooldown: number;
  stuckTimer: number;
}

export interface ParisNpcSystem {
  group: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerPos: Vec3,
    colliders: readonly AABBCollider[],
    partnerPos?: Vec3,
    isIndoors?: boolean,
  ) => void;
  getNpcPositions: () => Vec3[];
  dispose: () => void;
}

const NPC_RADIUS = 0.36;
const NPC_HEIGHT = 1.65;

function shortestAngle(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Populates Christmas Paris with 10 living anime Parisian NPCs:
 * - Solid collision against ALL world/house objects (never walk through benches, trees, lamps, kiosks, or walls!)
 * - Solid separation against each other, the player, and the player's partner!
 * - Polite 2-second wave greeting when passing near the player, then immediately walk away on a 16s cooldown!
 */
export function buildParisNpcs(): ParisNpcSystem {
  const group = new THREE.Group();
  group.name = 'ParisLivingNPCs';

  const specs: Array<{
    role: PlayerRole;
    style: CharacterCustomization;
    mode: 'patrol' | 'skate' | 'greet';
    waypoints: Vec3[];
    speed: number;
    held?: 'none' | 'cocoa' | 'coffee' | 'gift';
  }> = [
    // 1. Strolling Parisian woman along the clear main Eiffel Promenade lane
    {
      role: 'GIRLFRIEND',
      style: { hairColor: '#3b2420', coatColor: '#2c5c4a', scarfColor: '#f7e9d2', eyeColor: '#4e7a62', hairStyle: 'wavy' },
      mode: 'patrol',
      waypoints: [
        { x: -4.2, y: 0, z: 15.5 },
        { x: -4.2, y: 0, z: -20.5 },
        { x: 4.2, y: 0, z: -20.5 },
        { x: 4.2, y: 0, z: 15.5 },
      ],
      speed: 1.65,
      held: 'cocoa',
    },
    // 2. Strolling Parisian gentleman around Place de Noël & Market avenue
    {
      role: 'BOYFRIEND',
      style: { hairColor: '#4c3424', coatColor: '#69442e', scarfColor: '#d9c5a3', eyeColor: '#4b688c', hairStyle: 'short' },
      mode: 'patrol',
      waypoints: [
        { x: -14.5, y: 0, z: 2.5 },
        { x: -14.5, y: 0, z: 14.5 },
        { x: 13.5, y: 0, z: 14.5 },
        { x: 13.5, y: 0, z: 2.5 },
      ],
      speed: 1.75,
    },
    // 3. Shopper carrying a Christmas gift strolling through Marché de Noël
    {
      role: 'GIRLFRIEND',
      style: { hairColor: '#8f5d38', coatColor: '#47315c', scarfColor: '#f2d9b6', eyeColor: '#6b4d94', hairStyle: 'wavy' },
      mode: 'patrol',
      waypoints: [
        { x: -23.5, y: 0, z: -9.5 },
        { x: -33.5, y: 0, z: -9.5 },
        { x: -33.5, y: 0, z: -2.0 },
        { x: -23.5, y: 0, z: -2.0 },
      ],
      speed: 1.45,
      held: 'gift',
    },
    // 4. Stroller walking along the Winter Park snow path
    {
      role: 'BOYFRIEND',
      style: { hairColor: '#1f1d26', coatColor: '#3a4a5e', scarfColor: '#c94352', eyeColor: '#3b6ca8', hairStyle: 'short' },
      mode: 'patrol',
      waypoints: [
        { x: -17.5, y: 0, z: 20.5 },
        { x: -28.0, y: 0, z: 20.5 },
        { x: -28.0, y: 0, z: 12.5 },
        { x: -17.5, y: 0, z: 12.5 },
      ],
      speed: 1.55,
    },
    // 5. Ice-Skater gliding smoothly on Patinoire de Paris outer loop
    {
      role: 'GIRLFRIEND',
      style: { hairColor: '#754434', coatColor: '#2e6b8a', scarfColor: '#ffffff', eyeColor: '#3f84b8', hairStyle: 'wavy' },
      mode: 'skate',
      waypoints: [
        { x: 24.0, y: 0, z: -11.5 },
        { x: 34.0, y: 0, z: -11.5 },
        { x: 34.0, y: 0, z: -2.5 },
        { x: 24.0, y: 0, z: -2.5 },
      ],
      speed: 3.4,
    },
    // 6. Café Lumière Barista greeting guests
    {
      role: 'GIRLFRIEND',
      style: { hairColor: '#4f2c26', coatColor: '#5c2432', scarfColor: '#f4e8d4', eyeColor: '#6b4d3b', hairStyle: 'wavy' },
      mode: 'greet',
      waypoints: [{ x: 26.1, y: 0, z: 20.0 }],
      speed: 0,
      held: 'coffee',
    },
  ];

  const npcs: PatrollingNpc[] = specs.map((spec, idx) => {
    const rig = createAnimeCharacter(spec.role, spec.style, { isNpc: true });
    if (spec.held && spec.held !== 'none') {
      rig.setHeldItem(spec.held);
    }
    const start = { ...spec.waypoints[0] };
    rig.root.position.set(start.x, start.y, start.z);
    const initialYaw = spec.mode === 'greet' ? -Math.PI / 2 : 0;
    rig.root.rotation.y = initialYaw;
    group.add(rig.root);

    return {
      rig,
      mode: spec.mode,
      waypoints: spec.waypoints,
      currentTarget: spec.waypoints.length > 1 ? 1 : 0,
      speed: spec.speed,
      position: start,
      yaw: initialYaw,
      phaseOffset: idx * 0.9,
      waveTimer: 0,
      waveCooldown: 0,
      stuckTimer: 0,
    };
  });
  let frameCounter = 0;

  const separateCircle = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    minDist: number,
  ): { x: number; z: number; pushed: boolean } => {
    const dx = ax - bx;
    const dz = az - bz;
    const d = Math.hypot(dx, dz);
    if (d >= minDist) return { x: ax, z: az, pushed: false };
    const nx = d > 0.0001 ? dx / d : 1;
    const nz = d > 0.0001 ? dz / d : 0;
    const push = minDist - d;
    return { x: ax + nx * push, z: az + nz * push, pushed: true };
  };

  return {
    group,
    update(
      dt: number,
      elapsed: number,
      playerPos: Vec3,
      colliders: readonly AABBCollider[],
      partnerPos?: Vec3,
      isIndoors = false,
    ) {
      group.visible = !isIndoors;
      if (isIndoors) return;

      frameCounter = (frameCounter + 1) % 3;
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

      for (let i = 0; i < npcs.length; i++) {
        const npc = npcs[i];
        const pdx = playerPos.x - npc.position.x;
        const pdz = playerPos.z - npc.position.z;
        const playerDist = Math.hypot(pdx, pdz);

        // Throttle distant NPCs (>30m away) to every 3rd frame for smooth mobile framerate
        if (playerDist > 30 && (i + frameCounter) % 3 !== 0) {
          continue;
        }

        if (npc.waveCooldown > 0) {
          npc.waveCooldown = Math.max(0, npc.waveCooldown - safeDt);
        }

        // Helper ensuring stationary or waving NPCs still never overlap colliders, player, or partner
        const enforceNpcClearance = () => {
          let nx = npc.position.x;
          let nz = npc.position.z;
          for (const c of colliders) {
            if (!c.solid) continue;
            if (npc.position.y + NPC_HEIGHT <= c.minY || npc.position.y >= c.maxY - 0.05) continue;
            const res = resolveCircleVsAABB(nx, nz, NPC_RADIUS, c);
            nx = res.x;
            nz = res.z;
          }
          if (Math.abs(playerPos.y - npc.position.y) < 1.4) {
            const sepP = separateCircle(nx, nz, playerPos.x, playerPos.z, 0.78);
            nx = sepP.x;
            nz = sepP.z;
          }
          if (partnerPos && Math.abs(partnerPos.y - npc.position.y) < 1.4) {
            const sepPartner = separateCircle(nx, nz, partnerPos.x, partnerPos.z, 0.78);
            nx = sepPartner.x;
            nz = sepPartner.z;
          }
          for (const c of colliders) {
            if (!c.solid) continue;
            if (npc.position.y + NPC_HEIGHT <= c.minY || npc.position.y >= c.maxY - 0.05) continue;
            const res = resolveCircleVsAABB(nx, nz, NPC_RADIUS, c);
            nx = res.x;
            nz = res.z;
          }
          npc.position.x = nx;
          npc.position.z = nz;
          npc.rig.root.position.set(nx, npc.position.y, nz);
        };

        // Stationary Café / Market greeters: polite 2-second wave then calm idle
        if (npc.mode === 'greet') {
          enforceNpcClearance();
          if (playerDist < 5.2 && npc.waveTimer <= 0 && npc.waveCooldown <= 0) {
            npc.waveTimer = 2.0;
            npc.waveCooldown = 14.0;
          }
          if (npc.waveTimer > 0) {
            npc.waveTimer = Math.max(0, npc.waveTimer - safeDt);
            const look = Math.atan2(pdx, pdz);
            npc.yaw += shortestAngle(npc.yaw, look) * (1 - Math.exp(-5 * safeDt));
          }
          npc.rig.root.rotation.y = npc.yaw;
          npc.rig.updateAnimation(
            npc.waveTimer > 0 ? 'wave' : 'idle',
            safeDt,
            elapsed + npc.phaseOffset,
            0,
            0,
            0,
          );
          continue;
        }

        // Walking pedestrians: wave for strictly 2 seconds when meeting player, then walk away!
        if (npc.mode === 'patrol') {
          if (npc.waveTimer <= 0 && npc.waveCooldown <= 0 && playerDist < 2.8) {
            npc.waveTimer = 2.0;
            npc.waveCooldown = 16.0;
          }
          if (npc.waveTimer > 0) {
            npc.waveTimer = Math.max(0, npc.waveTimer - safeDt);
            enforceNpcClearance();
            const look = Math.atan2(pdx, pdz);
            npc.yaw += shortestAngle(npc.yaw, look) * (1 - Math.exp(-6 * safeDt));
            npc.rig.root.rotation.y = npc.yaw;
            npc.rig.updateAnimation('wave', safeDt, elapsed + npc.phaseOffset, 0, 0, 0);
            continue;
          }
        }

        const target = npc.waypoints[npc.currentTarget];
        const dx = target.x - npc.position.x;
        const dz = target.z - npc.position.z;
        const dist = Math.hypot(dx, dz);

        const prevX = npc.position.x;
        const prevZ = npc.position.z;

        if (dist < 0.6) {
          npc.currentTarget = (npc.currentTarget + 1) % npc.waypoints.length;
          npc.stuckTimer = 0;
        } else {
          let dirX = dx / dist;
          let dirZ = dz / dist;

          // Smoothly steer sideways around player if blocking the path
          if (playerDist < 1.35) {
            const awayX = -pdx / Math.max(0.05, playerDist);
            const awayZ = -pdz / Math.max(0.05, playerDist);
            // Tangent steer around player
            const sideX = -awayZ;
            const sideZ = awayX;
            dirX = dirX * 0.4 + sideX * 0.65 + awayX * 0.35;
            dirZ = dirZ * 0.4 + sideZ * 0.65 + awayZ * 0.35;
            const norm = Math.hypot(dirX, dirZ) || 1;
            dirX /= norm;
            dirZ /= norm;
          }

          const step = Math.min(dist, npc.speed * safeDt);
          let nextX = npc.position.x + dirX * step;
          let nextZ = npc.position.z + dirZ * step;

          // 1. Solid collision vs ALL world & house objects (benches, trees, lamps, kiosks, walls!)
          for (const c of colliders) {
            if (!c.solid) continue;
            if (npc.position.y + NPC_HEIGHT <= c.minY || npc.position.y >= c.maxY - 0.05) {
              continue;
            }
            const res = resolveCircleVsAABB(nextX, nextZ, NPC_RADIUS, c);
            nextX = res.x;
            nextZ = res.z;
          }

          // 2. Solid separation vs Player & Partner (never pass through you!)
          if (Math.abs(playerPos.y - npc.position.y) < 1.4) {
            const sepP = separateCircle(nextX, nextZ, playerPos.x, playerPos.z, 0.78);
            nextX = sepP.x;
            nextZ = sepP.z;
          }
          if (partnerPos && Math.abs(partnerPos.y - npc.position.y) < 1.4) {
            const sepPartner = separateCircle(nextX, nextZ, partnerPos.x, partnerPos.z, 0.78);
            nextX = sepPartner.x;
            nextZ = sepPartner.z;
          }

          // 3. Solid separation vs EVERY other NPC (never pass through each other!)
          for (let j = 0; j < npcs.length; j++) {
            if (j === i) continue;
            const other = npcs[j];
            if (Math.abs(other.position.y - npc.position.y) > 1.4) continue;
            const sepOther = separateCircle(nextX, nextZ, other.position.x, other.position.z, 0.78);
            nextX = sepOther.x;
            nextZ = sepOther.z;
          }

          // Final collider safety pass so separation never pushes an NPC inside a wall/bench
          for (const c of colliders) {
            if (!c.solid) continue;
            if (npc.position.y + NPC_HEIGHT <= c.minY || npc.position.y >= c.maxY - 0.05) continue;
            const res = resolveCircleVsAABB(nextX, nextZ, NPC_RADIUS, c);
            nextX = res.x;
            nextZ = res.z;
          }

          npc.position.x = nextX;
          npc.position.z = nextZ;

          const moved = Math.hypot(nextX - prevX, nextZ - prevZ);
          if (moved < npc.speed * safeDt * 0.2) {
            npc.stuckTimer += safeDt;
            if (npc.stuckTimer > 1.8) {
              npc.currentTarget = (npc.currentTarget + 1) % npc.waypoints.length;
              npc.stuckTimer = 0;
            }
          } else {
            npc.stuckTimer = 0;
            const moveYaw = Math.atan2(nextX - prevX, nextZ - prevZ);
            npc.yaw += shortestAngle(npc.yaw, moveYaw) * (1 - Math.exp(-7 * safeDt));
          }
        }

        npc.rig.root.position.set(npc.position.x, npc.position.y, npc.position.z);
        npc.rig.root.rotation.y = npc.yaw;
        npc.rig.updateAnimation(
          npc.mode === 'skate' ? 'skate' : 'walk',
          safeDt,
          elapsed + npc.phaseOffset,
          npc.speed,
          0,
          0,
        );
      }
    },
    getNpcPositions() {
      return npcs.map((n) => n.position);
    },
    dispose() {
      npcs.forEach((n) => n.rig.dispose());
    },
  };
}
