// Signs, nakshatras, lords and whole-sign houses. Pure arithmetic, no ephemeris.
import { norm360 } from './angles.js';

export const GRAHAS = {
  sun: { sanskrit: 'Surya', english: 'Sun', abbr: 'Su' },
  moon: { sanskrit: 'Chandra', english: 'Moon', abbr: 'Mo' },
  mars: { sanskrit: 'Mangala', english: 'Mars', abbr: 'Ma' },
  mercury: { sanskrit: 'Budha', english: 'Mercury', abbr: 'Me' },
  jupiter: { sanskrit: 'Guru', english: 'Jupiter', abbr: 'Ju' },
  venus: { sanskrit: 'Shukra', english: 'Venus', abbr: 'Ve' },
  saturn: { sanskrit: 'Shani', english: 'Saturn', abbr: 'Sa' },
  rahu: { sanskrit: 'Rahu', english: 'North Node', abbr: 'Ra' },
  ketu: { sanskrit: 'Ketu', english: 'South Node', abbr: 'Ke' },
};

/** The 12 signs; index 0 = Mesha (sign number 1). */
export const SIGNS = [
  { sanskrit: 'Mesha', english: 'Aries', abbr: 'Ar', lord: 'mars' },
  { sanskrit: 'Vrishabha', english: 'Taurus', abbr: 'Ta', lord: 'venus' },
  { sanskrit: 'Mithuna', english: 'Gemini', abbr: 'Ge', lord: 'mercury' },
  { sanskrit: 'Karka', english: 'Cancer', abbr: 'Cn', lord: 'moon' },
  { sanskrit: 'Simha', english: 'Leo', abbr: 'Le', lord: 'sun' },
  { sanskrit: 'Kanya', english: 'Virgo', abbr: 'Vi', lord: 'mercury' },
  { sanskrit: 'Tula', english: 'Libra', abbr: 'Li', lord: 'venus' },
  { sanskrit: 'Vrishchika', english: 'Scorpio', abbr: 'Sc', lord: 'mars' },
  { sanskrit: 'Dhanu', english: 'Sagittarius', abbr: 'Sg', lord: 'jupiter' },
  { sanskrit: 'Makara', english: 'Capricorn', abbr: 'Cp', lord: 'saturn' },
  { sanskrit: 'Kumbha', english: 'Aquarius', abbr: 'Aq', lord: 'saturn' },
  { sanskrit: 'Meena', english: 'Pisces', abbr: 'Pi', lord: 'jupiter' },
];

const NAKSHATRA_LORD_CYCLE = ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury'];

const NAKSHATRA_NAMES = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu',
  'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta',
  'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula', 'Purva Ashadha',
  'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha', 'Purva Bhadrapada',
  'Uttara Bhadrapada', 'Revati',
];

/** The 27 nakshatras; index 0 = Ashwini (nakshatra number 1). */
export const NAKSHATRAS = NAKSHATRA_NAMES.map((name, i) => ({
  name,
  lord: NAKSHATRA_LORD_CYCLE[i % 9],
}));

export const NAKSHATRA_SPAN = 360 / 27; // 13°20′
export const PADA_SPAN = 360 / 108; // 3°20′

/**
 * Everything derived from a sidereal longitude.
 * Sign, nakshatra and pada numbers are 1-based.
 */
export function describeLongitude(sidereal) {
  const lon = norm360(sidereal);
  const signIndex = Math.min(11, Math.floor(lon / 30));
  const nakIndex = Math.min(26, Math.floor((lon * 27) / 360));
  const padaIndex = Math.min(107, Math.floor((lon * 108) / 360));
  return {
    longitude: lon,
    sign: signIndex + 1,
    degreeInSign: lon - signIndex * 30,
    signLord: SIGNS[signIndex].lord,
    nakshatra: nakIndex + 1,
    degreeInNakshatra: lon - nakIndex * NAKSHATRA_SPAN,
    pada: (padaIndex % 4) + 1,
    nakshatraLord: NAKSHATRAS[nakIndex].lord,
  };
}

/** Whole-sign house (1–12) of a sign (1–12) counted from a lagna sign (1–12). */
export function houseFromLagna(lagnaSign, sign) {
  return ((sign - lagnaSign + 12) % 12) + 1;
}

/** House classes used in Parashari reading. A house can be in several. */
export function houseTypes(house) {
  const types = [];
  if ([1, 4, 7, 10].includes(house)) types.push('kendra');
  if ([1, 5, 9].includes(house)) types.push('trikona');
  if ([6, 8, 12].includes(house)) types.push('dusthana');
  if ([3, 6, 10, 11].includes(house)) types.push('upachaya');
  return types;
}

/**
 * The 12 × 9 matrix: for each lagna (sign 1–12), the house of every graha.
 * `points` is an array of { id, sidereal }.
 * Returns [{ lagna, houses: { [id]: house } }].
 */
export function lagnaMatrix(points) {
  const signs = Object.fromEntries(points.map((p) => [p.id, describeLongitude(p.sidereal).sign]));
  return SIGNS.map((_, i) => {
    const lagna = i + 1;
    const houses = Object.fromEntries(
      Object.entries(signs).map(([id, sign]) => [id, houseFromLagna(lagna, sign)]),
    );
    return { lagna, houses };
  });
}
