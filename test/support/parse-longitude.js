// Parse longitudes typed in from reference software into decimal degrees (0–360).
//
// Accepted forms (spaces, °, ', ", ′, ″ are all treated as separators):
//   "Sc 23 24 10.9"        sign abbreviation, then degrees, minutes, seconds in the sign
//   "23 Sc 24' 10.90\""    Jagannatha Hora style: degrees, sign, minutes, seconds
//   "Scorpio 23°24′10.9″"  full English or Sanskrit sign name
//   "233 24 10.9"          absolute longitude in degrees, minutes, seconds
//   233.40303              a plain number of degrees
import { SIGNS } from '../../src/lib/astro/zodiac.js';

const SIGN_LOOKUP = new Map();
SIGNS.forEach((s, i) => {
  for (const key of [s.abbr, s.english, s.sanskrit]) SIGN_LOOKUP.set(key.toLowerCase(), i);
});

export function parseLongitude(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') throw new Error(`Cannot parse longitude: ${JSON.stringify(value)}`);

  const tokens = value.trim().split(/[\s°'"′″:]+/).filter(Boolean);
  let signIndex = null;
  const numbers = [];
  for (const t of tokens) {
    const key = t.toLowerCase();
    if (SIGN_LOOKUP.has(key)) {
      if (signIndex !== null) throw new Error(`Two signs in "${value}"`);
      signIndex = SIGN_LOOKUP.get(key);
    } else if (/^\d+(\.\d+)?$/.test(t)) {
      numbers.push(Number(t));
    } else {
      throw new Error(`Unexpected "${t}" in longitude "${value}"`);
    }
  }
  if (numbers.length < 1 || numbers.length > 3) throw new Error(`Expected d [m [s]] in "${value}"`);
  const [d, m = 0, s = 0] = numbers;
  if (m >= 60 || s >= 60) throw new Error(`Minutes and seconds must be under 60 in "${value}"`);
  const deg = d + m / 60 + s / 3600;
  if (signIndex !== null) {
    if (deg >= 30) throw new Error(`Degree in sign must be under 30 in "${value}"`);
    return signIndex * 30 + deg;
  }
  return deg;
}
