import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ingressesBetween, nextIngress, previousIngress, ingressSummary, DIVISIONS } from '../src/lib/astro/ingress.js';
import { siderealLongitude, GRAHA_IDS } from '../src/lib/astro/positions.js';

const HOUR = 3600000;
const MINUTE = 60000;

function divisionNumber(id, kind, t, node = 'true') {
  const { span } = DIVISIONS[kind];
  return Math.floor(siderealLongitude(id, new Date(t), { node }) / span) + 1;
}

/** Date in India (IST), as published Indian transit dates use. */
function istDate(date) {
  return new Date(date.getTime() + 5.5 * HOUR).toISOString().slice(0, 10);
}

// Every event: the division really changes from `from` to `to` around the
// reported time (±1 minute), and consecutive events chain together.
function checkEvents(events, id, kind, node) {
  for (const [i, e] of events.entries()) {
    const t = e.date.getTime();
    const label = `${id} ${kind} ${e.date.toISOString()}`;
    assert.equal(divisionNumber(id, kind, t - MINUTE, node), e.from, `${label}: before`);
    assert.equal(divisionNumber(id, kind, t + MINUTE, node), e.to, `${label}: after`);
    if (i > 0) assert.equal(events[i - 1].to, e.from, `${label}: chains from the previous event`);
  }
}

test('sign ingresses are real and chain together, all grahas, 2020–2030', () => {
  for (const id of GRAHA_IDS) {
    const end = id === 'moon' ? new Date('2021-01-01') : new Date('2030-01-01');
    const events = ingressesBetween(id, new Date('2020-01-01'), end, { kind: 'sign' });
    assert.ok(events.length > 0, id);
    checkEvents(events, id, 'sign', 'true');
  }
});

test('nakshatra ingresses are real and chain together, 2024–2026', () => {
  for (const id of GRAHA_IDS) {
    const end = id === 'moon' ? new Date('2024-03-01') : new Date('2026-01-01');
    checkEvents(ingressesBetween(id, new Date('2024-01-01'), end, { kind: 'nakshatra' }), id, 'nakshatra', 'true');
  }
});

// Brute force: sample often and count every change of division. The search
// must find exactly the same crossings, including retrograde re-entries.
function bruteForce(id, kind, start, end, stepMs, node) {
  const changes = [];
  let prev = divisionNumber(id, kind, start.getTime(), node);
  for (let t = start.getTime() + stepMs; t <= end.getTime(); t += stepMs) {
    const n = divisionNumber(id, kind, t, node);
    if (n !== prev) changes.push({ t, from: prev, to: n });
    prev = n;
  }
  return changes;
}

const BRUTE_FORCE_CASES = [
  // [graha, kind, start, end, sampling step (hours), node]
  ['mercury', 'sign', '2024-01-01', '2026-01-01', 1, 'true'],
  ['mercury', 'nakshatra', '2025-01-01', '2026-01-01', 1, 'true'],
  ['venus', 'nakshatra', '2025-01-01', '2026-07-01', 2, 'true'],
  ['mars', 'nakshatra', '2026-06-01', '2027-08-01', 3, 'true'],
  ['jupiter', 'nakshatra', '2024-01-01', '2028-01-01', 6, 'true'],
  ['saturn', 'nakshatra', '2023-01-01', '2028-01-01', 6, 'true'],
  ['rahu', 'nakshatra', '2025-01-01', '2026-01-01', 1, 'true'], // the true node wobbles back and forth
  ['rahu', 'nakshatra', '2025-01-01', '2027-01-01', 12, 'mean'],
  ['moon', 'nakshatra', '2026-01-01', '2026-02-01', 0.25, 'true'],
];

for (const [id, kind, start, end, hours, node] of BRUTE_FORCE_CASES) {
  test(`matches a brute-force scan: ${id} ${kind}, ${start} to ${end}, ${node} node`, () => {
    const s = new Date(start);
    const e = new Date(end);
    const expected = bruteForce(id, kind, s, e, hours * HOUR, node);
    const found = ingressesBetween(id, s, e, { kind, node });
    assert.deepEqual(
      found.map((ev) => [ev.from, ev.to]),
      expected.map((c) => [c.from, c.to]),
      'same crossings in the same order',
    );
    found.forEach((ev, i) => {
      const t = ev.date.getTime();
      assert.ok(t <= expected[i].t && t > expected[i].t - hours * HOUR, `${ev.date.toISOString()} inside the sample step`);
    });
  });
}

