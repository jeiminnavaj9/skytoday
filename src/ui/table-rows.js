// The rows of the three tables, built with an `h(tag, attrs, ...children)`
// function: in the browser it makes DOM nodes (tables.js), at build time HTML
// strings (src/site/html.js), so the page Google reads and the live page are
// the same markup.
import { SIGNS, NAKSHATRAS, GRAHAS, describeLongitude, houseFromLagna } from '../lib/astro/zodiac.js';
import { GRAHA_IDS } from '../lib/astro/positions.js';
import { formatDegree, formatSpeed } from './format.js';
import { stateWords } from './graha-label.js';

export function grahaName(h, id) {
  return [h('span', { class: 'name-sa' }, GRAHAS[id].sanskrit), h('span', { class: 'name-en' }, GRAHAS[id].english)];
}

export function signName(h, sign) {
  return [h('span', { class: 'name-sa' }, SIGNS[sign - 1].sanskrit), h('span', { class: 'name-en' }, SIGNS[sign - 1].english)];
}

export function houseClass(house) {
  if ([1, 4, 7, 10].includes(house)) return 'house-kendra';
  if ([5, 9].includes(house)) return 'house-trikona';
  if ([6, 8, 12].includes(house)) return 'house-dusthana';
  return 'house-other';
}

// ---------- all-lagna matrix ----------

export function matrixHead(h) {
  return h('tr', {}, h('th', { scope: 'col' }, 'Lagna'),
    GRAHA_IDS.map((id) => h('th', { scope: 'col', class: 'graha-head' }, ...grahaName(h, id))));
}

/**
 * One lagna's row. `houses` by graha id, or null to leave the cells empty.
 * Returns the parts the browser updates later: { row, button, cells }.
 */
export function matrixRow(h, lagna, { houses = null, current = false, onSelect = null } = {}) {
  const button = h('button', {
    type: 'button',
    class: 'row-select',
    ...(current ? { 'aria-current': 'true' } : {}),
    ...(onSelect ? { onclick: () => onSelect(lagna) } : {}),
  }, ...signName(h, lagna));
  const cells = Object.fromEntries(GRAHA_IDS.map((id) => [id, houses
    ? h('td', { class: `num ${houseClass(houses[id])}` }, String(houses[id]))
    : h('td', { class: 'num' })]));
  const row = h('tr', current ? { class: 'is-current' } : {}, h('th', { scope: 'row' }, button), GRAHA_IDS.map((id) => cells[id]));
  return { row, button, cells };
}

// ---------- exact positions ----------

/** One row per graha. */
export function positionRows(h, { points, flags, lagna }) {
  return points.map((p) => {
    const d = describeLongitude(p.sidereal);
    return h('tr', {},
      h('th', { scope: 'row' }, ...grahaName(h, p.id)),
      h('td', { class: 'num degree' }, formatDegree(d.degreeInSign)),
      h('td', {}, ...signName(h, d.sign)),
      h('td', { class: 'num' }, String(houseFromLagna(lagna, d.sign))),
      h('td', {}, h('span', { class: 'name-sa' }, NAKSHATRAS[d.nakshatra - 1].name), h('span', { class: 'name-en' }, `pada ${d.pada}`)),
      h('td', {}, GRAHAS[d.signLord].sanskrit),
      h('td', {}, GRAHAS[d.nakshatraLord].sanskrit),
      h('td', { class: 'num' }, formatSpeed(p.speed)),
      h('td', { class: 'states' }, ...stateWords(flags[p.id]).map((w) => h('span', { class: 'state-word' }, w))),
    );
  });
}

// ---------- sign changes ----------

// Slow grahas: an arcsecond of their motion can be many minutes, so their
// ingresses are given to the day (see PLAN.md).
export const SLOW = new Set(['jupiter', 'saturn', 'rahu', 'ketu']);

/**
 * Previous and next sign ingress for each graha. `summary` by graha id:
 * { previous, next } with `date` in ms, or null for loading rows.
 * `format` gives { date(Date), dateTime(Date) } in the reader's time zone.
 */
export function ingressRows(h, summary, format) {
  if (!summary) {
    return GRAHA_IDS.map((id) => h('tr', { class: 'skeleton-row' },
      h('th', { scope: 'row' }, ...grahaName(h, id)),
      h('td', {}, h('span', { class: 'skeleton' })),
      h('td', {}, h('span', { class: 'skeleton' }))));
  }
  const cell = (event, id, verb) => {
    if (!event) return h('td', { class: 'muted' }, 'Not within 5 years');
    const when = new Date(event.date);
    return h('td', {},
      h('span', { class: 'name-sa' }, `${verb} ${SIGNS[event.to - 1].sanskrit}${event.retrograde ? ', retrograde' : ''}`),
      h('time', { class: 'name-en tabular', datetime: when.toISOString() }, SLOW.has(id) ? format.date(when) : format.dateTime(when)));
  };
  return GRAHA_IDS.map((id) => h('tr', {},
    h('th', { scope: 'row' }, ...grahaName(h, id)),
    cell(summary[id].previous, id, 'Entered'),
    cell(summary[id].next, id, 'Enters')));
}
