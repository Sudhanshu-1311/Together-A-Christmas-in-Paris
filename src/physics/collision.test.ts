import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraObstructionT,
  findNearestAnchor,
  isPointInZone,
  isPositionClear,
  resolveCircleVsAABB,
  sampleFloorElevation,
  stepCharacterPhysics,
  type WorldBounds,
} from './collision';
import type { AABBCollider, FloorSurface, FurnitureAnchor } from '../types/game';

const BOUNDS: WorldBounds = { minX: -65, maxX: 65, minZ: -65, maxZ: 65 };

const WALL_BOX: AABBCollider = {
  id: 'wall_north',
  label: 'Stone Wall',
  minX: -5,
  maxX: 5,
  minY: 0,
  maxY: 3,
  minZ: -2,
  maxZ: -1,
  solid: true,
};

test('resolveCircleVsAABB prevents player from entering a solid wall', () => {
  const res = resolveCircleVsAABB(0, -0.8, 0.4, WALL_BOX);
  assert.equal(res.collided, true);
  assert.ok(res.z >= WALL_BOX.maxZ + 0.399, `expected z >= -0.6, got ${res.z}`);
});

test('stepCharacterPhysics blocks movement through walls and allows open doors', () => {
  const closedDoor: AABBCollider = {
    id: 'front_door',
    label: 'Front Door',
    minX: -1,
    maxX: 1,
    minY: 0,
    maxY: 2.5,
    minZ: 28,
    maxZ: 28.4,
    solid: true,
  };

  let pos = { x: 0, y: 0, z: 27.2 };
  let vel = { x: 0, y: 0, z: 0 };
  let grounded: boolean = true;

  for (let i = 0; i < 30; i++) {
    const out = stepCharacterPhysics({
      position: pos,
      velocity: vel,
      grounded,
      desiredVx: 0,
      desiredVz: 4,
      jumpRequested: false,
      dt: 0.03,
      playerRadius: 0.38,
      playerHeight: 1.65,
      colliders: [closedDoor],
      worldBounds: BOUNDS,
    });
    pos = out.position;
    vel = out.velocity;
    grounded = out.grounded;
  }
  assert.ok(pos.z <= closedDoor.minZ - 0.37, `clipped closed door: z=${pos.z}`);

  // Open door -> player walks straight through
  closedDoor.solid = false;
  for (let i = 0; i < 30; i++) {
    const out = stepCharacterPhysics({
      position: pos,
      velocity: vel,
      grounded,
      desiredVx: 0,
      desiredVz: 4,
      jumpRequested: false,
      dt: 0.03,
      playerRadius: 0.38,
      playerHeight: 1.65,
      colliders: [closedDoor],
      worldBounds: BOUNDS,
    });
    pos = out.position;
    vel = out.velocity;
    grounded = out.grounded;
  }
  assert.ok(pos.z > 29.5, `expected player to pass through open door, z=${pos.z}`);
});

test('sampleFloorElevation climbs staircase ramp cleanly onto 2nd floor without snapping from ground', () => {
  const surfaces: FloorSurface[] = [
    {
      id: 'stairs',
      minX: -7,
      maxX: -5,
      minZ: 30,
      maxZ: 36,
      elevation: 0,
      rampAxis: 'z',
      rampStartY: 0,
      rampEndY: 3.8,
    },
    {
      id: 'second_floor',
      minX: -8,
      maxX: 8,
      minZ: 28,
      maxZ: 40,
      elevation: 3.8,
    },
  ];

  // Standing on ground floor under 2nd floor stays at y = 0
  assert.equal(sampleFloorElevation(0, 34, 0, surfaces), 0);

  // Walking up the stair ramp rises smoothly
  let y = 0;
  for (let z = 30; z <= 36; z += 0.5) {
    y = sampleFloorElevation(-6, z, y, surfaces);
  }
  assert.ok(Math.abs(y - 3.8) < 0.01, `expected top of stairs y=3.8, got ${y}`);

  // Stepping onto 2nd floor retains elevation 3.8
  assert.equal(sampleFloorElevation(0, 34, y, surfaces), 3.8);
});

