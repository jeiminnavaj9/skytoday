// Accuracy against NASA JPL Horizons (DE441), 1900–2100.
// Data: test/fixtures/horizons.json, made by `npm run fetch-horizons`.
//
// Our sidereal longitude = tropical − Lahiri ayanamsa. The ayanamsa is a
// defined formula (checked in engine.test.js), so tropical accuracy here is
// the sidereal accuracy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MakeTime, Rotation_EQJ_ECT, RotateState, StateVector } from 'astronomy-engine';
import { tropicalLongitude, trueNode } from '../src/lib/astro/positions.js';
import { angularDistance, norm360 } from '../src/lib/astro/angles.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/horizons.json', import.meta.url), 'utf8'));

/**
 * Tolerance in arcseconds. The goal is 1′; up to 2050 we hold a much tighter
 * 30″ so that regressions show up early. After 2050 the Moon drifts because
 * future ΔT (Earth's rotation) is unknown and Astronomy Engine and JPL
 * extrapolate it differently: about 0.5″ of Moon per second of ΔT.
 */
function toleranceArcsec(id, year) {
  if (id !== 'moon' || year <= 2050) return 30;
  return year <= 2080 ? 60 : 90;
}

/** True node from JPL's own Moon state vector, using the same geometry as trueNode(). */
function jplTrueNode(c, date) {
  const time = MakeTime(date);
  const [x, y, z, vx, vy, vz] = c.moonStateICRF;
  const s = RotateState(Rotation_EQJ_ECT(time), new StateVector(x, y, z, vx, vy, vz, time));
  const hx = s.y * s.vz - s.z * s.vy;
  const hy = s.z * s.vx - s.x * s.vz;
  return norm360((Math.atan2(hx, -hy) * 180) / Math.PI);
}

test(`fixture has cases from 1900 to 2100 (${fixture.cases.length})`, () => {
  const years = fixture.cases.map((c) => new Date(c.instant).getUTCFullYear());
  assert.ok(fixture.cases.length >= 100);
  assert.ok(Math.min(...years) <= 1900 && Math.max(...years) >= 2100);
});

for (const id of ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu']) {
  test(`${id} matches JPL Horizons`, (t) => {
    let worst = { diff: 0, instant: '' };
    const failures = [];
    for (const c of fixture.cases) {
      const date = new Date(c.instant);
      const ours = tropicalLongitude(id, date);
      const jpl = id === 'rahu' ? jplTrueNode(c, date) : c.tropical[id];
      const diff = angularDistance(ours, jpl) * 3600;
      if (diff > worst.diff) worst = { diff, instant: c.instant };
      const tol = toleranceArcsec(id, date.getUTCFullYear());
      if (diff > tol) failures.push(`${c.instant}: off by ${diff.toFixed(1)}″ (limit ${tol}″)`);
    }
    t.diagnostic(`worst ${worst.diff.toFixed(1)}″ at ${worst.instant}`);
    assert.deepEqual(failures, [], failures.join('\n'));
  });
}
