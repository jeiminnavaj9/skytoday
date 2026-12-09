// The build-time HTML: the same row builders as the browser, as strings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { h, join } from '../src/site/html.js';
import { positionRows, ingressRows, matrixRow } from '../src/ui/table-rows.js';
import { grahaPositions } from '../src/lib/astro/positions.js';
import { grahaFlags } from '../src/lib/astro/flags.js';
import { lagnaMatrix } from '../src/lib/astro/zodiac.js';

test('the string h escapes text and drops listeners', () => {
  const html = String(h('a', { href: '/x?a=1&b="2"', onclick: () => {} }, '<b>', h('span', {}, 'ok')));
  assert.equal(html, '<a href="/x?a=1&amp;b=&quot;2&quot;">&lt;b&gt;<span>ok</span></a>');
});

test('the positions and matrix rows render at build time', () => {
  const sky = grahaPositions(new Date(Date.UTC(2025, 2, 29, 18)));
  const flags = grahaFlags(sky.points);
  const rows = join(positionRows(h, { points: sky.points, flags, lagna: 8 }));
  assert.equal(rows.match(/<tr>/g).length, 9);
  // Guru was in Vrishabha (Taurus) all of March 2025.
  assert.match(rows, /Guru<\/span>(?:(?!<\/tr>).)*Vrishabha/s);
  assert.match(rows, /Budha<\/span>.*?Retrograde<\/span><span class="state-word">Combust/s);
  const { houses } = lagnaMatrix(sky.points)[7];
  const row = String(matrixRow(h, 8, { houses, current: true }).row);
  assert.match(row, /class="is-current"/);
  assert.match(row, /aria-current="true"/);
  assert.equal(row.match(/<td /g).length, 9);
});

test('loading rows render without a summary', () => {
  const rows = join(ingressRows(h, null, { date: String, dateTime: String }));
  assert.equal(rows.match(/skeleton-row/g).length, 9);
});
