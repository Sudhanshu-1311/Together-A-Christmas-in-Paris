import * as THREE from 'three';
import type { AABBCollider, Vec3 } from '../types/game';
import { computeCameraObstructionT } from '../physics/collision';

const _targetPos = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();

/** Full vertical look range: -88° (straight up at sky/Eiffel Tower) to +85° (overhead view) */
const MIN_PITCH = -Math.PI / 2 + 0.035; // ~ -88.0° (looking virtually 90° straight UP!)
const MAX_PITCH = Math.PI / 2 - 0.08;   // ~ +85.4° (looking down from above)

/**
 * Smooth exponentially damped 3rd-person orbit camera with full ~90° vertical look
 * (both looking straight up at the sky/Eiffel Tower and down from above),
 * solid-wall pull-in, and scenic title-screen tour.
 */
export class ThirdPersonCamera {
  public yaw = 0; // 0 => camera sits at +Z looking toward -Z (Eiffel Tower vista)
  public pitch = 0.14;
  public distance = 5.8;

  private currentPos = new THREE.Vector3(6.0, 5.8, 14.2);
  private currentLook = new THREE.Vector3(-3.8, 8.6, -24.0);
  private initialized = false;
  private needsSnap = false;

  resetBehindPlayer(playerYaw: number): void {
    this.yaw = playerYaw - Math.PI;
    this.pitch = 0.14;
    this.distance = 5.8;
    this.needsSnap = true;
  }

  snapToCurrentAngle(): void {
    this.needsSnap = true;
  }

  applyInput(lookDeltaX: number, lookDeltaY: number, zoomDelta: number): void {
    this.yaw += lookDeltaX;
    this.pitch = THREE.MathUtils.clamp(this.pitch + lookDeltaY, MIN_PITCH, MAX_PITCH);
    this.distance = THREE.MathUtils.clamp(this.distance + zoomDelta, 2.6, 11.5);
  }

