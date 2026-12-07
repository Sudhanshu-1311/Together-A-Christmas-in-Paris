import type { HouseObjectStates, TimeOfDay } from '../types/game';

export interface IndoorLightBudget {
  /** Overall normalized indoor illumination (0 = dark cozy room, 1 = fully lit) */
  level: number;
  /** Ambient daylight leaking through open windows/curtains/balcony door (0..0.55) */
  daylightLeak: number;
  /** Artificial lamp / fireplace / TV / tree light contribution (0..1) */
  artificialLight: number;
}

/**
 * Pure calculation for Private House interior brightness.
 * When all interior lights (living lamps, bedroom lamps, fireplace, TV, indoor tree) are OFF,
 * the house genuinely darkens — especially at night or with windows & curtains closed!
 */
export function computeIndoorIllumination(
  houseStates: HouseObjectStates,
  timeOfDay: TimeOfDay,
  isUpperFloor: boolean,
  openWindowRatio?: number,
): IndoorLightBudget {
  // When the active floor's lights are ON, the house stays bright, warm, and cozy (NEVER dark!).
  // Only when lights are turned OFF does the room genuinely darken.
  const primaryFloorLightOn = isUpperFloor
    ? houseStates.bedroomLightsOn
    : houseStates.livingLightsOn;

  if (primaryFloorLightOn) {
    return { level: 1.0, daylightLeak: 0, artificialLight: 1.0 };
  }

  let artificial = 0;
  if (isUpperFloor) {
    if (houseStates.livingLightsOn) artificial += 0.04;
    if (houseStates.fireplaceOn) artificial += 0.03;
  } else {
    if (houseStates.fireplaceOn) artificial += 0.18;
    if (houseStates.tvOn) artificial += 0.1;
    if (houseStates.houseTreeLightsOn) artificial += 0.1;
    if (houseStates.bedroomLightsOn) artificial += 0.03;
  }
  const artificialLight = Math.min(1, artificial);

  // Outdoor daylight only enters when windows/curtains/balcony doors are open during daytime
  const exteriorBrightness =
    timeOfDay === 'afternoon'
      ? 0.42
      : timeOfDay === 'morning'
        ? 0.34
        : timeOfDay === 'sunset'
          ? 0.16
          : 0.03;

  const winRatio =
    openWindowRatio !== undefined
      ? Math.max(0, Math.min(1, openWindowRatio))
      : houseStates.windowsOpen || houseStates.curtainsOpen
        ? 0.75
        : 0;

  const doorOpenBonus = isUpperFloor
    ? houseStates.balconyDoorOpen
      ? 0.35
      : 0
    : houseStates.frontDoorOpen
      ? 0.25
      : 0;

  const openingFactor = Math.min(1, winRatio * 0.85 + doorOpenBonus);
  const daylightLeak = exteriorBrightness * openingFactor;

  const level = Math.max(0, Math.min(1, artificialLight + daylightLeak));
  return { level, daylightLeak, artificialLight };
}
