// The time tape: a ruler of dates that slides under a fixed needle. Drag it (or
// scroll sideways over it) to move through time; it stays where it is left, and
// a flick coasts to a stop. Arrow keys step one unit, Page Up and Page Down ten.
const NS = 'http://www.w3.org/2000/svg';
const HEIGHT = 48;
const DAY = 86400000;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

// For each scale: how long one unit is (for dragging), how wide it is drawn,
// where ticks start and how they step (local calendar), and how each tick looks.
const SCALES = {
  hours: {
    unitMs: 3600000, px: 14,
    start: (d) => d.setMinutes(0, 0, 0),
    next: (d) => d.setHours(d.getHours() + 1),
    tick: (d) => {
      const h = d.getHours();
      if (h === 0) return { size: 'major', label: `${d.getDate()} ${MONTHS[d.getMonth()]}` };
      if (h % 6 === 0) return { size: 'mid', label: `${pad(h)}:00` };
      return { size: 'minor' };
    },
  },
  days: {
    unitMs: DAY, px: 12,
    start: (d) => d.setHours(0, 0, 0, 0),
    next: (d) => d.setDate(d.getDate() + 1),
    tick: (d) => {
      const day = d.getDate();
      if (day === 1) return { size: 'major', label: d.getMonth() === 0 ? String(d.getFullYear()) : MONTHS[d.getMonth()] };
      if (day === 10 || day === 20) return { size: 'mid', label: String(day) };
      return { size: 'minor' };
    },
  },
  months: {
    unitMs: 30.436875 * DAY, px: 20,
    start: (d) => { d.setDate(1); d.setHours(0, 0, 0, 0); },
    next: (d) => d.setMonth(d.getMonth() + 1),
    tick: (d) => {
      const m = d.getMonth();
      if (m === 0) return { size: 'major', label: String(d.getFullYear()) };
      if (m % 3 === 0) return { size: 'mid', label: MONTHS[m] };
      return { size: 'minor' };
    },
  },
  years: {
    unitMs: 365.2425 * DAY, px: 9,
    start: (d) => { d.setMonth(0, 1); d.setHours(0, 0, 0, 0); },
    next: (d) => d.setFullYear(d.getFullYear() + 1),
    tick: (d) => {
      const y = d.getFullYear();
      if (y % 10 === 0) return { size: 'major', label: String(y) };
      if (y % 5 === 0) return { size: 'mid' };
      return { size: 'minor' };
    },
  },
};
const TICK = { major: 20, mid: 13, minor: 7 };

/**
 * container: the element with role="slider".
 * getTime(): the time shown now (ms). onScrub(ms): move without committing.
 * onCommit(ms): settle on a time. step(ms, n): the time n units on, by the calendar.
 */
export function createTape(container, { getTime, onScrub, onCommit, step, min, max, describe }) {
  let scale = 'days';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'tape-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('height', String(HEIGHT));
  const ticks = document.createElementNS(NS, 'g');
  const needle = document.createElementNS(NS, 'g');
  needle.setAttribute('class', 'tape-needle');
  svg.append(ticks, needle);
  container.replaceChildren(svg);
  container.setAttribute('aria-valuemin', String(min));
  container.setAttribute('aria-valuemax', String(max));

  const clamp = (t) => Math.min(max, Math.max(min, t));
  let width = container.clientWidth || 300;

  function render() {
    const t = getTime();
    const s = SCALES[scale];
    const cx = width / 2;
    const span = (cx / s.px + 2) * s.unitMs;
    const d = new Date(t - span);
    s.start(d);
    const parts = [];
    for (let guard = 0; d.getTime() <= t + span && guard < 400; guard++) {
      const x = cx + ((d.getTime() - t) / s.unitMs) * s.px;
      const { size, label } = s.tick(d);
      parts.push(`<line class="tape-tick tape-tick--${size}" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="0" y2="${TICK[size]}"/>`);
      if (label) parts.push(`<text class="tape-label tape-label--${size}" x="${(x + 3).toFixed(1)}" y="${HEIGHT - 8}">${label}</text>`);
      s.next(d);
    }
    ticks.innerHTML = parts.join('');
    needle.innerHTML = `<line x1="${cx}" x2="${cx}" y1="0" y2="${HEIGHT}"/><path d="M${cx - 6} 0h12l-6 7z"/>`;
    svg.setAttribute('width', String(width));
    svg.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
    container.setAttribute('aria-valuenow', String(t));
    container.setAttribute('aria-valuetext', describe(t));
  }

  new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    render();
  }).observe(container);

  // Scrubbing is drawn at most once a frame.
  let pending = null;
  let frame = 0;
  function scrubTo(t) {
    pending = clamp(t);
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; onScrub(pending); });
  }
  function commit() {
    cancelAnimationFrame(frame);
    frame = 0;
    // A dragged time settles on the whole minute, as the date field shows it.
    const t = pending ?? getTime();
    pending = null;
    onCommit(clamp(Math.round(t / 60000) * 60000));
  }

  // ---- drag, with a coast after a flick ----
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let drag = null; // { x, t, v, lastX, lastTime }
  let coast = 0;
  const msPerPx = () => SCALES[scale].unitMs / SCALES[scale].px;

  container.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    cancelAnimationFrame(coast);
    container.setPointerCapture(e.pointerId);
    container.classList.add('is-dragging');
    drag = { x: e.clientX, t: pending ?? getTime(), v: 0, lastX: e.clientX, lastTime: e.timeStamp };
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dt = Math.max(1, e.timeStamp - drag.lastTime);
    drag.v = 0.8 * ((e.clientX - drag.lastX) / dt) + 0.2 * drag.v; // px per ms, smoothed
    drag.lastX = e.clientX;
    drag.lastTime = e.timeStamp;
    // Pulling the tape left brings later dates under the needle.
    scrubTo(drag.t - (e.clientX - drag.x) * msPerPx());
  });
  function endDrag(e) {
    if (!drag) return;
    container.classList.remove('is-dragging');
    let v = e.timeStamp - drag.lastTime > 80 ? 0 : drag.v;
    drag = null;
    if (reduceMotion.matches || Math.abs(v) < 0.3) { commit(); return; }
    let last = performance.now();
    const run = (now) => {
      const dt = now - last;
      last = now;
      const t = clamp((pending ?? getTime()) - v * dt * msPerPx());
      scrubTo(t);
      v *= Math.pow(0.994, dt);
      if (Math.abs(v) > 0.02 && t > min && t < max) coast = requestAnimationFrame(run);
      else commit();
    };
    coast = requestAnimationFrame(run);
  }
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);

  // ---- sideways scrolling (trackpads, shift + wheel) ----
  let wheelTimer = 0;
  container.addEventListener('wheel', (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx) return;
    e.preventDefault();
    scrubTo((pending ?? getTime()) + dx * msPerPx());
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(commit, 250);
  }, { passive: false });

  // ---- keyboard ----
  container.addEventListener('keydown', (e) => {
    const n = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[e.key];
    if (!n) return;
    e.preventDefault();
    cancelAnimationFrame(coast);
    pending = null;
    onCommit(clamp(step(getTime(), n)));
  });

  return {
    render,
    setScale(next) {
      scale = next;
      render();
    },
  };
}
