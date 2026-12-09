// Download reference values from NASA JPL Horizons into test/fixtures/horizons.json.
// Run occasionally (needs internet): npm run fetch-horizons
//
// For each instant it stores:
//  - the apparent geocentric ecliptic-of-date longitude (Horizons quantity 31,
//    DE441) of the Sun, Moon, Mars, Mercury, Jupiter, Venus and Saturn: the same
//    basis as our tropical longitudes;
//  - the Moon's geometric geocentric state vector (ICRF, AU and AU/day), from
//    which the test derives the true node with JPL's own Moon.
// Only dates and body IDs are sent to Horizons.
import { writeFileSync } from 'node:fs';

const API = 'https://ssd.jpl.nasa.gov/api/horizons.api';
const OUT = new URL('../test/fixtures/horizons.json', import.meta.url);

const BODIES = {
  sun: '10', moon: '301', mars: '499', mercury: '199', jupiter: '599', venus: '299', saturn: '699',
};

// Deterministic, spread-out instants: every 5 years 1900–2100 at varied
// dates and times of day, plus every 2 months for 2020–2032 (the range users
// will look at most).
function instants() {
  const list = [];
  for (let y = 1900; y <= 2100; y += 5) {
    list.push(new Date(Date.UTC(y, (y * 7) % 12, 1 + ((y * 13) % 28), (y * 5) % 24, (y * 11) % 60)));
  }
  for (let y = 2020; y <= 2032; y++) {
    for (let m = 0; m < 12; m += 2) {
      list.push(new Date(Date.UTC(y, m, 1 + ((y + m) * 3) % 28, (y + m * 5) % 24, (m * 17) % 60)));
    }
  }
  // Horizons returns each batch in date order, so keep the list sorted.
  return list.sort((a, b) => a - b);
}

const toJD = (date) => date.getTime() / 86400000 + 2440587.5;

const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

// Parse a Horizons calendar date such as "2000-Jan-01 12:00:00.000" (UT).
function parseHorizonsDate(text) {
  const m = /(\d{4})-([A-Z][a-z]{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text);
  if (!m) throw new Error(`Cannot read Horizons date "${text}"`);
  return Date.UTC(+m[1], MONTHS[m[2]], +m[3], +m[4], +m[5]) + Number(m[6]) * 1000;
}

// Make sure every row is for the instant we asked for (within 1 second).
function checkRowDates(label, dates, rows, rowTime) {
  if (rows.length !== dates.length) throw new Error(`${label}: expected ${dates.length} rows, got ${rows.length}`);
  rows.forEach((r, i) => {
    const diff = Math.abs(rowTime(r) - dates[i].getTime());
    if (diff > 1000) throw new Error(`${label}: row ${i} is for ${r[0]}, expected ${dates[i].toISOString()}`);
  });
}

async function horizons(params) {
  const url = new URL(API);
  url.searchParams.set('format', 'text');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, `'${v}'`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Horizons HTTP ${res.status}`);
  const text = await res.text();
  const start = text.indexOf('$$SOE');
  const end = text.indexOf('$$EOE');
  if (start < 0 || end < 0) throw new Error(`Unexpected Horizons reply:\n${text.slice(0, 2000)}`);
  return text
    .slice(start + 5, end)
    .trim()
    .split('\n')
    .map((line) => line.split(',').map((s) => s.trim()));
}

// Horizons rejects very long URLs, so time lists are sent in batches.
const BATCH = 20;

async function horizonsBatched(dates, params) {
  const rows = [];
  for (let i = 0; i < dates.length; i += BATCH) {
    rows.push(...(await horizons({ ...params, ...common(dates.slice(i, i + BATCH)) })));
  }
  return rows;
}

const common = (dates) => ({
  CENTER: '500@399',
  TLIST: dates.map((d) => toJD(d).toFixed(8)).join(' '),
  TLIST_TYPE: 'JD',
  TIME_TYPE: 'UT',
  CSV_FORMAT: 'YES',
});

async function main() {
  const dates = instants();
  const cases = dates.map((d) => ({ instant: d.toISOString(), tropical: {} }));

  for (const [id, code] of Object.entries(BODIES)) {
    const rows = await horizonsBatched(dates, {
      COMMAND: code,
      EPHEM_TYPE: 'OBSERVER',
      QUANTITIES: '31',
      ANG_FORMAT: 'DEG',
      EXTRA_PREC: 'YES',
    });
    checkRowDates(id, dates, rows, (r) => parseHorizonsDate(r[0]));
    // Row: date, (solar flag), (lunar flag), ObsEcLon, ObsEcLat
    rows.forEach((r, i) => { cases[i].tropical[id] = Number(r[3]); });
    console.log(`fetched ${id}`);
  }

  const vec = await horizonsBatched(dates, {
    COMMAND: '301',
    EPHEM_TYPE: 'VECTORS',
    REF_PLANE: 'FRAME',
    REF_SYSTEM: 'ICRF',
    VEC_TABLE: '2',
    VEC_CORR: 'NONE',
    OUT_UNITS: 'AU-D',
  });
  // Column 0 is labelled JDTDB but holds the requested UT instant when TIME_TYPE is UT.
  checkRowDates('moon vectors', dates, vec, (r) => (Number(r[0]) - 2440587.5) * 86400000);
  // Row: JDTDB, calendar date, X, Y, Z, VX, VY, VZ
  vec.forEach((r, i) => { cases[i].moonStateICRF = r.slice(2, 8).map(Number); });
  console.log('fetched moon state vectors');

  for (const c of cases) {
    for (const v of [...Object.values(c.tropical), ...c.moonStateICRF]) {
      if (!Number.isFinite(v)) throw new Error(`Non-numeric value in case ${c.instant}`);
    }
  }

  writeFileSync(
    OUT,
    `${JSON.stringify(
      {
        source: 'NASA JPL Horizons (DE441), https://ssd.jpl.nasa.gov/horizons/',
        fetched: new Date().toISOString(),
        notes: [
          'tropical: apparent geocentric longitude, IAU76/80 ecliptic of date (quantity 31), degrees.',
          'moonStateICRF: geometric geocentric Moon [x, y, z, vx, vy, vz], ICRF, AU and AU/day.',
          'Instants are UT.',
        ],
        cases,
      },
      null,
      1,
    )}\n`,
  );
  console.log(`wrote ${cases.length} cases to test/fixtures/horizons.json`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
