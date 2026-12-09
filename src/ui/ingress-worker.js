// Runs the ingress search off the main thread, so the time slider stays smooth.
import { previousIngress, nextIngress } from '../lib/astro/ingress.js';
import { GRAHA_IDS } from '../lib/astro/positions.js';

const plain = (e) => (e ? { date: e.date.getTime(), from: e.from, to: e.to, retrograde: e.retrograde } : null);

self.onmessage = ({ data: { id, time, node } }) => {
  try {
    const date = new Date(time);
    const summary = {};
    for (const graha of GRAHA_IDS) {
      summary[graha] = {
        previous: plain(previousIngress(graha, date, { node, kind: 'sign' })),
        next: plain(nextIngress(graha, date, { node, kind: 'sign' })),
      };
    }
    self.postMessage({ id, node, summary });
  } catch (err) {
    self.postMessage({ id, node, error: err instanceof Error ? err.message : String(err) });
  }
};
