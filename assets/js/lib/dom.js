// DOM, formatting, storage, menu and toast helpers. No dependencies.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const P = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7-7-1z"/>',
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
  markets: '<path d="M4 20V11M9.5 20V5M15 20v-6M20.5 20V9"/>',
  chats: '<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>',
  agents: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.8 2.6 2.6 3 5.2"/>',
  library: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10v16H5.5A1.5 1.5 0 0 1 4 18.5z"/><path d="M10 4h8.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H10"/>',
  models: '<rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9.5 9.5h5v5h-5zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  pulse: '<path d="M3 12h4l2.5-6 4.5 12 2.5-6H21"/>',
  risk: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8h.01"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M15 4v16"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  chevr: '<path d="m9 6 6 6-6 6"/>',
  chevl: '<path d="m15 6-6 6 6 6"/>',
  ur: '<path d="M7 17 17 7M8 7h9v9"/>',
  right: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="currentColor" stroke="none"/>',
  clip: '<path d="m20 11.5-8.3 8.3a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4M12 16.8h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.4 3.2 8 7.5 9 4.3-1 7.5-4.6 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2.5"/><path d="M9.5 9.5h5v5h-5z"/>',
  db: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8"/>',
  file: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7 14h10"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 15h.01M12 15h.01M15.5 15v2.5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3"/>',
  flask: '<path d="M9.5 3h5M10.5 3v6L5 18.5A1.7 1.7 0 0 0 6.5 21h11a1.7 1.7 0 0 0 1.5-2.5L13.5 9V3"/><path d="M7.5 15h9"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  more: '<circle cx="5.5" cy="12" r="1.1" fill="currentColor"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/><circle cx="18.5" cy="12" r="1.1" fill="currentColor"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 3.5-5"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z"/>',
  starf: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9-4.3-4.1 5.9-.8z" fill="currentColor"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.4 5.7"/><path d="M20 4.5V11h-6.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  bookmark: '<path d="M6.5 4h11v16.5L12 16.5l-5.5 4z"/>',
  bookmarkf: '<path d="M6.5 4h11v16.5L12 16.5l-5.5 4z" fill="currentColor"/>',
  pen: '<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/>',
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  brief: '<path d="M7 4h10a1.5 1.5 0 0 1 1.5 1.5v13A1.5 1.5 0 0 1 17 20H7a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 7 4z"/><path d="M9 8.5h6M9 12h6M9 15.5h3.5"/>',
  folio: '<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/>',
  macro: '<path d="M3 20.5h18M4.5 17.5h15M6 17.5V10M10 17.5V10M14 17.5V10M18 17.5V10M3.5 8.5 12 3.5l8.5 5z"/>',
  zap: '<path d="M10 21.5 13.5 13H6.5L14 2.5 10.5 11h7z"/>',
  index: '<path d="M3 17.5 9 11.5l4 4 8-8"/><path d="M15.5 7.5H21V13"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.4c-.6-.9-1.6-1.4-2.8-1.4-1.7 0-3 .9-3 2.2 0 3 6 1.5 6 4.3 0 1.3-1.4 2.3-3.1 2.3-1.3 0-2.4-.5-3-1.5M12 6v1.9M12 16.8V18"/>',
  drop: '<path d="M12 3.5s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  bank: '<path d="M3 20.5h18M5 17.5V10M9.5 17.5V10M14.5 17.5V10M19 17.5V10M3 8.5 12 3.5l9 5z"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  pie: '<path d="M20.5 13A8.5 8.5 0 1 1 11 3.5V13z"/><path d="M14.5 3.7A8.5 8.5 0 0 1 20.3 9.5h-5.8z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 9.5h16M8.5 3v4M15.5 3v4"/>',
  down: '<path d="M7 7l10 10M17 8v9H8"/>',
  upr: '<path d="M7 17 17 7M8 7h9v9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6"/>',
  out: '<path d="M14.5 4H19v16h-4.5M10 8l-4 4 4 4M6 12h10"/>',
  memory: '<path d="M9.5 4.5a3 3 0 0 0-3 3v.5a3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 .5V7a2.5 2.5 0 0 0-3-2.5zM14.5 4.5a3 3 0 0 1 3 3v.5a3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 .5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  play: '<path d="M7.5 5v14l11-7z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  dot: '<circle cx="12" cy="12" r="2.5" fill="currentColor"/>',
  wallet: '<path d="M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1z"/><path d="M4 7V6a2 2 0 0 1 2-2h11v3M16 13.5h.01"/>',
  guide: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.8M12 17h.01"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  wand: '<path d="m4 20 11-11M14 4v3M12.5 5.5h3M19 9v3M17.5 10.5h3"/>',
  // finance set: categories, money movement, privacy
  cart: '<path d="M3.5 4.5h2l2 10.5h10.5l2-7.5H7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
  bus: '<rect x="5" y="3.5" width="14" height="14" rx="3"/><path d="M5 11h14M8 17.5V20M16 17.5V20"/><circle cx="8.5" cy="14.3" r=".6" fill="currentColor"/><circle cx="15.5" cy="14.3" r=".6" fill="currentColor"/>',
  fork: '<path d="M7 3.5v6a2 2 0 0 0 2 2v9M11 3.5v6a2 2 0 0 1-2 2M9 3.5v5M16.5 20.5V3.5c-2 1-3 3.5-3 6.5 0 1.7.9 2.6 3 2.6"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.2"/><path d="M11 17.5h2"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3 10h18M7 15h4"/>',
  ticket: '<path d="M4 7.5h16v3a1.8 1.8 0 0 0 0 3.5v3H4v-3a1.8 1.8 0 0 0 0-3.5z"/><path d="M14 8v8" stroke-dasharray="1.6 1.6"/>',
  cash: '<rect x="3" y="6.5" width="18" height="11" rx="1.8"/><circle cx="12" cy="12" r="2.4"/><path d="M6.5 9.5v5M17.5 9.5v5"/>',
  grad: '<path d="m3 9.5 9-4.5 9 4.5-9 4.5z"/><path d="M7 11.5v4c1.5 1.4 3.2 2 5 2s3.5-.6 5-2v-4M21 9.5v5"/>',
  umbrella: '<path d="M3.5 12a8.5 8.5 0 0 1 17 0z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
  arrin: '<path d="M17 7 7 17M7 9v8h8"/>',
  arrout: '<path d="M7 17 17 7M9 7h8v8"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.6M6.3 7.6A15.6 15.6 0 0 0 2.5 12s3.5 6 9.5 6a9 9 0 0 0 4-.9"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/>',
  request: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  addm: '<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>',
  info2: '<path d="M12 8h.01M11 12h1v5h1"/><circle cx="12" cy="12" r="9"/>',
  // card set: freeze, contactless
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2M4.3 10.6l3-.9-.6-3.1M19.7 13.4l-3 .9.6 3.1M19.7 10.6l-3-.9.6-3.1M4.3 13.4l3 .9-.6 3.1"/>',
  nfc: '<path d="M6 9.2a5 5 0 0 1 0 5.6M10 6.4a9.5 9.5 0 0 1 0 11.2M14 3.8a14 14 0 0 1 0 16.4"/>',
};

