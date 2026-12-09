// The sidereal wheel: nakshatra ring, sign ring with a degree scale, the nine
// grahas at their exact longitudes, and fixed whole-sign house numbers.
//
// Geometry: the zodiac is drawn in "zodiac coordinates" where longitude λ sits
// at screen angle 180° + λ (Mesha 0° at the left, signs running
// counter-clockwise). The zodiac group is then rotated by the lagna sign's
// starting longitude, so the lagna sign always begins at the lagna line on the
// left and houses 1 to 12 run counter-clockwise from there, as on a wheel chart.
import { SIGNS, NAKSHATRAS, GRAHAS, describeLongitude } from '../lib/astro/zodiac.js';
import { formatDegree } from './format.js';
import { appendGrahaLabel, stateWords } from './graha-label.js';

const NS = 'http://www.w3.org/2000/svg';
const R = {
  out: 490, nakIn: 446, signIn: 352,
  markerIn: 336, lanes: [304, 254, 204], laneWidth: 48,
  houseOut: 146, houseIn: 100,
};
const ROTATE_MS = 520;

function el(name, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (parent) parent.appendChild(node);
  return node;
}

const rad = (deg) => (deg * Math.PI) / 180;
/** Point at longitude λ and radius r, in zodiac coordinates. */
const pt = (lambda, r) => [-r * Math.cos(rad(lambda)), r * Math.sin(rad(lambda))];
const f = (n) => n.toFixed(2);

/** Annular sector between radii r1 < r2 from λ1 to λ2 (λ2 > λ1), zodiac coordinates. */
function sector(r1, r2, l1, l2) {
  const [ax, ay] = pt(l1, r2);
  const [bx, by] = pt(l2, r2);
  const [cx, cy] = pt(l2, r1);
  const [dx, dy] = pt(l1, r1);
  const large = l2 - l1 > 180 ? 1 : 0;
  // Increasing λ runs counter-clockwise on screen, which is sweep-flag 0 in SVG.
  return `M${f(ax)} ${f(ay)}A${r2} ${r2} 0 ${large} 0 ${f(bx)} ${f(by)}L${f(cx)} ${f(cy)}A${r1} ${r1} 0 ${large} 1 ${f(dx)} ${f(dy)}Z`;
}

function circle(r, cls, parent) {
  return el('circle', { r, class: cls }, parent);
}

/**
 * Place a text group tangentially at λ, radius r: letters stand on the circle,
 * tops outward, flipped in the lower half of the screen so they never read
 * upside down. `rotation` is the current zodiac rotation.
 */
