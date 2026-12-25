// Turns one post (posts/<name>/post.json) into HTML slides.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Small seeded generator, so the same post always draws the same picture.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

// `count` dots around a ring, `links` of all possible pairs joined.
function nodes({ count = 12, links = 0, seed = 7, wide = false }) {
  const W = 900, H = wide ? 560 : 640, r = wide ? 27 : 24;
  const pts = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    return [W / 2 + Math.cos(a) * (W / 2 - 40), H / 2 + Math.sin(a) * (H / 2 - 36)];
  });
  const pairs = [];
  for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) pairs.push([i, j]);
  const rand = rng(seed);
  for (let i = pairs.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
  }
  const lines = pairs.slice(0, links).map(([a, b]) =>
    `<line x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}"/>`).join('');
  const dots = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}"><g stroke="currentColor" stroke-width="3">${lines}</g><g fill="var(--pop)">${dots}</g></svg>`;
}

const p = (t, cls = 'body') => (t ? `<p class="${cls}">${esc(t)}</p>` : '');

const layouts = {
  cover: s => `<h1>${esc(s.title)}</h1><div class="nodes">${nodes({ ...s.nodes, wide: true })}</div>`,
  text: s => `<h2>${esc(s.title)}</h2>${p(s.body, s.number ? 'body' : 'body lead')}` +
    (s.number ? `<div class="push"><div class="big">${esc(s.number)}</div><p class="label">${esc(s.label)}</p></div>` : ''),
  number: s => `<h2>${esc(s.title)}</h2><div class="push"><div class="big">${esc(s.number)}</div><p class="label">${esc(s.label)}</p></div>${p(s.body)}`,
  times: s => `<h2>${esc(s.title)}</h2><div class="times">${s.items.map(i =>
    `<div class="when">${esc(i.when)}</div><div>${esc(i.what)}</div>`).join('')}</div>${p(s.note, 'note push')}`,
  graph: s => `<h2>${esc(s.title)}</h2>${p(s.body)}<div class="nodes">${nodes(s.nodes)}</div>${p(s.note, 'note')}`,
  sides: s => `<h2>${esc(s.title)}</h2><div class="sides">${['a', 'b'].map(k =>
    `<div class="side ${k}"><h3>${esc(s[k].title)}</h3>${s[k].lines.map(l => p(l, '')).join('')}</div>`).join('')}</div>`,
  close: s => `<h2>${esc(s.title)}</h2>${p(s.body, 'body lead')}<div class="push"><p class="follow">${esc(s.follow)}</p>${p(s.source, 'note')}</div>`,
};

export const slideTypes = Object.keys(layouts);

export function slideHtml(post, i, css) {
  const s = post.slides[i], n = post.slides.length;
  if (!layouts[s.type]) throw new Error(`Slide ${i + 1}: unknown type "${s.type}". Use one of: ${slideTypes.join(', ')}`);
  const cls = ['slide', `theme-${post.theme}`, s.invert && 'invert', i === 0 && 'first', i === n - 1 && 'last'].filter(Boolean).join(' ');
  const x = 90 + (900 * i) / (n - 1);
  return `<!doctype html><html lang="${esc(post.lang || 'en')}"><meta charset="utf-8"><style>${css}</style>
<div class="${cls}">${layouts[s.type](s)}
<div class="thread"><i style="left:${i === 0 ? 0 : x}px"></i></div>
<div class="foot"><span>SynthDigest</span><span>${i === 0 ? 'Swipe' : i === n - 1 ? '' : esc(post.topic)}</span></div></div></html>`;
}