test('stepCharacterPhysics applies smooth ice-skating glide inertia on ice rink', () => {
  const res = stepCharacterPhysics({
    position: { x: 28, y: 0, z: -8 },
    velocity: { x: 5.0, y: 0, z: 0 },
    grounded: true,
    desiredVx: 0,
    desiredVz: 0,
    jumpRequested: false,
    dt: 0.03,
    playerRadius: 0.38,
    playerHeight: 1.65,
    colliders: [],
    worldBounds: BOUNDS,
    onIce: true,
  });

  // On ice, releasing movement glides forward with momentum rather than halting instantaneously
  assert.ok(res.velocity.x > 4.2 && res.velocity.x < 5.0, `expected smooth glide, got vx=${res.velocity.x}`);
});

test('stepCharacterPhysics jump rises and lands cleanly without falling through ground', () => {
  const takeoff = stepCharacterPhysics({
    position: { x: 0, y: 0, z: 4 },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    desiredVx: 0,
    desiredVz: 0,
    jumpRequested: true,
    dt: 0.016,
    playerRadius: 0.38,
    playerHeight: 1.65,
    colliders: [],
    worldBounds: BOUNDS,
  });

  assert.equal(takeoff.grounded, false);
  assert.ok(takeoff.position.y > 0);

  let pos = takeoff.position;
  let vel = takeoff.velocity;
  let grounded: boolean = takeoff.grounded;
  for (let i = 0; i < 80; i++) {
    const next = stepCharacterPhysics({
      position: pos,
      velocity: vel,
      grounded,
      desiredVx: 0,
      desiredVz: 0,
      jumpRequested: false,
      dt: 0.02,
      playerRadius: 0.38,
      playerHeight: 1.65,
      colliders: [],
      worldBounds: BOUNDS,
    });
    pos = next.position;
    vel = next.velocity;
    grounded = next.grounded;
  }

  assert.equal(grounded, true);
  assert.equal(pos.y, 0);
});

test('isPositionClear, isPointInZone, findNearestAnchor and computeCameraObstructionT work accurately', () => {
  assert.equal(isPositionClear({ x: 0, y: 0, z: 5 }, 0.38, 1.65, [WALL_BOX]), true);
  assert.equal(isPositionClear({ x: 0, y: 0, z: -1.5 }, 0.38, 1.65, [WALL_BOX]), false);

  const rink = { id: 'rink', label: 'Ice Rink', minX: 20, maxX: 38, minZ: -16, maxZ: -2 };
  assert.equal(isPointInZone(28, -9, rink), true);
  assert.equal(isPointInZone(0, 0, rink), false);

  const anchors: FurnitureAnchor[] = [
    {
      id: 'sofa_left',
      label: 'Living Room Sofa',
      kind: 'sofa',
      seatPosition: { x: -3, y: 0, z: 33 },
      facingYaw: 0,
      exitPosition: { x: -3, y: 0, z: 34.2 },
      interactRadius: 2.2,
    },
  ];
  assert.equal(findNearestAnchor({ x: -2.5, y: 0, z: 33.8 }, anchors)?.id, 'sofa_left');
  // Standing on 2nd floor should not trigger ground-floor sofa
  assert.equal(findNearestAnchor({ x: -2.5, y: 3.8, z: 33.8 }, anchors), null);

  const t = computeCameraObstructionT(
    { x: 0, y: 1.5, z: 2 },
    { x: 0, y: 1.8, z: -5 },
    [WALL_BOX],
  );
  assert.ok(t < 0.6 && t > 0.2, `expected pull-in t between 0.2 and 0.6, got ${t}`);

  // Standing tightly against a wall (origin inside wall padding) must pull camera in, never skip wall
  const tightT = computeCameraObstructionT(
    { x: 0, y: 1.5, z: -0.92 },
    { x: 0, y: 1.8, z: -4.5 },
    [WALL_BOX],
  );
  assert.ok(tightT <= 0.1, `expected tight wall pull-in <= 0.1, got ${tightT}`);

  // Ceiling slab blocks upward camera ray
  const ceiling: AABBCollider = {
    id: 'ceiling_slab',
    label: 'Ceiling',
    minX: -8,
    maxX: 8,
    minY: 3.55,
    maxY: 3.85,
    minZ: 28,
    maxZ: 40,
    solid: true,
  };
  const ceilT = computeCameraObstructionT(
    { x: 0, y: 2.0, z: 34 },
    { x: 0, y: 5.0, z: 34 },
    [ceiling],
  );
  assert.ok(ceilT < 0.6, `expected ceiling pull-in < 0.6, got ${ceilT}`);
});