function placeTangent(g, lambda, r, rotation) {
  const [x, y] = pt(lambda, r);
  const screen = (((180 + lambda - rotation) % 360) + 360) % 360;
  const flip = screen > 180 && screen < 360;
  g.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f(-90 - lambda + (flip ? 180 : 0))})`);
}

export function createWheel(container) {
  const svg = el('svg', {
    viewBox: '-520 -520 1040 1040',
    class: 'wheel',
    role: 'img',
    'aria-labelledby': 'wheel-title wheel-desc',
  });
  el('title', { id: 'wheel-title' }, svg).textContent = 'Sidereal wheel';
  const desc = el('desc', { id: 'wheel-desc' }, svg);

  // Fixed frame: house ring and the lagna line.
  const fixed = el('g', { class: 'wheel-fixed' }, svg);
  el('path', { d: sector(R.houseIn, R.houseOut, 0, 30), class: 'house-first' }, fixed);
  circle(R.houseOut, 'ring-line', fixed);
  circle(R.houseIn, 'ring-line', fixed);
  for (let h = 0; h < 12; h++) {
    const [x1, y1] = pt(h * 30, R.houseIn);
    const [x2, y2] = pt(h * 30, R.houseOut);
    el('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), class: 'ring-line' }, fixed);
    const [tx, ty] = pt(h * 30 + 15, (R.houseIn + R.houseOut) / 2);
    const t = el('text', { x: f(tx), y: f(ty), class: 'house-number' }, fixed);
    t.textContent = String(h + 1);
  }

  // The rotating zodiac.
  const zodiac = el('g', { class: 'wheel-zodiac' }, svg);
  circle(R.out, 'ring-line', zodiac);
  circle(R.nakIn, 'ring-line', zodiac);
  circle(R.signIn, 'ring-line', zodiac);

  const tangentLabels = []; // { g, lambda, r }

  // Nakshatra ring: boundaries and numbers (names are in the tables).
  NAKSHATRAS.forEach((n, i) => {
    const start = (i * 40) / 3;
    const [x1, y1] = pt(start, R.nakIn);
    const [x2, y2] = pt(start, R.out);
    el('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), class: 'ring-line' }, zodiac);
    const g = el('g', { class: 'nak-label' }, zodiac);
    el('title', {}, g).textContent = `${i + 1} ${n.name}`;
    el('text', { class: 'nak-number' }, g).textContent = String(i + 1);
    tangentLabels.push({ g, lambda: start + 20 / 3, r: (R.nakIn + R.out) / 2 });
  });

  // Degree scale on the inner edge of the sign ring, drawn as one path.
  let ticks = '';
  for (let d = 0; d < 360; d++) {
    if (d % 30 === 0) continue;
    const len = d % 10 === 0 ? 22 : d % 5 === 0 ? 14 : 7;
    const [x1, y1] = pt(d, R.signIn);
    const [x2, y2] = pt(d, R.signIn + len);
    ticks += `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`;
  }
  el('path', { d: ticks, class: 'degree-scale', 'aria-hidden': 'true' }, zodiac);

  // Sign ring: boundaries run from the house ring out to the edge; names in two languages.
  SIGNS.forEach((s, i) => {
    const [x1, y1] = pt(i * 30, R.houseOut);
    const [x2, y2] = pt(i * 30, R.out);
    el('line', { x1: f(x1), y1: f(y1), x2: f(x2), y2: f(y2), class: 'sign-boundary' }, zodiac);
    const g = el('g', { class: 'sign-label' }, zodiac);
    el('text', { y: -12, class: 'sign-sanskrit' }, g).textContent = s.sanskrit;
    el('text', { y: 18, class: 'sign-english' }, g).textContent = s.english;
    tangentLabels.push({ g, lambda: i * 30 + 15, r: R.signIn + 52 });
  });

  // Grahas.
  const grahaLayer = el('g', { class: 'grahas' }, zodiac);
  const grahaNodes = {};
  for (const id of Object.keys(GRAHAS)) {
    const g = el('g', { class: `graha graha-${id}` }, grahaLayer);
    const title = el('title', {}, g);
    const marker = el('line', { class: 'graha-marker' }, g);
    const leader = el('line', { class: 'graha-leader' }, g);
    const label = el('g', { class: 'graha-label' }, g);
    const name = el('text', { y: -11, class: 'graha-name' }, label);
    const degree = el('text', { y: 15, class: 'graha-degree' }, label);
    grahaNodes[id] = { g, title, marker, leader, label, name, degree, lambda: 0, r: R.lanes[0] };
  }

  // Lagna line: fixed at the left, where the lagna sign begins.
  el('line', { x1: -R.houseIn, y1: 0, x2: -(R.out + 22), y2: 0, class: 'lagna-line' }, svg);

  // Centre: the lagna's name.
  const centre = el('g', { class: 'wheel-centre' }, svg);
  const centreSanskrit = el('text', { y: -4, class: 'centre-sanskrit' }, centre);
  const centreEnglish = el('text', { y: 34, class: 'centre-english' }, centre);

  container.replaceChildren(svg);

  let rotation = 0; // current zodiac rotation in degrees (continuous, not wrapped)
  // Below this rendered width the wheel drops its small labels (see the CSS container query).
  const COMPACT_BELOW = 500;
  let compact = false;
  let last = null; // the last points and flags, to lay out again on resize
  let animation = 0;

  function applyRotation(rot) {
    zodiac.setAttribute('transform', `rotate(${f(rot)})`);
    for (const l of tangentLabels) placeTangent(l.g, l.lambda, l.r, rot);
    for (const n of Object.values(grahaNodes)) placeTangent(n.label, n.lambda, n.r, rot);
  }

  function setLagna(lagna, { animate = true } = {}) {
    const target = (lagna - 1) * 30;
    // Turn the short way round.
    const delta = ((((target - rotation) % 360) + 540) % 360) - 180;
    const from = rotation;
    const to = rotation + delta;
    rotation = to;
    const name = SIGNS[lagna - 1].sanskrit;
    centreSanskrit.textContent = name;
    // Fit the name inside the inner circle (about 0.62 em per letter in the wide cut).
    centreSanskrit.style.fontSize = `${Math.min(46, (R.houseIn * 1.7) / (name.length * 0.62)).toFixed(1)}px`;
    centreEnglish.textContent = `${SIGNS[lagna - 1].english} lagna`;
    cancelAnimationFrame(animation);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || reduce || delta === 0) {
      applyRotation(to);
      return;
    }
    const start = performance.now();
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    const step = (now) => {
      const t = Math.min(1, (now - start) / ROTATE_MS);
      applyRotation(from + (to - from) * ease(t));
      if (t < 1) animation = requestAnimationFrame(step);
    };
    animation = requestAnimationFrame(step);
  }

  /**
   * Place labels so they never overlap: each graha takes the innermost free
   * lane; where a lane is crowded anyway (several grahas within a few degrees),
   * the labels in it are spread apart along the lane, and a leader line still
   * runs to the exact degree. Returns { [id]: { r, angle } }.
   */
  function layoutLabels(points) {
    // In compact mode (a narrow wheel) labels are one line but set larger, so they need more room.
    const width = compact ? R.laneWidth * 1.3 : R.laneWidth;
    const gapAt = (r) => ((width * 2) / r) * (180 / Math.PI); // label width as an angle
    const diff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
    const lanesUsed = R.lanes.map(() => []);
    const sorted = [...points].sort((a, b) => a.sidereal - b.sidereal);
    for (const p of sorted) {
      let lane = R.lanes.findIndex((r, i) => lanesUsed[i].every((q) => Math.abs(diff(p.sidereal, q.sidereal)) >= gapAt(r)));
      if (lane < 0) {
        // Every lane is crowded here: take the one with the fewest near neighbours.
        const near = lanesUsed.map((qs, i) => qs.filter((q) => Math.abs(diff(p.sidereal, q.sidereal)) < gapAt(R.lanes[i])).length);
        lane = near.indexOf(Math.min(...near));
      }
      lanesUsed[lane].push({ id: p.id, sidereal: p.sidereal, angle: p.sidereal });
    }
    // Spread each lane's labels until neighbours are at least one label apart.
    lanesUsed.forEach((items, i) => {
      if (items.length < 2) return;
      const gap = gapAt(R.lanes[i]);
      items.sort((a, b) => a.angle - b.angle);
      for (let iter = 0; iter < 200; iter++) {
        let moved = false;
        for (let k = 0; k < items.length; k++) {
          const a = items[k];
          const b = items[(k + 1) % items.length];
          if (a === b) continue;
          const d = diff(b.angle, a.angle);
          if (d >= 0 && d < gap) {
            const push = (gap - d) / 2 + 0.01;
            a.angle -= push;
            b.angle += push;
            moved = true;
          }
        }
        if (!moved) break;
      }
    });
    const result = {};
    lanesUsed.forEach((items, i) => {
      for (const it of items) result[it.id] = { r: R.lanes[i], angle: it.angle };
    });
    return result;
  }

  /** Update graha positions. `points` from grahaPositions(); `flags` by id: { retrograde, combust }. */
  function setPositions(points, flags) {
    last = { points, flags };
    const layout = layoutLabels(points);
    const summary = [];
    for (const p of points) {
      const n = grahaNodes[p.id];
      const d = describeLongitude(p.sidereal);
      n.lambda = layout[p.id].angle;
      n.r = layout[p.id].r;
      const [mx1, my1] = pt(p.sidereal, R.signIn);
      const [mx2, my2] = pt(p.sidereal, R.markerIn);
      n.marker.setAttribute('x1', f(mx1)); n.marker.setAttribute('y1', f(my1));
      n.marker.setAttribute('x2', f(mx2)); n.marker.setAttribute('y2', f(my2));
      const [lx2, ly2] = pt(n.lambda, n.r + 26);
      n.leader.setAttribute('x1', f(mx2)); n.leader.setAttribute('y1', f(my2));
      n.leader.setAttribute('x2', f(lx2)); n.leader.setAttribute('y2', f(ly2));
      n.name.replaceChildren();
      appendGrahaLabel(n.name, p.id, flags[p.id]);
      n.degree.textContent = formatDegree(d.degreeInSign, { seconds: false });
      const states = stateWords(flags[p.id]);
      const text = `${GRAHAS[p.id].sanskrit} (${GRAHAS[p.id].english}) ${formatDegree(d.degreeInSign)} ${SIGNS[d.sign - 1].sanskrit}${states.length ? `, ${states.join(', ').toLowerCase()}` : ''}`;
      n.title.textContent = text;
      summary.push(text);
    }
    desc.textContent = `${summary.join('; ')}.`;
    applyRotation(rotation);
  }

  new ResizeObserver(([entry]) => {
    const isCompact = entry.contentRect.width < COMPACT_BELOW;
    if (isCompact !== compact) {
      compact = isCompact;
      if (last) setPositions(last.points, last.flags);
    }
  }).observe(container);

  return { setLagna, setPositions };
}
