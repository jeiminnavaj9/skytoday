// Ayanamsa: the angle between the tropical and sidereal zodiacs.
// Pure module: depends only on Astronomy Engine's time and nutation functions.
import { MakeTime, e_tilt } from 'astronomy-engine';

const JD_J2000 = 2451545.0;

/**
 * Ayanamsa definitions: a reference epoch (Julian date, TT) and the MEAN
 * ayanamsa at that epoch (degrees, without nutation). The ayanamsa at another
 * time is that value plus the general precession in longitude between the two.
 *
 * Lahiri (Chitrapaksha): the Indian Ephemeris value for 1956-03-21 0h is
 * 23°15′00.658″ including nutation; with nutation removed that is
 * 23.245524743° mean. This is the same definition other software uses.
 */
export const AYANAMSAS = {
  lahiri: {
    name: 'Lahiri (Chitrapaksha)',
    epochJD: 2435553.5,
    meanAtEpoch: 23.250182778 - 0.004658035,
  },
};

/**
 * General precession in longitude p_A, IAU 2006 (Capitaine et al. 2003),
 * in degrees, for T Julian centuries (TT) from J2000.
 */
export function generalPrecession(T) {
  const arcsec =
    5028.796195 * T +
    1.1054348 * T ** 2 +
    0.00007964 * T ** 3 -
    0.000023857 * T ** 4 -
    0.0000000383 * T ** 5;
  return arcsec / 3600;
}

function centuriesTT(time) {
  return time.tt / 36525;
}

/** Nutation in longitude (Δψ) in degrees. */
export function nutationInLongitude(date) {
  return e_tilt(MakeTime(date)).dpsi / 3600;
}

/**
 * Ayanamsa at a given instant.
 * Returns { mean, true } in degrees: `true` includes nutation and is the one
 * to subtract from apparent tropical longitudes.
 */
export function ayanamsa(date, id = 'lahiri') {
  const def = AYANAMSAS[id];
  if (!def) throw new Error(`Unknown ayanamsa: ${id}`);
  const time = MakeTime(date);
  const T = centuriesTT(time);
  const T0 = (def.epochJD - JD_J2000) / 36525;
  const mean = def.meanAtEpoch + generalPrecession(T) - generalPrecession(T0);
  const dpsi = e_tilt(time).dpsi / 3600;
  return { mean, true: mean + dpsi };
}
