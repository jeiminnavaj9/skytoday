// Page state: lives in the URL (so a view can be shared or bookmarked), with
// the chart style and node type also remembered in localStorage.

export const MIN_TIME = Date.UTC(1900, 0, 1);
export const MAX_TIME = Date.UTC(2100, 11, 31, 23, 59);
/** After this the Moon's position is less certain (future ΔT). */
export const MOON_NOTE_AFTER = Date.UTC(2080, 0, 1);

const STORAGE_KEY = 'skytoday.settings';

function readStored() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function writeStored(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage can be full or blocked; the setting still applies for this visit.
  }
}

export function clampTime(t) {
  return Math.min(MAX_TIME, Math.max(MIN_TIME, t));
}

/** Initial state from the URL, then stored settings, then defaults. */
export function initialState() {
  const params = new URLSearchParams(location.search);
  const stored = readStored();
  const t = params.get('t') ? Date.parse(params.get('t')) : NaN;
  const lagna = Number(params.get('lagna'));
  const chart = params.get('chart') ?? stored.chart;
  const node = params.get('node') ?? stored.node;
  return {
    live: !Number.isFinite(t),
    time: new Date(Number.isFinite(t) ? clampTime(t) : Date.now()),
    lagna: Number.isInteger(lagna) && lagna >= 1 && lagna <= 12 ? lagna : (Number(stored.lagna) || 1),
    chart: chart === 'south' ? 'south' : 'north',
    node: node === 'mean' ? 'mean' : 'true',
  };
}

/** Mirror the state into the URL (without adding history entries) and storage. */
export function persist(state) {
  const params = new URLSearchParams();
  if (!state.live) params.set('t', state.time.toISOString());
  params.set('lagna', String(state.lagna));
  params.set('chart', state.chart);
  params.set('node', state.node);
  history.replaceState(null, '', `${location.pathname}?${params}`);
  writeStored({ chart: state.chart, node: state.node, lagna: state.lagna });
}