test('retrograde crossings are flagged as retrograde', () => {
  const events = ingressesBetween('jupiter', new Date('2025-01-01'), new Date('2027-12-31'));
  const retro = events.filter((e) => e.retrograde);
  assert.ok(retro.length > 0);
  for (const e of retro) assert.equal(e.to, e.from === 1 ? 12 : e.from - 1, 'retrograde goes back one sign');
});

// Dates widely published in Indian almanacs (Lahiri ayanamsa), in IST.
test('matches published transit dates', () => {
  const cases = [
    ['saturn', '2025-01-01', 12, '2025-03-29', 'true'], // Shani enters Meena
    ['jupiter', '2025-01-01', 3, '2025-05-14', 'true'], // Guru enters Mithuna
    ['jupiter', '2025-06-01', 4, '2025-10-18', 'true'], // Guru enters Karka
    ['jupiter', '2025-11-01', 3, '2025-12-05', 'true'], // Guru returns to Mithuna (retrograde)
    ['rahu', '2025-01-01', 11, '2025-05-18', 'mean'], // Rahu enters Kumbha (mean node)
  ];
  for (const [id, from, sign, expected, node] of cases) {
    const e = nextIngress(id, new Date(from), { node });
    assert.equal(e.to, sign, `${id} sign`);
    assert.equal(istDate(e.date), expected, `${id} enters sign ${sign}`);
  }
});

test('Makar Sankranti falls on 14 or 15 January (IST), 2000–2030', () => {
  for (let y = 2000; y <= 2030; y++) {
    const e = nextIngress('sun', new Date(Date.UTC(y, 0, 1)));
    assert.equal(e.to, 10, `${y}: Sun enters Makara`);
    assert.ok([`${y}-01-14`, `${y}-01-15`].includes(istDate(e.date)), `${y}: ${istDate(e.date)}`);
  }
});

test('previous and next bracket the date, and step from event to event', () => {
  const now = new Date('2026-12-09T17:00:00Z');
  for (const id of GRAHA_IDS) {
    const prev = previousIngress(id, now);
    const next = nextIngress(id, now);
    assert.ok(prev.date <= now && next.date > now, id);
    // Starting exactly at an event: "next" is the one after it; "previous" is the event itself.
    const after = nextIngress(id, next.date);
    assert.ok(after.date.getTime() > next.date.getTime() + 2000, `${id}: next after an event is a different event`);
    assert.equal(after.from, next.to, `${id}: and follows on from it`);
    const atEvent = previousIngress(id, next.date);
    assert.ok(Math.abs(atEvent.date.getTime() - next.date.getTime()) <= 2000, `${id}: previous at an event is that event`);
    assert.equal(atEvent.to, next.to, `${id}: same crossing`);
  }
});

test('the summary covers every graha, both kinds, both directions', () => {
  const now = new Date('2026-12-09T17:00:00Z');
  const s = ingressSummary(now);
  assert.deepEqual(Object.keys(s), GRAHA_IDS);
  for (const id of GRAHA_IDS) {
    for (const kind of ['sign', 'nakshatra']) {
      assert.ok(s[id][kind].previous.date <= now, `${id} ${kind} previous`);
      assert.ok(s[id][kind].next.date > now, `${id} ${kind} next`);
    }
  }
  // Rahu and Ketu change sign together.
  assert.equal(s.rahu.sign.next.date.getTime(), s.ketu.sign.next.date.getTime());
});

test('rejects an unknown kind or graha', () => {
  assert.throws(() => ingressesBetween('pluto', new Date(), new Date()));
  assert.throws(() => ingressesBetween('sun', new Date(), new Date(), { kind: 'navamsa' }));
});
