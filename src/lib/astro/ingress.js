// Ingresses: when a graha crosses into a new sign or nakshatra.
//
// Method: step through time; in each step, check whether the graha's direction
// changed (a station) and, if so, find the station and treat each side
// separately. Within a stretch where the graha moves only one way, every
// boundary between its start and end longitude is crossed exactly once, and
// each crossing is found by bisection to within a second. This catches
// retrograde re-entries, including a boundary crossed and re-crossed around a
// station within one step.
import { siderealLongitude, GRAHA_IDS } from './positions.js';
import { norm180 } from './angles.js';

const DAY_MS = 86400000;
const PRECISION_MS = 1000;
const STATION_PRECISION_MS = 60000;
// Half-width of the central difference used to decide the direction of motion.
const DIRECTION_H_MS = 0.01 * DAY_MS;

export const DIVISIONS = {
  sign: { span: 30, count: 12 },
  nakshatra: { span: 360 / 27, count: 27 },
};

/**
 * Step length in days. It must be short enough that a graha cannot move a whole
 * division (13°20′) in one step, and cannot station twice in one step.
 */
const STEP_DAYS = { sun: 1, moon: 0.25, mercury: 0.5, venus: 1, mars: 1, jupiter: 2, saturn: 2 };

function stepDays(id, node) {
  if (id === 'rahu' || id === 'ketu') return node === 'mean' ? 2 : 0.25; // the true node wobbles
  const days = STEP_DAYS[id];
  if (!days) throw new Error(`Unknown graha: ${id}`);
  return days;
}

function divisionOf(kind) {
  const div = DIVISIONS[kind];
  if (!div) throw new Error(`Unknown ingress kind: ${kind} (use 'sign' or 'nakshatra')`);
  return div;
}

/** Make a searcher for one graha and division; works in milliseconds since 1970. */
function makeSearcher(id, { kind = 'sign', node = 'true', ayanamsa = 'lahiri' } = {}) {
  const { span, count } = divisionOf(kind);
  const lon = (t) => siderealLongitude(id, new Date(t), { node, ayanamsa });
  const direction = (t) => Math.sign(norm180(lon(t + DIRECTION_H_MS) - lon(t - DIRECTION_H_MS)));
  const number = (k) => (((k % count) + count) % count) + 1; // division number 1..count

  // Time of the station between a and b, given the direction at a.
  function station(a, b, dirA) {
    let lo = a;
    let hi = b;
    while (hi - lo > STATION_PRECISION_MS) {
      const mid = (lo + hi) / 2;
      if (direction(mid) === dirA) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Crossings in [a, b] where the graha moves only one way. `la`, `lb` are the
  // longitudes at a and b.
  function monotonicCrossings(a, b, la, lb) {
    const unwrappedB = la + norm180(lb - la);
    const ia = Math.floor(la / span);
    const ib = Math.floor(unwrappedB / span);
    if (ia === ib) return [];
    const forward = ib > ia;
    // Unwrapped longitude, continuous from `la`.
    const at = (t) => la + norm180(lon(t) - la);
    const events = [];
    const ks = [];
    if (forward) for (let k = ia + 1; k <= ib; k++) ks.push(k);
    else for (let k = ia; k > ib; k--) ks.push(k);
    for (const k of ks) {
      const boundary = k * span;
      let lo = a;
      let hi = b;
      while (hi - lo > PRECISION_MS) {
        const mid = (lo + hi) / 2;
        const before = forward ? at(mid) < boundary : at(mid) >= boundary;
        if (before) lo = mid;
        else hi = mid;
      }
      events.push({
        id,
        kind,
        // Times are found to within PRECISION_MS; round to the second.
        date: new Date(Math.round((lo + hi) / 2 / 1000) * 1000),
        from: number(forward ? k - 1 : k),
        to: number(forward ? k : k - 1),
        retrograde: !forward,
      });
    }
    return events;
  }

  // All crossings between two instants (ms), in time order.
  function between(start, end) {
    const step = stepDays(id, node) * DAY_MS;
    const events = [];
    let a = start;
    let la = lon(a);
    let da = direction(a);
    while (a < end) {
      const b = Math.min(a + step, end);
      const lb = lon(b);
      const db = direction(b);
      if (da !== 0 && db !== 0 && da !== db) {
        const s = station(a, b, da);
        const ls = lon(s);
        events.push(...monotonicCrossings(a, s, la, ls), ...monotonicCrossings(s, b, ls, lb));
      } else {
        events.push(...monotonicCrossings(a, b, la, lb));
      }
      a = b;
      la = lb;
      da = db;
    }
    return events;
  }

  return { between, windowMs: 30 * stepDays(id, node) * DAY_MS };
}

/**
 * Every ingress of one graha between two dates, in time order.
 * Options: { kind: 'sign' | 'nakshatra', node: 'true' | 'mean', ayanamsa: 'lahiri' }
 * Each event: { id, kind, date, from, to, retrograde }, where `from` and `to`
 * are sign numbers (1–12) or nakshatra numbers (1–27).
 */
export function ingressesBetween(id, start, end, options = {}) {
  return makeSearcher(id, options).between(start.getTime(), end.getTime());
}

const DEFAULT_LIMIT_DAYS = 5 * 365.25;

// The same ingress found from different starting points can differ by up to
// the search precision, so anything that close to `date` counts as "at" it.
const SAME_INSTANT_MS = 2 * PRECISION_MS;

/** The first ingress after `date`, or null if none within `limitDays`. */
export function nextIngress(id, date, { limitDays = DEFAULT_LIMIT_DAYS, ...options } = {}) {
  const { between, windowMs } = makeSearcher(id, options);
  const t0 = date.getTime();
  for (let a = t0; a < t0 + limitDays * DAY_MS; a += windowMs) {
    const found = between(a, Math.min(a + windowMs, t0 + limitDays * DAY_MS)).find((e) => e.date.getTime() > t0 + SAME_INSTANT_MS);
    if (found) return found;
  }
  return null;
}

/**
 * The last ingress at or before `date` (an ingress at `date` itself counts),
 * or null if none within `limitDays`.
 */
export function previousIngress(id, date, { limitDays = DEFAULT_LIMIT_DAYS, ...options } = {}) {
  const { between, windowMs } = makeSearcher(id, options);
  const t0 = date.getTime();
  const end = t0 + SAME_INSTANT_MS;
  for (let b = end; b > t0 - limitDays * DAY_MS; b -= windowMs) {
    const events = between(Math.max(b - windowMs, t0 - limitDays * DAY_MS), b).filter((e) => e.date.getTime() <= end);
    if (events.length) return events[events.length - 1];
  }
  return null;
}

/**
 * Previous and next sign and nakshatra ingress for every graha.
 * Returns { [id]: { sign: { previous, next }, nakshatra: { previous, next } } }.
 */
export function ingressSummary(date, options = {}) {
  const summary = {};
  for (const id of GRAHA_IDS) {
    summary[id] = {};
    for (const kind of Object.keys(DIVISIONS)) {
      summary[id][kind] = {
        previous: previousIngress(id, date, { ...options, kind }),
        next: nextIngress(id, date, { ...options, kind }),
      };
    }
  }
  return summary;
}
