import test from 'node:test';
import assert from 'node:assert/strict';
import { isPositionClear, resolvePartnerFollowPosition } from './collision';
import { computeIndoorIllumination } from '../environment/indoorLighting';
import type { AABBCollider, FloorSurface, HouseObjectStates } from '../types/game';

const BASE_DARK_HOUSE: HouseObjectStates = {
  frontDoorOpen: false,
  bathroomDoorOpen: false,
  balconyDoorOpen: false,
  curtainsOpen: false,
  windowsOpen: false,
  livingLightsOn: false,
  bedroomLightsOn: false,
  tvOn: false,
  fireplaceOn: false,
  fridgeOpen: false,
  stoveCooking: false,
  showerOn: false,
  wardrobeOpen: false,
  houseTreeLightsOn: false,
  gardenWaterLevel: 1,
  gardenSnowmanStage: 1,
};

test('computeIndoorIllumination drops to near-dark when all interior lights and windows are off/closed', () => {
  const darkNight = computeIndoorIllumination(BASE_DARK_HOUSE, 'night', true, 0);
  assert.equal(darkNight.artificialLight, 0);
  assert.equal(darkNight.daylightLeak, 0);
  assert.equal(darkNight.level, 0);

  const darkAfternoonClosed = computeIndoorIllumination(BASE_DARK_HOUSE, 'afternoon', false, 0);
  assert.equal(darkAfternoonClosed.level, 0);

  const afternoonOpenWindows = computeIndoorIllumination(BASE_DARK_HOUSE, 'afternoon', true, 1);
  assert.ok(afternoonOpenWindows.daylightLeak > 0.25);
  assert.ok(afternoonOpenWindows.level > 0.25);

  const litBedroom = computeIndoorIllumination(
    { ...BASE_DARK_HOUSE, bedroomLightsOn: true },
    'night',
    true,
    0,
  );
  assert.equal(litBedroom.level, 1.0, 'Bedroom must stay full warm brightness whenever bedroom lights are ON');

  const litLiving = computeIndoorIllumination(
    { ...BASE_DARK_HOUSE, livingLightsOn: true },
    'night',
    false,
    0,
  );
  assert.equal(litLiving.level, 1.0, 'Living room / kitchen must stay full warm brightness whenever living lights are ON');
});

test('resolvePartnerFollowPosition keeps side-by-side in open space and switches to collision-free single-file on narrow stairs', () => {
  const openFloors: FloorSurface[] = [];
  const openRes = resolvePartnerFollowPosition({
    playerPos: { x: 0, y: 0, z: 6.0 },
    playerYaw: 0,
    currentPartnerPos: { x: 0.54, y: 0, z: 6.0 },
    partnerSide: 1,
    colliders: [],
    floorSurfaces: openFloors,
    dt: 0.05,
  });
  assert.equal(openRes.mode, 'side_by_side');
  assert.ok(Math.abs(openRes.position.x - 0.54) < 0.05);

  // Narrow corridor / staircase walls boxing in x = -7.6 .. -5.8
  const stairWalls: AABBCollider[] = [
    {
      id: 'west_wall',
      label: 'West Wall',
      minX: -8.2,
      maxX: -7.55,
      minY: 0,
      maxY: 7.4,
      minZ: 28,
      maxZ: 40,
      solid: true,
    },
    {
      id: 'stair_rail',
      label: 'Stair Rail',
      minX: -5.85,
      maxX: -5.45,
      minY: 0,
      maxY: 7.4,
      minZ: 31,
      maxZ: 38,
      solid: true,
    },
  ];

  const narrowRes = resolvePartnerFollowPosition({
    playerPos: { x: -6.7, y: 1.5, z: 34.5 },
    playerYaw: 0,
    currentPartnerPos: { x: -6.7, y: 1.3, z: 33.8 },
    partnerSide: 1,
    colliders: stairWalls,
    floorSurfaces: [
      {
        id: 'stair_ramp',
        minX: -7.6,
        maxX: -5.8,
        minZ: 31.2,
        maxZ: 38.2,
        elevation: 0,
        rampAxis: 'z',
        rampStartY: 0,
        rampEndY: 3.8,
      },
    ],
    dt: 0.05,
  });

  // Partner must NOT clip into either stair wall!
  assert.equal(
    isPositionClear(narrowRes.position, 0.32, 1.65, stairWalls),
    true,
    'Partner position on stairs must remain 100% outside solid walls',
  );
  assert.ok(narrowRes.position.x > -7.55 + 0.3 && narrowRes.position.x < -5.85 - 0.3);
});

test('2nd-floor double bed blocks walking without trapping sleeping camera ray while roof slab still clamps camera', async () => {
  const { computeCameraObstructionT } = await import('./collision');
  const bedAndRoof: AABBCollider[] = [
    {
      id: 'house_bed',
      label: 'Romantic Double Bed',
      minX: 0.4,
      maxX: 3.2,
      minY: 3.8,
      maxY: 4.75,
      minZ: 36.2,
      maxZ: 38.7,
      solid: true,
    },
    {
      id: 'house_roof_ceiling_slab',
      label: 'Roof Ceiling',
      minX: -8.1,
      maxX: 8.1,
      minY: 7.48,
      maxY: 7.95,
      minZ: 27.9,
      maxZ: 40.1,
      solid: true,
    },
  ];
  const clearT = computeCameraObstructionT(
    { x: 1.78, y: 4.84, z: 37.35 },
    { x: 3.0, y: 6.41, z: 34.61 },
    bedAndRoof,
    0.22,
  );
  assert.equal(clearT, 1.0, 'Camera ray orbiting above 2nd-floor bed must stay completely unobstructed');

  const roofClampT = computeCameraObstructionT(
    { x: 1.78, y: 4.84, z: 37.35 },
    { x: 1.78, y: 8.6, z: 37.35 },
    bedAndRoof,
    0.22,
  );
  assert.ok(roofClampT < 0.8, 'Roof ceiling slab must still clamp extreme upward camera rays indoors');
});

