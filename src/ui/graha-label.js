// One graha's label in the charts: its abbreviation, then R (retrograde) and
// C (combust) together as one superscript, e.g. Me with "R C" raised beside it.
import { GRAHAS } from '../lib/astro/zodiac.js';

const NS = 'http://www.w3.org/2000/svg';

function tspan(parent, cls, text, attrs = {}) {
  const t = document.createElementNS(NS, 'tspan');
  if (cls) t.setAttribute('class', cls);
  for (const [k, v] of Object.entries(attrs)) t.setAttribute(k, v);
  t.textContent = text;
  parent.appendChild(t);
  return t;
}

/** Append a graha's label to an SVG <text>. `lead` goes before the name (a gap between grahas). */
export function appendGrahaLabel(text, id, flag = {}, { lead = '' } = {}) {
  tspan(text, 'g-name', `${lead}${GRAHAS[id].abbr}`);
  const marks = [flag.retrograde ? 'R' : '', flag.combust ? 'C' : ''].filter(Boolean);
  if (!marks.length) return;
  // Raised with dy, then brought back down by the same amount in the same size,
  // so the next graha stays on the line. Thin spaces keep "R C" from fusing.
  tspan(text, 'g-sup', ` ${marks.join(' ')}`, { dy: '-0.5em' });
  tspan(text, 'g-sup', '​', { dy: '0.5em' });
}

/** Plain-language list of a graha's states, for titles and the positions table. */
export function stateWords(flag = {}) {
  const words = [];
  if (flag.retrograde) words.push('Retrograde');
  if (flag.combust) words.push('Combust');
  return words;
}
