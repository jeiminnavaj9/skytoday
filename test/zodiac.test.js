import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  describeLongitude, houseFromLagna, houseTypes, lagnaMatrix, SIGNS, NAKSHATRAS,
} from '../src/lib/astro/zodiac.js';
import { fromDMS } from '../src/lib/astro/angles.js';

const EPS = 1e-9;

test('sign boundaries', () => {
  assert.equal(describeLongitude(0).sign, 1);
  assert.equal(describeLongitude(30 - EPS).sign, 1);
  assert.equal(describeLongitude(30).sign, 2);
  assert.equal(describeLongitude(359.999999).sign, 12);
  assert.equal(describeLongitude(360).sign, 1, '360° wraps to Mesha');
  assert.equal(describeLongitude(-0.5).sign, 12, 'negative wraps to Meena');
});

test('degree in sign', () => {
  const d = describeLongitude(fromDMS(233, 24, 10.9));
  assert.equal(d.sign, 8);
  assert.ok(Math.abs(d.degreeInSign - fromDMS(23, 24, 10.9)) < EPS);
});

test('nakshatra and pada boundaries (13°20′ and 3°20′)', () => {
  const at = (d, m = 0) => describeLongitude(fromDMS(d, m));
  assert.deepEqual([at(0).nakshatra, at(0).pada], [1, 1]);
  assert.deepEqual([at(3, 19.99).nakshatra, at(3, 19.99).pada], [1, 1]);
  assert.deepEqual([at(3, 20).nakshatra, at(3, 20).pada], [1, 2]);
  assert.deepEqual([at(13, 19.99).nakshatra, at(13, 19.99).pada], [1, 4]);
  assert.deepEqual([at(13, 20).nakshatra, at(13, 20).pada], [2, 1]);
  assert.deepEqual([at(359, 59.99).nakshatra, at(359, 59.99).pada], [27, 4]);
  // Every multiple of 13°20′ starts a new nakshatra at pada 1.
  for (let n = 0; n < 27; n++) {
    const d = describeLongitude((n * 40) / 3 + 1e-7);
    assert.deepEqual([d.nakshatra, d.pada], [n + 1, 1], `nakshatra ${n + 1}`);
  }
});

test('known nakshatras: Chitra straddles Kanya/Tula at 180°', () => {
  assert.equal(NAKSHATRAS[describeLongitude(180).nakshatra - 1].name, 'Chitra');
  assert.equal(NAKSHATRAS[describeLongitude(120).nakshatra - 1].name, 'Magha');
  assert.equal(NAKSHATRAS[describeLongitude(240).nakshatra - 1].name, 'Mula');
});

test('nakshatra lords follow the Vimshottari cycle', () => {
  const lords = NAKSHATRAS.map((n) => n.lord);
  assert.deepEqual(lords.slice(0, 9), ['ketu', 'venus', 'sun', 'moon', 'mars', 'rahu', 'jupiter', 'saturn', 'mercury']);
  assert.deepEqual(lords.slice(9, 18), lords.slice(0, 9));
  assert.deepEqual(lords.slice(18), lords.slice(0, 9));
  assert.equal(NAKSHATRAS[26].name, 'Revati');
  assert.equal(NAKSHATRAS[26].lord, 'mercury');
});

test('sign lords', () => {
  assert.deepEqual(
    SIGNS.map((s) => s.lord),
    ['mars', 'venus', 'mercury', 'moon', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'saturn', 'jupiter'],
  );
});

test('whole-sign houses from a lagna', () => {
  assert.equal(houseFromLagna(1, 1), 1);
  assert.equal(houseFromLagna(1, 12), 12);
  assert.equal(houseFromLagna(12, 1), 2);
  assert.equal(houseFromLagna(10, 4), 7);
  assert.equal(houseFromLagna(5, 4), 12);
});

test('house types', () => {
  assert.deepEqual(houseTypes(1), ['kendra', 'trikona']);
  assert.deepEqual(houseTypes(6), ['dusthana', 'upachaya']);
  assert.deepEqual(houseTypes(10), ['kendra', 'upachaya']);
  assert.deepEqual(houseTypes(2), []);
});

test('lagna matrix: 12 rows, each graha in every house exactly once down a column', () => {
  const points = [
    { id: 'sun', sidereal: 233.4 }, // Vrishchika
    { id: 'saturn', sidereal: 343.7 }, // Meena
  ];
  const m = lagnaMatrix(points);
  assert.equal(m.length, 12);
  assert.equal(m[7].houses.sun, 1, 'Sun in Vrishchika is in the 1st for Vrishchika lagna');
  assert.equal(m[0].houses.sun, 8, 'and in the 8th for Mesha lagna');
  assert.equal(m[0].houses.saturn, 12);
  for (const id of ['sun', 'saturn']) {
    const column = m.map((row) => row.houses[id]).sort((a, b) => a - b);
    assert.deepEqual(column, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  }
});
