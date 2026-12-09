// Ayanamsa, positions and combustion: self-consistency and physical sanity checks.
// Exact accuracy against reference software is in reference.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ayanamsa, AYANAMSAS } from '../src/lib/astro/ayanamsa.js';
import { grahaPositions, meanNode, trueNode, GRAHA_IDS } from '../src/lib/astro/positions.js';
import { isCombust } from '../src/lib/astro/combustion.js';
import { angularDistance, fromDMS } from '../src/lib/astro/angles.js';

const J2000_UTC = new Date(Date.UTC(2000, 0, 1, 11, 58, 56));
const ARCSEC = 1 / 3600;

test('Lahiri at its 1956 epoch equals the defining value', () => {
  // 1956-03-21 0h TT ≈ 23:59:28 UT on 20 March (ΔT ≈ 32 s).
  const a = ayanamsa(new Date(Date.UTC(1956, 2, 20, 23, 59, 28)));
  assert.ok(Math.abs(a.mean - AYANAMSAS.lahiri.meanAtEpoch) < 0.1 * ARCSEC, `${a.mean}`);
  // Including nutation it should be the Indian Ephemeris figure 23°15′00.658″.
  assert.ok(Math.abs(a.true - fromDMS(23, 15, 0.658)) < 1 * ARCSEC, `${a.true}`);
});

test('Lahiri at J2000 is 23°51′25″ mean, 23°51′11″ true', () => {
  const a = ayanamsa(J2000_UTC);
  assert.ok(Math.abs(a.mean - fromDMS(23, 51, 25.4)) < 1 * ARCSEC, `${a.mean}`);
  assert.ok(Math.abs(a.true - fromDMS(23, 51, 11.4)) < 1 * ARCSEC, `${a.true}`);
});

test('Lahiri grows about 50.3″ a year', () => {
  const a = ayanamsa(new Date(Date.UTC(2020, 0, 1))).mean;
  const b = ayanamsa(new Date(Date.UTC(2021, 0, 1))).mean;
  const perYear = (b - a) * 3600;
  assert.ok(perYear > 50.2 && perYear < 50.4, `${perYear}″`);
});

test('all nine grahas, in order, with sidereal = tropical − ayanamsa', () => {
  const r = grahaPositions(J2000_UTC);
  assert.deepEqual(r.points.map((p) => p.id), GRAHA_IDS);
  for (const p of r.points) {
    assert.ok(p.sidereal >= 0 && p.sidereal < 360);
    assert.ok(angularDistance(p.tropical - r.ayanamsa.true, p.sidereal) < 1e-9, p.id);
  }
});

test('Ketu is exactly opposite Rahu, for both node types', () => {
  for (const node of ['true', 'mean']) {
    const r = grahaPositions(new Date(Date.UTC(2026, 11, 9)), { node });
    const rahu = r.points.find((p) => p.id === 'rahu');
    const ketu = r.points.find((p) => p.id === 'ketu');
    assert.ok(Math.abs(angularDistance(rahu.sidereal, ketu.sidereal) - 180) < 1e-9, node);
  }
});

test('true node stays within 2° of the mean node (sampled over 20 years)', () => {
  for (let day = 0; day < 20 * 365; day += 13) {
    const date = new Date(Date.UTC(2010, 0, 1) + day * 86400000);
    const diff = angularDistance(trueNode(date), meanNode(date));
    assert.ok(diff < 2, `${date.toISOString()}: ${diff}°`);
  }
});

test('mean node moves backwards about 0.053° a day', () => {
  const r = grahaPositions(new Date(Date.UTC(2026, 0, 1)), { node: 'mean' });
  const rahu = r.points.find((p) => p.id === 'rahu');
  assert.ok(Math.abs(rahu.speed + 0.05295) < 0.0005, `${rahu.speed}`);
  assert.ok(rahu.retrograde);
});

test('speeds and elongations are physically sensible (sampled over 30 years)', () => {
  for (let day = 0; day < 30 * 365; day += 17) {
    const date = new Date(Date.UTC(2000, 0, 1) + day * 86400000);
    const r = grahaPositions(date);
    const by = Object.fromEntries(r.points.map((p) => [p.id, p]));
    const when = date.toISOString();
    assert.ok(by.sun.speed > 0.94 && by.sun.speed < 1.03, `Sun speed ${by.sun.speed} at ${when}`);
    assert.ok(by.moon.speed > 11.7 && by.moon.speed < 15.4, `Moon speed ${by.moon.speed} at ${when}`);
    assert.ok(angularDistance(by.mercury.sidereal, by.sun.sidereal) < 28.5, `Mercury elongation at ${when}`);
    assert.ok(angularDistance(by.venus.sidereal, by.sun.sidereal) < 47.5, `Venus elongation at ${when}`);
  }
});

test('Mercury and Venus are retrograde only near inferior conjunction', () => {
  for (let day = 0; day < 10 * 365; day += 3) {
    const date = new Date(Date.UTC(2015, 0, 1) + day * 86400000);
    const r = grahaPositions(date);
    const by = Object.fromEntries(r.points.map((p) => [p.id, p]));
    if (by.mercury.retrograde) assert.ok(angularDistance(by.mercury.sidereal, by.sun.sidereal) < 22);
    if (by.venus.retrograde) assert.ok(angularDistance(by.venus.sidereal, by.sun.sidereal) < 32);
  }
});

test('combustion uses the retrograde orb when given', () => {
  assert.equal(isCombust({ id: 'mercury', sidereal: 113, retrograde: false }, 100), true);
  assert.equal(isCombust({ id: 'mercury', sidereal: 113, retrograde: true }, 100), false);
  assert.equal(isCombust({ id: 'venus', sidereal: 351, retrograde: false }, 1), true, 'wraps across 0°');
  assert.equal(isCombust({ id: 'saturn', sidereal: 115, retrograde: false }, 100), true, 'inclusive at the orb');
  assert.equal(isCombust({ id: 'rahu', sidereal: 100, retrograde: true }, 100), false);
  assert.equal(isCombust({ id: 'sun', sidereal: 100, retrograde: false }, 100), false);
});
