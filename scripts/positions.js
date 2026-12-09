// Print sidereal positions for an instant, to compare with reference software.
// Usage: npm run positions -- [instant] [--mean]
//   instant: ISO 8601 with offset, e.g. 2026-12-09T22:30+05:30 (default: now)
//   --mean:  use the mean node instead of the true node
import { grahaPositions } from '../src/lib/astro/positions.js';
import { describeLongitude, SIGNS, NAKSHATRAS, GRAHAS } from '../src/lib/astro/zodiac.js';
import { formatDMS, toDMS } from '../src/lib/astro/angles.js';
import { isCombust } from '../src/lib/astro/combustion.js';

const args = process.argv.slice(2);
const node = args.includes('--mean') ? 'mean' : 'true';
const instant = args.find((a) => !a.startsWith('--'));
const date = instant ? new Date(instant) : new Date();
if (Number.isNaN(date.getTime())) {
  console.error(`Cannot read the instant "${instant}". Use e.g. 2026-12-09T22:30+05:30`);
  process.exit(1);
}

// "23 Sc 24′ 10.90″": degrees, sign, minutes, seconds, as Jagannatha Hora shows them.
function jhoraStyle(degreeInSign, abbr) {
  const { d, m, s } = toDMS(degreeInSign, 2);
  return `${String(d).padStart(2)} ${abbr} ${String(m).padStart(2, '0')}′ ${s.toFixed(2).padStart(5, '0')}″`;
}

const r = grahaPositions(date, { node });
const sun = r.points.find((p) => p.id === 'sun');
console.log(`Instant:  ${date.toISOString()} (UTC)`);
console.log(`Ayanamsa: Lahiri ${formatDMS(r.ayanamsa.true, 2)} (mean ${formatDMS(r.ayanamsa.mean, 2)}), ${node} node\n`);
for (const p of r.points) {
  const d = describeLongitude(p.sidereal);
  const sign = SIGNS[d.sign - 1];
  const flags = [p.retrograde ? 'R' : '', isCombust(p, sun.sidereal) ? 'C' : ''].join('');
  console.log(
    [
      `${GRAHAS[p.id].sanskrit} · ${GRAHAS[p.id].english}`.padEnd(20),
      jhoraStyle(d.degreeInSign, sign.abbr).padEnd(18),
      `${sign.sanskrit} · ${sign.english}`.padEnd(24),
      `${NAKSHATRAS[d.nakshatra - 1].name} ${d.pada}`.padEnd(22),
      `${p.speed >= 0 ? ' ' : ''}${p.speed.toFixed(4)}°/day`.padEnd(14),
      flags,
    ].join(' '),
  );
}
