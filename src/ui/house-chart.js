// North Indian and South Indian house charts for one lagna (whole-sign houses).
import { SIGNS, GRAHAS, houseFromLagna, describeLongitude } from '../lib/astro/zodiac.js';
import { formatDegree } from './format.js';
import { appendGrahaLabel, stateWords } from './graha-label.js';

const NS = 'http://www.w3.org/2000/svg';
const SIZE = 400;

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

// North Indian: houses are fixed, signs move. Each house is a polygon; `at` is
// where its grahas are listed, `sign` where its sign number sits.
const NORTH = (() => {
  const A = [0, 0], B = [400, 0], C = [400, 400], D = [0, 400];
  const T = [200, 0], Rt = [400, 200], Bm = [200, 400], L = [0, 200], O = [200, 200];
  const P = [100, 100], Q = [300, 100], Rr = [300, 300], S = [100, 300];
  const houses = [
    [O, P, T, Q], [A, T, P], [A, P, L], [O, S, L, P], [L, S, D], [D, S, Bm],
    [O, Rr, Bm, S], [Bm, Rr, C], [C, Rr, Rt], [O, Q, Rt, Rr], [Rt, Q, B], [B, Q, T],
  ];
  // Hand-placed label points. Side triangles (3, 5, 9, 11) are narrow, so their
  // labels sit nearer the wide end; top and bottom triangles are wide and short.
  const at = [
    [200, 92], [100, 42], [42, 100], [100, 200], [42, 300], [100, 358],
    [200, 308], [300, 358], [358, 300], [300, 200], [358, 100], [300, 42],
  ];
  // How many grahas fit on one line, and how many before the type steps down.
  const fit = [
    [3, 6], [3, 3], [1, 2], [3, 4], [1, 2], [3, 3],
    [3, 6], [3, 3], [1, 2], [3, 4], [1, 2], [3, 3],
  ];
  const sign = [
    [200, 172], [100, 82], [87, 100], [172, 200], [87, 300], [100, 318],
    [200, 228], [300, 318], [313, 300], [228, 200], [313, 100], [300, 82],
  ];
  // The widest a line of grahas may run in each house, in chart units.
  const width = [140, 110, 70, 120, 70, 110, 140, 110, 70, 120, 70, 110];
  return { houses, at, sign, fit, width };
})();

// South Indian: signs are fixed in a 4 × 4 ring of cells (Meena top left).
const SOUTH_CELL = {
  12: [0, 0], 1: [1, 0], 2: [2, 0], 3: [3, 0], 4: [3, 1], 5: [3, 2],
  6: [3, 3], 7: [2, 3], 8: [1, 3], 9: [0, 3], 10: [0, 2], 11: [0, 1],
};

function grahaLines(ids, perLine) {
  const lines = [];
  for (let i = 0; i < ids.length; i += perLine) lines.push(ids.slice(i, i + perLine));
  return lines;
}

// A crowded house sets its grahas smaller, so they stay inside it. Each label is
// coloured by the graha's states (see graha-label.js).
function writeLines(parent, x, y, lines, cls, flags, crowded = false, maxWidth = 0) {
  const lineHeight = crowded ? 14 : 22;
  const top = y - ((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, i) => {
    const text = el('text', { x, y: top + i * lineHeight, class: crowded ? `${cls} ${cls}--crowded` : cls }, parent);
    if (maxWidth) text.dataset.maxWidth = String(maxWidth);
    line.forEach((id, j) => appendGrahaLabel(text, id, flags[id], { lead: j ? '\u2002' : '' }));
  });
}

function bySign(points) {
  const map = {};
  for (const p of points) {
    const s = describeLongitude(p.sidereal).sign;
    (map[s] ??= []).push(p.id);
  }
  return map;
}

function describe(points, lagna, flags) {
  return points
    .map((p) => {
      const d = describeLongitude(p.sidereal);
      const states = stateWords(flags[p.id]);
      return `${GRAHAS[p.id].sanskrit} in house ${houseFromLagna(lagna, d.sign)}, ${SIGNS[d.sign - 1].sanskrit} ${formatDegree(d.degreeInSign, { seconds: false })}${states.length ? ` (${states.join(', ').toLowerCase()})` : ''}`;
    })
    .join('; ');
}

function renderNorth(svg, lagna, points, flags) {
  const signs = bySign(points);
  NORTH.houses.forEach((poly, i) => {
    const house = i + 1;
    el('polygon', { points: poly.map((p) => p.join(',')).join(' '), class: house === 1 ? 'cell cell-lagna' : 'cell' }, svg);
    const sign = ((lagna - 1 + i) % 12) + 1;
    el('text', { x: NORTH.sign[i][0], y: NORTH.sign[i][1], class: 'cell-sign' }, svg).textContent = String(sign);
    const ids = signs[sign] ?? [];
    const [perLine, roomy] = NORTH.fit[i];
    writeLines(svg, NORTH.at[i][0], NORTH.at[i][1], grahaLines(ids, perLine), 'cell-grahas', flags, ids.length > roomy, NORTH.width[i]);
  });
}

function renderSouth(svg, lagna, points, flags) {
  const signs = bySign(points);
  const cell = SIZE / 4;
  for (const [signStr, [c, r]] of Object.entries(SOUTH_CELL)) {
    const sign = Number(signStr);
    const x = c * cell;
    const y = r * cell;
    el('rect', { x, y, width: cell, height: cell, class: sign === lagna ? 'cell cell-lagna' : 'cell' }, svg);
    if (sign === lagna) el('line', { x1: x, y1: y + 28, x2: x + 28, y2: y, class: 'lagna-mark' }, svg);
    el('text', { x: x + 10, y: y + cell - 10, class: 'cell-house' }, svg).textContent = String(houseFromLagna(lagna, sign));
    const ids = signs[sign] ?? [];
    writeLines(svg, x + cell / 2, y + cell / 2 + 2, grahaLines(ids, 2), 'cell-grahas', flags, ids.length > 4, cell - 14);
  }
  // The centre: the lagna, named.
  el('text', { x: 200, y: 192, class: 'centre-sanskrit centre-sanskrit--chart' }, svg).textContent = SIGNS[lagna - 1].sanskrit;
  el('text', { x: 200, y: 222, class: 'centre-english' }, svg).textContent = `${SIGNS[lagna - 1].english} lagna`;
}

/** Draw the chart into `container`. style: 'north' | 'south'. */
export function renderHouseChart(container, { style, lagna, points, flags }) {
  const svg = el('svg', {
    viewBox: `-2 -2 ${SIZE + 4} ${SIZE + 4}`,
    class: `house-chart house-chart--${style}`,
    role: 'img',
    'aria-label': `${style === 'north' ? 'North' : 'South'} Indian chart for ${SIGNS[lagna - 1].sanskrit} lagna: ${describe(points, lagna, flags)}.`,
  });
  el('rect', { x: 0, y: 0, width: SIZE, height: SIZE, class: 'chart-frame' }, svg);
  if (style === 'north') renderNorth(svg, lagna, points, flags);
  else renderSouth(svg, lagna, points, flags);
  container.replaceChildren(svg);
  // A line with many marks can still run wider than its house: shrink it to fit.
  for (const text of svg.querySelectorAll('text[data-max-width]')) {
    const length = text.getComputedTextLength();
    const max = Number(text.dataset.maxWidth);
    if (length > max) text.style.fontSize = `${(parseFloat(getComputedStyle(text).fontSize) * max) / length}px`;
  }
}
