// Wires the page: state, time controls, and every view.
import { grahaPositions } from '../lib/astro/positions.js';
import { isCombust } from '../lib/astro/combustion.js';
import { SIGNS } from '../lib/astro/zodiac.js';
import { createWheel } from './wheel.js';
import { renderHouseChart } from './house-chart.js';
import { createMatrix, renderPositions, renderIngresses } from './tables.js';
import { createTape } from './time-tape.js';
import { initialState, persist, clampTime, MIN_TIME, MAX_TIME, MOON_NOTE_AFTER } from './state.js';
import { formatDateTime, utcOffset, toLocalInputValue, formatDegree } from './format.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const state = initialState();
let positions = null; // last grahaPositions() result
let flags = {};

// ---------- views ----------

const wheel = createWheel($('#wheel'));
const matrix = createMatrix($('#matrix'), (lagna) => setLagna(lagna));
const tape = createTape($('#tape'), {
  getTime: () => state.time.getTime(),
  onScrub: (t) => setTime(t, { commit: false }),
  onCommit: (t) => setTime(t),
  step: (t, n) => shifted(t, n),
  min: MIN_TIME,
  max: MAX_TIME,
  describe: (t) => formatDateTime(new Date(t)),
});

function computeFlags(points) {
  const sun = points.find((p) => p.id === 'sun');
  return Object.fromEntries(points.map((p) => [p.id, {
    // Rahu and Ketu always move backwards on average, so they are not marked.
    retrograde: p.retrograde && p.id !== 'rahu' && p.id !== 'ketu',
    combust: isCombust(p, sun.sidereal),
  }]));
}

function showError(message) {
  const box = $('#calc-error');
  box.hidden = !message;
  box.querySelector('p').textContent = message ?? '';
}

function renderTime() {
  $('#readout-time').textContent = formatDateTime(state.time);
  $('#readout-time').setAttribute('datetime', state.time.toISOString());
  $('#readout-offset').textContent = utcOffset(state.time);
  $('#readout-mode').textContent = state.live ? 'Live, updates every minute' : 'Chosen time';
  $('#now').setAttribute('aria-pressed', String(state.live));
  const input = $('#when');
  if (document.activeElement !== input) input.value = toLocalInputValue(state.time);
  const t = state.time.getTime();
  const notes = [];
  if (t <= MIN_TIME || t >= MAX_TIME) notes.push('This page covers 1900 to 2100.');
  if (t >= MOON_NOTE_AFTER) notes.push('After 2080 the Moon may be up to 1′ out, because Earth’s future rotation is a prediction.');
  $('#time-note').textContent = notes.join(' ');
  tape.render();
}

function renderSky() {
  try {
    positions = grahaPositions(state.time, { node: state.node });
  } catch (err) {
    showError(`The positions could not be calculated for this time (${err instanceof Error ? err.message : err}). Choose another time, or press Now.`);
    return;
  }
  showError(null);
  flags = computeFlags(positions.points);
  wheel.setPositions(positions.points, flags);
  matrix.setPositions(positions.points);
  $('#ayanamsa').textContent = formatDegree(positions.ayanamsa.true);
  $('#node-kind').textContent = state.node === 'mean' ? 'mean node' : 'true node';
  renderLagnaViews();
}

function renderLagnaViews() {
  if (!positions) return;
  const s = SIGNS[state.lagna - 1];
  $('#lagna-heading').textContent = `${s.sanskrit} lagna`;
  $('#lagna-english').textContent = `${s.english} rising: houses counted from ${s.sanskrit}.`;
  renderHouseChart($('#house-chart'), { style: state.chart, lagna: state.lagna, points: positions.points, flags });
  renderPositions($('#positions tbody'), { points: positions.points, flags, lagna: state.lagna });
  $('#lagna-select').value = String(state.lagna);
  for (const b of $$('[data-chart]')) b.setAttribute('aria-pressed', String(b.dataset.chart === state.chart));
  for (const b of $$('[data-node]')) b.setAttribute('aria-pressed', String(b.dataset.node === state.node));
  matrix.setLagna(state.lagna);
}

// ---------- ingresses (in a worker) ----------

let worker = null;
let requestId = 0;
let ingress = { valid: null, pendingTimer: 0 }; // valid: { from, to, node } window where the summary holds

