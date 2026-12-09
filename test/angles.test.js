import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  norm360, norm180, toDMS, formatDMS, fromDMS, angularDistance,
} from '../src/lib/astro/angles.js';

test('norm360 wraps into [0, 360)', () => {
  assert.equal(norm360(0), 0);
  assert.equal(norm360(360), 0);
  assert.equal(norm360(-360), 0);
  assert.equal(norm360(-0.5), 359.5);
  assert.equal(norm360(725), 5);
  assert.ok(Object.is(norm360(-0), 0), 'no negative zero');
});

test('norm180 wraps into [-180, 180)', () => {
  assert.equal(norm180(180), -180);
  assert.equal(norm180(179.5), 179.5);
  assert.equal(norm180(190), -170);
  assert.equal(norm180(-190), 170);
});

test('toDMS splits and rounds with carries', () => {
  assert.deepEqual(toDMS(23.853), { sign: 1, d: 23, m: 51, s: 11 });
  assert.deepEqual(toDMS(10.9999999), { sign: 1, d: 11, m: 0, s: 0 });
  assert.deepEqual(toDMS(29.99999), { sign: 1, d: 30, m: 0, s: 0 });
  assert.deepEqual(toDMS(-1.5), { sign: -1, d: 1, m: 30, s: 0 });
  assert.deepEqual(toDMS(-0.00001), { sign: 1, d: 0, m: 0, s: 0 }, 'rounds to zero, no "-0"');
});

test('toDMS keeps decimal seconds when asked', () => {
  assert.deepEqual(toDMS(fromDMS(5, 6, 7.25), 2), { sign: 1, d: 5, m: 6, s: 7.25 });
});

test('formatDMS', () => {
  assert.equal(formatDMS(23.853), '23° 51′ 11″');
  assert.equal(formatDMS(-1.5), '-1° 30′ 0″');
  assert.equal(formatDMS(fromDMS(0, 0, 1.5), 1), '0° 0′ 1.5″');
});

test('fromDMS round-trips with toDMS', () => {
  for (const deg of [0, 0.5, 13.3333333, 123.456789, 359.99]) {
    const { sign, d, m, s } = toDMS(deg, 3);
    assert.ok(Math.abs(fromDMS(d, m, s, sign) - deg) < 1e-6, `round trip ${deg}`);
  }
});

test('angularDistance takes the short way round', () => {
  assert.equal(angularDistance(359, 1), 2);
  assert.equal(angularDistance(10, 350), 20);
  assert.equal(angularDistance(0, 180), 180);
});
