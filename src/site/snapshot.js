// The sky at build time, written into the HTML so search engines (and readers
// without JavaScript) see real positions. The live page recalculates on load.
import { grahaPositions } from '../lib/astro/positions.js';
import { grahaFlags } from '../lib/astro/flags.js';
import { lagnaMatrix } from '../lib/astro/zodiac.js';
import { previousIngress, nextIngress } from '../lib/astro/ingress.js';
import { GRAHA_IDS } from '../lib/astro/positions.js';

/** The build instant, to the minute. One snapshot serves every page of a build. */
export const SNAPSHOT_TIME = new Date(Math.floor(Date.now() / 60000) * 60000);

const plain = (e) => (e ? { date: e.date.getTime(), from: e.from, to: e.to, retrograde: e.retrograde } : null);

let cached = null;

/** Positions, flags, the lagna matrix and the sign changes at SNAPSHOT_TIME (true node). */
export function snapshot() {
  if (cached) return cached;
  const positions = grahaPositions(SNAPSHOT_TIME, { node: 'true' });
  const ingresses = {};
  for (const id of GRAHA_IDS) {
    ingresses[id] = {
      previous: plain(previousIngress(id, SNAPSHOT_TIME, { kind: 'sign' })),
      next: plain(nextIngress(id, SNAPSHOT_TIME, { kind: 'sign' })),
    };
  }
  cached = {
    time: SNAPSHOT_TIME,
    positions,
    flags: grahaFlags(positions.points),
    matrix: lagnaMatrix(positions.points),
    ingresses,
  };
  return cached;
}

// Build-time dates are written in UTC (the build machine's zone means nothing to
// the reader); the browser rewrites them in the reader's own zone.
const utc = (options) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
const dateFmt = utc({ day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = utc({ day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const readoutFmt = utc({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export const utcFormat = {
  date: (d) => dateFmt.format(d),
  dateTime: (d) => `${dateTimeFmt.format(d)} UTC`,
  readout: (d) => readoutFmt.format(d),
};
