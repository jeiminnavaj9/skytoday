// Smoke test: Astronomy Engine imports as an ES module under node --test,
// and the geocentric of-date functions we plan to use give sane values.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Astronomy from 'astronomy-engine';
import { angularDistance } from '../src/lib/astro/angles.js';

// J2000.0 = 2000-01-01 12:00 TT (≈ 11:58:56 UTC).
const J2000 = new Date(Date.UTC(2000, 0, 1, 11, 58, 56));

test("Sun's apparent tropical longitude at J2000 is about 280.37°", () => {
  const lon = Astronomy.SunPosition(J2000).elon;
  assert.ok(angularDistance(lon, 280.37) < 0.02, `got ${lon}`);
});

test('GeoVector + Ecliptic matches SunPosition for the Sun', () => {
  const viaVector = Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, J2000, true)).elon;
  const direct = Astronomy.SunPosition(J2000).elon;
  // Within 1 arcsecond.
  assert.ok(angularDistance(viaVector, direct) < 1 / 3600, `${viaVector} vs ${direct}`);
});

test('Moon longitude and sidereal time are in range', () => {
  const moon = Astronomy.EclipticGeoMoon(J2000).lon;
  assert.ok(moon >= 0 && moon < 360);
  const gast = Astronomy.SiderealTime(J2000);
  assert.ok(gast >= 0 && gast < 24);
});
