// Turns the words of a slide into a transparent layer that sits on top of its picture.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// *stars* color the words between them.
const rich = s => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const p = (t, cls) => (t ? `<p class="${cls}">${rich(t)}</p>` : '');
const YES = '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="21" fill="#5cc4b4"/><path d="M12 22l6 6 12-13" fill="none" stroke="#080c22" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const UNSURE = '<svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="21" fill="#ffc266"/><path d="M15 16.500a6 6 0 1 1 8.500 5.500c-2 1-2.500 2-2.500 4" fill="none" stroke="#080c22" stroke-width="4" stroke-linecap="round"/><circle cx="21" cy="32" r="2.700" fill="#080c22"/></svg>';

export function layerHtml(post, i, css) {
  const s = post.slides[i];
  const title = i === 0 ? `<h1>${rich(s.title)}</h1>` : `<h2>${rich(s.title)}</h2>`;
  const times = s.times ? `<div class="times">${s.times.map(x => `<div class="when">${esc(x.when)}</div><div>${esc(x.what)}</div>`).join('')}</div>` : '';
  const sides = s.known || s.unclear ? `<div class="sides">${(s.known || []).map(x => `<div class="side">${YES}${rich(x)}</div>`).join('')}${(s.unclear || []).map(x => `<div class="side">${UNSURE}${rich(x)}</div>`).join('')}</div>` : '';
  const swipe = i === 0 ? '<div class="swipe">Swipe<svg width="46" height="24" viewBox="0 0 46 24" fill="none" stroke="currentColor" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h41M33 2l10 10-10 10"/></svg></div>' : '';
  return `<!doctype html><html lang="${esc(post.lang || 'en')}"><meta charset="utf-8"><style>${css}</style><div class="slide${s.photo ? ' photo' : ''}"><div class="shade"></div><div class="brand">SynthDigest</div>${swipe}
<div class="words">${s.number ? `<div class="big">${esc(s.number)}</div>` : ''}${title}${p(s.body, 'body')}${times}${sides}${p(s.follow, 'follow')}${p(s.note, 'note')}</div></div></html>`;
}
