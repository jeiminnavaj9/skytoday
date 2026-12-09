// Geocentric positions of the nine grahas, tropical and sidereal.
import {
  Body, MakeTime, SunPosition, EclipticGeoMoon, Ecliptic, GeoVector,
  GeoMoonState, Rotation_EQJ_ECT, RotateState, e_tilt,
} from 'astronomy-engine';
import { norm360, norm180 } from './angles.js';
import { ayanamsa } from './ayanamsa.js';

/** The nine grahas, in the traditional order. */
export const GRAHA_IDS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

const PLANET_BODIES = {
  mars: Body.Mars,
  mercury: Body.Mercury,
  jupiter: Body.Jupiter,
  venus: Body.Venus,
  saturn: Body.Saturn,
};

/**
 * Mean lunar ascending node (Meeus, Astronomical Algorithms, eq. 47.7),
 * referred to the mean equinox of date, plus nutation so it is on the same
 * (true equinox of date) footing as the other apparent longitudes.
 */
export function meanNode(date) {
  const time = MakeTime(date);
  const T = time.tt / 36525;
  const omega =
    125.0445479 -
    1934.1362891 * T +
    0.0020754 * T ** 2 +
    T ** 3 / 467441 -
    T ** 4 / 60616000;
  return norm360(omega + e_tilt(time).dpsi / 3600);
}

/**
 * True (osculating) lunar ascending node: where the plane of the Moon's
 * instantaneous geocentric orbit crosses the true ecliptic of date.
 */
export function trueNode(date) {
  const time = MakeTime(date);
  const s = RotateState(Rotation_EQJ_ECT(time), GeoMoonState(time));
  // Orbital angular momentum h = r × v; the ascending node lies along z × h.
  const hx = s.y * s.vz - s.z * s.vy;
  const hy = s.z * s.vx - s.x * s.vz;
  return norm360((Math.atan2(hx, -hy) * 180) / Math.PI);
}

/**
 * Apparent geocentric tropical longitude (true ecliptic and equinox of date),
 * in degrees.
 */
export function tropicalLongitude(id, date, { node = 'true' } = {}) {
  switch (id) {
    case 'sun':
      return SunPosition(date).elon;
    case 'moon':
      return EclipticGeoMoon(date).lon;
    case 'rahu':
      return node === 'mean' ? meanNode(date) : trueNode(date);
    case 'ketu':
      return norm360(tropicalLongitude('rahu', date, { node }) + 180);
    default: {
      const body = PLANET_BODIES[id];
      if (!body) throw new Error(`Unknown graha: ${id}`);
      return norm360(Ecliptic(GeoVector(body, date, true)).elon);
    }
  }
}

/**
 * Sidereal longitude of one graha, in degrees.
 * Options: { ayanamsa: 'lahiri', node: 'true' | 'mean' }
 */
export function siderealLongitude(id, date, { ayanamsa: ayanamsaId = 'lahiri', node = 'true' } = {}) {
  return norm360(tropicalLongitude(id, date, { node }) - ayanamsa(date, ayanamsaId).true);
}

// Half-width of the central difference used for speed, in days.
const SPEED_STEP_DAYS = 0.25;

function addDays(date, days) {
  return new Date(date.getTime() + days * 86400000);
}

/**
 * Positions of all nine grahas at one instant.
 *
 * Options: { ayanamsa: 'lahiri', node: 'true' | 'mean' }
 *
 * Returns {
 *   date, ayanamsa: { id, mean, true },
 *   points: [{ id, tropical, sidereal, speed, retrograde }]
 * }
 * All angles are in degrees; speed is degrees per day (sidereal).
 */
export function grahaPositions(date, { ayanamsa: ayanamsaId = 'lahiri', node = 'true' } = {}) {
  const ayan = ayanamsa(date, ayanamsaId);
  const before = addDays(date, -SPEED_STEP_DAYS);
  const after = addDays(date, SPEED_STEP_DAYS);
  const ayanBefore = ayanamsa(before, ayanamsaId).true;
  const ayanAfter = ayanamsa(after, ayanamsaId).true;

  const points = GRAHA_IDS.map((id) => {
    const tropical = tropicalLongitude(id, date, { node });
    const sidereal = norm360(tropical - ayan.true);
    const sidBefore = tropicalLongitude(id, before, { node }) - ayanBefore;
    const sidAfter = tropicalLongitude(id, after, { node }) - ayanAfter;
    const speed = norm180(sidAfter - sidBefore) / (2 * SPEED_STEP_DAYS);
    return { id, tropical, sidereal, speed, retrograde: speed < 0 };
  });

  return { date, ayanamsa: { id: ayanamsaId, ...ayan }, points };
}