export const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.dot}</svg>`;

export const mark = (c = 'mark') => `<img class="${c}" src="assets/brand/emblem-96.png" srcset="assets/brand/emblem-96.png 1x, assets/brand/emblem-256.png 2x" width="32" height="32" alt="" decoding="async">`;

export const bars = (n) => `<span class="bars" aria-hidden="true">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

// ---------- Formatting ----------
const nf = (d) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const cache = {};
export const fmt = (v, d = 2) => (cache[d] ||= nf(d)).format(v);
export const gbp = (v, d = 0) => (v < 0 ? '−' : '') + '£' + fmt(Math.abs(v), d);
export const sgbp = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + '£' + fmt(Math.abs(v), d);
export const sfmt = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
export const spct = (v, d = 2) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d) + '%';
export const dir = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat');
export const chg = (p, d = 2) => `<span class="chg ${dir(p)}">${p > 0 ? icon('upr') : p < 0 ? icon('down') : ''}${fmt(Math.abs(p), d)}%</span>`;
export const hhmm = (d = new Date()) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const hms = (d = new Date()) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function rel(d) {
  const m = Math.round((Date.now() - d.getTime()) / 60e3);
  if (m < 1) return 'now';
  if (m < 60) return m + 'm';
  const h = Math.round(m / 60);
  if (h < 24) return h + 'h';
  const days = Math.round(h / 24);
  return days < 7 ? days + 'd' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// ---------- Storage (viewer conveniences only) ----------
export const store = {
  get(k, f) { try { const v = localStorage.getItem('rqai2:' + k); return v == null ? f : JSON.parse(v); } catch { return f; } },
  set(k, v) { try { localStorage.setItem('rqai2:' + k, JSON.stringify(v)); } catch { /* unavailable */ } },
};

// ---------- Toasts ----------
export function toast(msg, kind = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast' + (kind === 'err' ? ' err' : '');
  t.innerHTML = icon(kind === 'err' ? 'alert' : 'check', 's') + `<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { toast('The browser blocked copying', 'err'); }
}

// ---------- Menus ----------
let open = null;
export function closeMenu() {
  if (!open) return;
  open.el.remove();
  open.anchor?.setAttribute('aria-expanded', 'false');
  const a = open.anchor; open = null;
  return a;
}

/**
 * items: { id, title, desc, right, checked, disabled, icon, lead } | { head } | { sep } | { foot } | { html }
 */
export function menu(anchor, items, onPick, { align = 'left', place = 'below', width } = {}) {
  if (open?.anchor === anchor) { closeMenu(); return; }
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu';
  el.setAttribute('role', 'menu');
  if (width) el.style.width = width + 'px';
  el.innerHTML = items.map((it, i) => {
    if (it.sep) return '<div class="m-sep" role="separator"></div>';
    if (it.head) return `<div class="m-h">${esc(it.head)}</div>`;
    if (it.foot) return `<div class="m-foot">${esc(it.foot)}</div>`;
    if (it.html) return it.html;
    const radio = it.checked !== undefined;
    return `<button class="m-i" role="${radio ? 'menuitemradio' : 'menuitem'}" data-i="${i}" ${radio ? `aria-checked="${!!it.checked}"` : ''} ${it.disabled ? 'aria-disabled="true"' : ''}>
      ${it.lead || (it.icon ? `<span class="lead">${icon(it.icon, 's')}</span>` : '')}
      <span class="mt"><b>${esc(it.title)}</b>${it.desc ? `<span>${esc(it.desc)}</span>` : ''}</span>
      ${it.right ? `<span class="mr">${esc(it.right)}</span>` : ''}
      ${radio ? icon('check', 's ck') : ''}</button>`;
  }).join('');
  document.body.appendChild(el);
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight;
  let left = align === 'right' ? r.right - w : r.left;
  left = Math.max(10, Math.min(left, innerWidth - w - 10));
  let top = place === 'above' ? r.top - h - 6 : r.bottom + 6;
  if (place === 'below' && top + h > innerHeight - 10) top = Math.max(10, r.top - h - 6);
  if (place === 'above' && top < 10) top = Math.min(r.bottom + 6, innerHeight - h - 10);
  Object.assign(el.style, { left: left + 'px', top: Math.max(10, top) + 'px' });
  anchor.setAttribute('aria-expanded', 'true');
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.m-i');
    if (!b || b.getAttribute('aria-disabled') === 'true') return;
    const it = items[+b.dataset.i];
    if (it.keep) { onPick(it, el); return; }
    closeMenu();
    onPick(it);
    anchor.focus?.();
  });
  el.addEventListener('keydown', (e) => {
    const bs = $$('.m-i:not([aria-disabled="true"])', el);
    const i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); bs[(i + 1) % bs.length]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); bs[(i - 1 + bs.length) % bs.length]?.focus(); }
    if (e.key === 'Escape' || (e.key === 'Tab' && !el.querySelector('form'))) { e.preventDefault(); closeMenu(); anchor.focus(); }
  });
  open = { el, anchor };
  (el.querySelector('.m-i[aria-checked="true"]') || el.querySelector('.m-i:not([aria-disabled="true"])'))?.focus({ preventScroll: true });
  return el;
}
export const menuOpen = () => !!open;

document.addEventListener('pointerdown', (e) => {
  if (open && !open.el.contains(e.target) && !open.anchor.contains(e.target)) closeMenu();
});
window.addEventListener('resize', () => closeMenu());

// ---------- Files the viewer saves ----------
/** Offer a generated file: the artifact's downloads capability when served in claude.ai, else a plain link. */
export async function saveFile(filename, text, type = 'application/json') {
  const blob = new Blob([text], { type });
  try {
    const d = window.claude?.use ? await window.claude.use('downloads') : null;
    if (d) { await d.save({ filename, data: blob }); return true; }
  } catch (e) { if (e?.code === 'cancelled' || e?.name === 'AbortError') return false; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}
