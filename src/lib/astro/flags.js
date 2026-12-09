// The marks shown beside each graha: R (retrograde) and C (combust).
import { isCombust } from './combustion.js';

/**
 * Flags by graha id: { retrograde, combust }. `points` from grahaPositions().
 * Rahu and Ketu always move backwards on average, so they are never marked R.
 */
export function grahaFlags(points) {
  const sun = points.find((p) => p.id === 'sun');
  return Object.fromEntries(points.map((p) => [p.id, {
    retrograde: p.retrograde && p.id !== 'rahu' && p.id !== 'ketu',
    combust: isCombust(p, sun.sidereal),
  }]));
}
