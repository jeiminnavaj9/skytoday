// Combustion (asta): a planet too close to the Sun.
import { angularDistance } from './angles.js';

/** Default orbs in degrees; `retrograde` applies when the planet is retrograde. */
export const DEFAULT_COMBUSTION_ORBS = {
  moon: { direct: 12 },
  mars: { direct: 17 },
  mercury: { direct: 14, retrograde: 12 },
  jupiter: { direct: 11 },
  venus: { direct: 10, retrograde: 8 },
  saturn: { direct: 15 },
};

/**
 * Whether a graha is combust. The Sun, Rahu and Ketu never are.
 * `point` is { id, sidereal, retrograde }; `sunLongitude` is the Sun's longitude
 * (sidereal or tropical, as long as it matches `point`).
 */
export function isCombust(point, sunLongitude, orbs = DEFAULT_COMBUSTION_ORBS) {
  const orb = orbs[point.id];
  if (!orb) return false;
  const limit = point.retrograde && orb.retrograde != null ? orb.retrograde : orb.direct;
  return angularDistance(point.sidereal, sunLongitude) <= limit;
}
