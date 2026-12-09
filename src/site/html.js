// An `h(tag, attrs, ...children)` that makes HTML strings, for building the
// tables at build time with the same code the browser uses (table-rows.js).
// Listeners (functions) are dropped; text is escaped.

class Html {
  constructor(html) {
    this.html = html;
  }

  toString() {
    return this.html;
  }
}

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function h(tag, attrs = {}, ...children) {
  let attributes = '';
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false || typeof v === 'function') continue;
    attributes += ` ${k}="${escape(v)}"`;
  }
  const inner = children.flat(Infinity)
    .filter((c) => c != null)
    .map((c) => (c instanceof Html ? c.html : escape(c)))
    .join('');
  return new Html(`<${tag}${attributes}>${inner}</${tag}>`);
}

/** Join rows (or other parts) into one HTML string for Astro's set:html. */
export const join = (parts) => parts.map(String).join('');