  /**
   * Scenic slow orbit framing the Paris Christmas Plaza and clear Eiffel Tower vista on the right,
   * positioned cleanly clear of streetlamps and kiosks.
   */
  updateTitleTour(camera: THREE.PerspectiveCamera, elapsed: number, dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    const sway = Math.sin(elapsed * 0.15) * 0.16;
    _desiredPos.set(
      5.8 + Math.sin(sway) * 3.4,
      5.8 + Math.sin(elapsed * 0.22) * 0.28,
      13.6 + Math.cos(sway) * 1.6,
    );
    _targetPos.set(-3.6, 8.8, -24.0);

    if (!this.initialized) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_targetPos);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-3.5 * safeDt);
      this.currentPos.lerp(_desiredPos, k);
      this.currentLook.lerp(_targetPos, k);
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
  }

  public lastCameraDistance = 5.8;

  /**
   * Third-person damped follow camera with full ~90° vertical look capability and smart
   * close-wall avoidance: when backed right against a wall or lying on a bed indoors, smoothly
   * preserves BOTH horizontal yaw and vertical pitch instead of locking vertically or jamming inside hair!
   */
  updateGameplay(
    camera: THREE.PerspectiveCamera,
    playerPos: Vec3,
    isRunning: boolean,
    colliders: readonly AABBCollider[],
    dt: number,
    options?: {
      anchorHeightOffset?: number;
      floorClearOffset?: number;
      isLying?: boolean;
    },
  ): void {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);

    const anchorHeightOffset = options?.anchorHeightOffset ?? 1.48;
    const floorClearOffset = options?.floorClearOffset ?? 0.55;
    const isLying = options?.isLying ?? false;

    const anchorX = playerPos.x;
    const anchorY = playerPos.y + anchorHeightOffset;
    const anchorZ = playerPos.z;

    // Horizontal forward unit vector (direction camera looks on XZ)
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    // Spherical orbit offset around player (full 3D horizontal + vertical orbit)
    const horizDist = Math.cos(this.pitch) * this.distance;
    const rawOffsetY = Math.sin(this.pitch) * this.distance;

    // Keep camera above floor even when looking sharply upward (negative pitch)
    const floorClearY = playerPos.y + floorClearOffset;
    let desiredX = anchorX - forwardX * Math.max(horizDist, 0.35);
    let desiredY = anchorY + rawOffsetY + (isLying ? 0.08 : 0.25);
    let desiredZ = anchorZ - forwardZ * Math.max(horizDist, 0.35);

    if (desiredY < floorClearY) {
      const compress = Math.max(0.36, Math.cos(this.pitch));
      desiredX = anchorX - forwardX * (this.distance * compress);
      desiredZ = anchorZ - forwardZ * (this.distance * compress);
      desiredY = floorClearY;
    }

    const castRay = (
      ox: number,
      oy: number,
      oz: number,
      dx: number,
      dy: number,
      dz: number,
    ): { x: number; y: number; z: number; dist: number; t: number } => {
      const hitT = computeCameraObstructionT(
        { x: ox, y: oy, z: oz },
        { x: dx, y: dy, z: dz },
        colliders,
        0.22,
      );
      const safeT = Math.max(0.12, hitT - 0.03);
      const rx = ox + (dx - ox) * safeT;
      const ry = oy + (dy - oy) * safeT;
      const rz = oz + (dz - oz) * safeT;
      const dist = Math.hypot(rx - anchorX, ry - anchorY, rz - anchorZ);
      return { x: rx, y: ry, z: rz, dist, t: hitT };
    };

    // 1. Primary spherical orbit ray directly behind player
    let best = castRay(anchorX, anchorY, anchorZ, desiredX, desiredY, desiredZ);

    // 2. If a nearby wall/object forces the camera closer than 1.55m, probe side-shoulder angles
    // WHILE PRESERVING vertical pitch so vertical rotation ALWAYS responds smoothly (including on bed!)
    const pitchLift = Math.sin(this.pitch) * 1.65;
    if (best.dist < (isLying ? 1.15 : 1.55)) {
      const sideY = Math.max(floorClearY, anchorY + pitchLift + (isLying ? 0.1 : 0.3));
      const candidates: Array<[number, number, number]> = [
        // Right shoulder offset & side swing (preserving vertical pitch!)
        [anchorX + rightX * 1.15 - forwardX * 1.45, sideY, anchorZ + rightZ * 1.15 - forwardZ * 1.45],
        // Left shoulder offset & side swing (preserving vertical pitch!)
        [anchorX - rightX * 1.15 - forwardX * 1.45, sideY, anchorZ - rightZ * 1.15 - forwardZ * 1.45],
        // Pure right-side profile clearance
        [anchorX + rightX * 1.65 - forwardX * 0.45, sideY, anchorZ + rightZ * 1.65 - forwardZ * 0.45],
        // Pure left-side profile clearance
        [anchorX - rightX * 1.65 - forwardX * 0.45, sideY, anchorZ - rightZ * 1.65 - forwardZ * 0.45],
        // Pitch-aware elevated fallback inside tight corners
        [anchorX - forwardX * 1.15, Math.max(floorClearY, anchorY + Math.max(0.55, pitchLift + 0.65)), anchorZ - forwardZ * 1.15],
      ];

      for (const [cx, cy, cz] of candidates) {
        const probe = castRay(anchorX, anchorY, anchorZ, cx, cy, cz);
        if (probe.dist > best.dist + 0.12) {
          best = probe;
        }
      }
    }

    // 3. Enforce minimum eye clearance from head center (0.95m over shoulder) if still squeezed
    if (best.dist < 0.95) {
      const sideSign = best.x - anchorX >= 0 ? 1 : -1;
      const pushX = anchorX + rightX * (0.58 * sideSign) - forwardX * 0.68;
      const pushY = Math.max(floorClearY, anchorY + pitchLift * 0.45 + 0.34);
      const pushZ = anchorZ + rightZ * (0.58 * sideSign) - forwardZ * 0.68;
      const fallback = castRay(anchorX, anchorY, anchorZ, pushX, pushY, pushZ);
      if (fallback.dist >= best.dist) {
        best = fallback;
      }
    }

    _desiredPos.set(best.x, best.y, best.z);
    this.lastCameraDistance = best.dist;

    // Look target: when pitch < 0 (looking upward), tilt gaze cleanly upward up to ~88°;
    // when pitch >= 0 (level or looking downward from above), aim smoothly at the character/couple!
    if (this.pitch < 0) {
      const upAngle = -this.pitch;
      const lookRayDist = 14.0;
      _targetPos.set(
        _desiredPos.x + forwardX * Math.cos(upAngle) * lookRayDist,
        _desiredPos.y + Math.sin(upAngle) * lookRayDist,
        _desiredPos.z + forwardZ * Math.cos(upAngle) * lookRayDist,
      );
    } else {
      _targetPos.set(anchorX, anchorY + (isLying ? 0.0 : 0.14), anchorZ);
    }

    if (this.needsSnap) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_targetPos);
      this.needsSnap = false;
    } else {
      const curDistSq =
        (this.currentPos.x - anchorX) ** 2 +
        (this.currentPos.y - anchorY) ** 2 +
        (this.currentPos.z - anchorZ) ** 2;
      const desDistSq =
        (_desiredPos.x - anchorX) ** 2 +
        (_desiredPos.y - anchorY) ** 2 +
        (_desiredPos.z - anchorZ) ** 2;

      if (best.t < 0.98 && desDistSq < curDistSq - 0.04) {
        const kPull = 1 - Math.exp(-22.0 * safeDt);
        this.currentPos.lerp(_desiredPos, kPull);
      } else {
        const kPos = 1 - Math.exp(-9.5 * safeDt);
        this.currentPos.lerp(_desiredPos, kPos);
      }
      const kLook = 1 - Math.exp(-16.0 * safeDt);
      this.currentLook.lerp(_targetPos, kLook);
    }

    const targetFov = isRunning ? 60 : 54;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, safeDt);
      camera.updateProjectionMatrix();
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
  }
}
