// Angle helpers. Pure functions: no DOM, no Astronomy Engine, safe to import from tests.

/** Normalise an angle to the range [0, 360). */
export function norm360(deg) {
  const r = deg % 360;
  // `+ 0` turns -0 into 0.
  return (r < 0 ? r + 360 : r) + 0;
}

/** Normalise an angle to the range [-180, 180). */
export function norm180(deg) {
  return norm360(deg + 180) - 180;
}

/**
 * Split an angle into degrees, minutes and seconds, rounded to the nearest
 * whole second (or to `secondDecimals` places), with carries handled so
 * 10.9999999° gives 11° 0′ 0″, not 10° 59′ 60″.
 * Returns { sign: 1 | -1, d, m, s }.
 */
export function toDMS(deg, secondDecimals = 0) {
  const sign = deg < 0 ? -1 : 1;
  const factor = 10 ** secondDecimals;
  // Work in whole units of (1 / factor) arcseconds to avoid float carry bugs.
  const units = Math.round(Math.abs(deg) * 3600 * factor);
  const totalSeconds = units / factor;
  const d = Math.floor(units / (3600 * factor));
  const m = Math.floor((units - d * 3600 * factor) / (60 * factor));
  const s = (units - d * 3600 * factor - m * 60 * factor) / factor;
  return { sign: totalSeconds === 0 ? 1 : sign, d, m, s };
}

/** Format an angle as e.g. "23° 51′ 11″" (with "-" in front when negative). */
export function formatDMS(deg, secondDecimals = 0) {
  const { sign, d, m, s } = toDMS(deg, secondDecimals);
  const sec = secondDecimals > 0 ? s.toFixed(secondDecimals) : String(s);
  return `${sign < 0 ? '-' : ''}${d}° ${m}′ ${sec}″`;
}

/** Convert degrees, minutes, seconds to decimal degrees. */
export function fromDMS(d, m = 0, s = 0, sign = 1) {
  return sign * (Math.abs(d) + m / 60 + s / 3600);
}

/**
 * Smallest angular distance between two longitudes, in [0, 180].
 * Used for combustion orbs and test tolerances.
 */
export function angularDistance(a, b) {
  return Math.abs(norm180(a - b));
}
