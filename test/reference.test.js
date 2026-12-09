// Accuracy tests against reference software (see test/fixtures/reference-positions.json).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { grahaPositions, GRAHA_IDS } from '../src/lib/astro/positions.js';
import { angularDistance, formatDMS } from '../src/lib/astro/angles.js';
import { parseLongitude } from './support/parse-longitude.js';

const TOLERANCE_GRAHA = 1 / 60; // 1 arcminute
const TOLERANCE_AYANAMSA = 2 / 3600; // 2 arcseconds

const fixture = JSON.parse(
  readFileSync(new URL('./fixtures/reference-positions.json', import.meta.url), 'utf8'),
);

if (fixture.cases.length === 0) {
  test('reference positions', { skip: 'no reference cases yet: add them to test/fixtures/reference-positions.json' }, () => {});
}

for (const [i, c] of fixture.cases.entries()) {
  const label = c.label ?? `case ${i + 1}`;
  test(`reference: ${label} (${c.instant})`, () => {
    const date = new Date(c.instant);
    assert.ok(!Number.isNaN(date.getTime()), `bad instant "${c.instant}"`);
    const result = grahaPositions(date, { ayanamsa: c.ayanamsaType ?? 'lahiri', node: c.node ?? 'true' });

    const failures = [];
    if (c.ayanamsa != null) {
      const expected = parseLongitude(c.ayanamsa);
      const diff = angularDistance(result.ayanamsa.true, expected);
      if (diff > TOLERANCE_AYANAMSA) {
        failures.push(`ayanamsa: expected ${formatDMS(expected, 2)}, got ${formatDMS(result.ayanamsa.true, 2)} (off by ${formatDMS(diff, 1)})`);
      }
    }
    for (const id of GRAHA_IDS) {
      if (c.positions?.[id] == null) continue;
      const expected = parseLongitude(c.positions[id]);
      const got = result.points.find((p) => p.id === id).sidereal;
      const diff = angularDistance(got, expected);
      if (diff > TOLERANCE_GRAHA) {
        failures.push(`${id}: expected ${formatDMS(expected, 1)}, got ${formatDMS(got, 1)} (off by ${formatDMS(diff, 1)})`);
      }
    }
    assert.deepEqual(failures, [], failures.join('\n'));
  });
}
