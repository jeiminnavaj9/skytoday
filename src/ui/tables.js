// The all-lagna table, the positions table and the ingress table, in the browser.
// The rows themselves are built in table-rows.js, shared with the build.
import { SIGNS, lagnaMatrix } from '../lib/astro/zodiac.js';
import { GRAHA_IDS } from '../lib/astro/positions.js';
import { formatDate, formatDateTimeShort } from './format.js';
import { matrixHead, matrixRow, houseClass, positionRows, ingressRows } from './table-rows.js';

/** Make a DOM element: attributes, `on…` listeners, then children. */
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children.flat()) if (c != null) node.append(c);
  return node;
}

/** The 12 × 9 table: the house of each graha for every lagna. Rows select the lagna. */
export function createMatrix(table, onSelect) {
  const tbody = h('tbody');
  const rows = SIGNS.map((s, i) => {
    const parts = matrixRow(h, i + 1, { onSelect });
    tbody.append(parts.row);
    return parts;
  });
  table.replaceChildren(h('thead', {}, matrixHead(h)), tbody);

  return {
    setPositions(points) {
      lagnaMatrix(points).forEach(({ houses }, i) => {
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
  tbody.replaceChildren(...positionRows(h, { points, flags, lagna }));
}

/** Previous and next sign ingress for each graha. `summary` from the worker, or null while loading. */
export function renderIngresses(tbody, summary) {
  tbody.replaceChildren(...ingressRows(h, summary, { date: formatDate, dateTime: formatDateTimeShort }));
}
