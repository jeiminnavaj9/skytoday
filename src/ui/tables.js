// The all-lagna table, the positions table and the ingress table.
import { SIGNS, NAKSHATRAS, GRAHAS, describeLongitude, houseFromLagna, lagnaMatrix } from '../lib/astro/zodiac.js';
import { GRAHA_IDS } from '../lib/astro/positions.js';
import { formatDegree, formatSpeed, formatDate, formatDateTimeShort } from './format.js';
import { stateWords } from './graha-label.js';


function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

function grahaHead(id) {
  return h('th', { scope: 'col', class: 'graha-head' },
    h('span', { class: 'name-sa' }, GRAHAS[id].sanskrit),
    h('span', { class: 'name-en' }, GRAHAS[id].english));
}

function signName(sign) {
  return [h('span', { class: 'name-sa' }, SIGNS[sign - 1].sanskrit), h('span', { class: 'name-en' }, SIGNS[sign - 1].english)];
}

function houseClass(house) {
  if ([1, 4, 7, 10].includes(house)) return 'house-kendra';
  if ([5, 9].includes(house)) return 'house-trikona';
  if ([6, 8, 12].includes(house)) return 'house-dusthana';
  return 'house-other';
}

/** The 12 × 9 table: the house of each graha for every lagna. Rows select the lagna. */
export function createMatrix(table, onSelect) {
  const headRow = h('tr', {}, h('th', { scope: 'col' }, 'Lagna'), GRAHA_IDS.map(grahaHead));
  const tbody = h('tbody');
  const rows = SIGNS.map((s, i) => {
    const lagna = i + 1;
    const button = h('button', { type: 'button', class: 'row-select', onclick: () => onSelect(lagna) }, ...signName(lagna));
    const cells = Object.fromEntries(GRAHA_IDS.map((id) => [id, h('td', { class: 'num' })]));
    const row = h('tr', {}, h('th', { scope: 'row' }, button), GRAHA_IDS.map((id) => cells[id]));
    tbody.append(row);
    return { row, button, cells };
  });
  table.replaceChildren(h('thead', {}, headRow), tbody);

  return {
    setPositions(points) {
      const matrix = lagnaMatrix(points);
      matrix.forEach(({ houses }, i) => {
        for (const id of GRAHA_IDS) {
          const td = rows[i].cells[id];
          td.textContent = String(houses[id]);
          td.className = `num ${houseClass(houses[id])}`;
        }
      });
    },
    setLagna(lagna) {
      rows.forEach(({ row, button }, i) => {
        const current = i + 1 === lagna;
        row.classList.toggle('is-current', current);
        if (current) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
    },
  };
}

/** Exact positions, one row per graha. */
export function renderPositions(tbody, { points, flags, lagna }) {
  tbody.replaceChildren(
    ...points.map((p) => {
      const d = describeLongitude(p.sidereal);
      return h('tr', {},
        h('th', { scope: 'row' }, h('span', { class: 'name-sa' }, GRAHAS[p.id].sanskrit), h('span', { class: 'name-en' }, GRAHAS[p.id].english)),
        h('td', { class: 'num degree' }, formatDegree(d.degreeInSign)),
        h('td', {}, ...signName(d.sign)),
        h('td', { class: 'num' }, String(houseFromLagna(lagna, d.sign))),
        h('td', {}, h('span', { class: 'name-sa' }, NAKSHATRAS[d.nakshatra - 1].name), h('span', { class: 'name-en' }, `pada ${d.pada}`)),
        h('td', {}, GRAHAS[d.signLord].sanskrit),
        h('td', {}, GRAHAS[d.nakshatraLord].sanskrit),
        h('td', { class: 'num' }, formatSpeed(p.speed)),
        h('td', { class: 'states' }, ...stateWords(flags[p.id]).map((w) => h('span', { class: 'state-word' }, w))),
      );
    }),
  );
}

// Slow grahas: an arcsecond of their motion can be many minutes, so their
// ingresses are given to the day (see PLAN.md).
const SLOW = new Set(['jupiter', 'saturn', 'rahu', 'ketu']);

function ingressCell(event, id, verb) {
  if (!event) return h('td', { class: 'muted' }, 'Not within 5 years');
  const when = new Date(event.date);
  return h('td', {},
    h('span', { class: 'name-sa' }, `${verb} ${SIGNS[event.to - 1].sanskrit}${event.retrograde ? ', retrograde' : ''}`),
    h('time', { class: 'name-en tabular', datetime: when.toISOString() }, SLOW.has(id) ? formatDate(when) : formatDateTimeShort(when)));
}

/** Previous and next sign ingress for each graha. `summary` from the worker, or null while loading. */
export function renderIngresses(tbody, summary) {
  if (!summary) {
    tbody.replaceChildren(
      ...GRAHA_IDS.map((id) => h('tr', { class: 'skeleton-row' },
        h('th', { scope: 'row' }, h('span', { class: 'name-sa' }, GRAHAS[id].sanskrit), h('span', { class: 'name-en' }, GRAHAS[id].english)),
        h('td', {}, h('span', { class: 'skeleton' })),
        h('td', {}, h('span', { class: 'skeleton' })))),
    );
    return;
  }
  tbody.replaceChildren(
    ...GRAHA_IDS.map((id) => h('tr', {},
      h('th', { scope: 'row' }, h('span', { class: 'name-sa' }, GRAHAS[id].sanskrit), h('span', { class: 'name-en' }, GRAHAS[id].english)),
      ingressCell(summary[id].previous, id, 'Entered'),
      ingressCell(summary[id].next, id, 'Enters'))),
  );
}
