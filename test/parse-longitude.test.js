import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLongitude } from './support/parse-longitude.js';
import { fromDMS } from '../src/lib/astro/angles.js';

const close = (a, b) => Math.abs(a - b) < 1e-9;

test('parses the forms reference software shows', () => {
  const expected = fromDMS(233, 24, 10.9);
  for (const s of ["23 Sc 24' 10.90\"", 'Sc 23 24 10.9', 'Scorpio 23°24′10.9″', 'Vrishchika 23 24 10.9', '233 24 10.9', '233°24\'10.9"']) {
    assert.ok(close(parseLongitude(s), expected), s);
  }
  assert.equal(parseLongitude(12.5), 12.5);
  assert.ok(close(parseLongitude('Ar 0 0 0'), 0));
  assert.ok(close(parseLongitude('29 Pi 59 59.99'), fromDMS(359, 59, 59.99)));
});

test('rejects malformed values', () => {
  for (const s of ['Sc 31 0 0', 'Sc 23 60 0', 'Xx 1 2 3', 'Sc Le 1', '', 'Sc']) {
    assert.throws(() => parseLongitude(s), undefined, s);
  }
});