try {
  worker = new Worker(new URL('./ingress-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.id !== requestId) return; // a newer request is on its way
    clearTimeout(ingress.pendingTimer);
    $('#ingresses').removeAttribute('aria-busy');
    if (data.error) {
      $('#ingress-error').hidden = false;
      return;
    }
    $('#ingress-error').hidden = true;
    renderIngresses($('#ingresses tbody'), data.summary);
    // The summary stays true until the earliest next ingress or before the latest previous one.
    const events = Object.values(data.summary);
    const from = Math.max(...events.map((e) => e.previous?.date ?? -Infinity));
    const to = Math.min(...events.map((e) => e.next?.date ?? Infinity));
    ingress.valid = { from, to, node: data.node };
  };
} catch {
  $('#ingress-error').hidden = false;
}

function refreshIngresses() {
  if (!worker) return;
  const t = state.time.getTime();
  const v = ingress.valid;
  if (v && v.node === state.node && t >= v.from && t < v.to) return; // still correct
  requestId += 1;
  ingress.valid = null;
  clearTimeout(ingress.pendingTimer);
  // Show the loading rows only if the answer is slow, so they never flash.
  ingress.pendingTimer = setTimeout(() => {
    $('#ingresses').setAttribute('aria-busy', 'true');
    renderIngresses($('#ingresses tbody'), null);
  }, 200);
  worker.postMessage({ id: requestId, time: t, node: state.node });
}

// ---------- state changes ----------

function setTime(t, { live = false, commit = true } = {}) {
  state.live = live;
  state.time = new Date(clampTime(t));
  renderTime();
  renderSky();
  if (commit) {
    refreshIngresses();
    persist(state);
  }
}

function setLagna(lagna) {
  if (lagna === state.lagna) return;
  state.lagna = lagna;
  wheel.setLagna(lagna);
  renderLagnaViews();
  persist(state);
}

// ---------- controls ----------

$('#lagna-select').addEventListener('change', (e) => setLagna(Number(e.target.value)));
// Previous and next walk the zodiac in order, wrapping from Meena to Mesha.
$('#lagna-prev').addEventListener('click', () => setLagna(((state.lagna + 10) % 12) + 1));
$('#lagna-next').addEventListener('click', () => setLagna((state.lagna % 12) + 1));

for (const b of $$('[data-chart]')) {
  b.addEventListener('click', () => {
    state.chart = b.dataset.chart;
    renderLagnaViews();
    persist(state);
  });
}

for (const b of $$('[data-node]')) {
  b.addEventListener('click', () => {
    state.node = b.dataset.node;
    renderSky();
    refreshIngresses();
    persist(state);
  });
}

$('#now').addEventListener('click', () => setTime(Date.now(), { live: true }));

$('#when').addEventListener('change', (e) => {
  const t = Date.parse(e.target.value); // datetime-local parses as local time
  if (Number.isFinite(t)) setTime(t);
});

// Time scales: the tape's units and the back / forward steps.
const SCALES = {
  hours: { step: (d, n) => d.setTime(d.getTime() + n * 3600000), unit: 'hour' },
  days: { step: (d, n) => d.setDate(d.getDate() + n), unit: 'day' },
  months: { step: (d, n) => d.setMonth(d.getMonth() + n), unit: 'month' },
  years: { step: (d, n) => d.setFullYear(d.getFullYear() + n), unit: 'year' },
};
let scale = 'days';

function shifted(base, n) {
  const d = new Date(base);
  SCALES[scale].step(d, n);
  return d.getTime();
}

for (const input of $$('input[name="scale"]')) {
  input.addEventListener('change', () => {
    scale = input.value;
    tape.setScale(scale);
    $('#back-label').textContent = `1 ${SCALES[scale].unit} back`;
    $('#forward-label').textContent = `1 ${SCALES[scale].unit} on`;
  });
}

$('#back').addEventListener('click', () => setTime(shifted(state.time.getTime(), -1)));
$('#forward').addEventListener('click', () => setTime(shifted(state.time.getTime(), 1)));

// Live mode: follow the clock.
setInterval(() => {
  if (state.live && document.visibilityState === 'visible') setTime(Date.now(), { live: true });
}, 60000);
document.addEventListener('visibilitychange', () => {
  if (state.live && document.visibilityState === 'visible') setTime(Date.now(), { live: true });
});

// ---------- fit both charts on one screen ----------

// The charts are equal squares sized to the screen height left below the lagna
// strip, so the wheel and the house chart are both fully in view together.
const BOTTOM_MARGIN = 16;
function fitCharts() {
  if (!window.matchMedia('(min-width: 60rem)').matches) return;
  const square = document.querySelector('.chart-square');
  const charts = document.querySelector('.charts');
  // Distance from the top of the page to the top of the squares, with nothing scrolled.
  const top = charts.getBoundingClientRect().top + window.scrollY + (square.getBoundingClientRect().top - charts.getBoundingClientRect().top);
  document.documentElement.style.setProperty('--charts-offset', `${Math.ceil(top + BOTTOM_MARGIN)}px`);
}
new ResizeObserver(fitCharts).observe(document.querySelector('.topbar'));
window.addEventListener('resize', fitCharts);
document.fonts?.ready.then(fitCharts);

// ---------- start ----------

document.documentElement.classList.add('js');
wheel.setLagna(state.lagna, { animate: false });
setTime(state.time.getTime(), { live: state.live });
