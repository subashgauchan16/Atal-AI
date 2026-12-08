// Shared finance pieces: amounts, transaction rows and details, spending summary, goal progress,
// the balance trend and the count-up for changing figures. Every figure comes from the statement the
// person loaded in this tab (or the invented one, which is labelled wherever it shows).
import { esc, icon, store } from '../lib/dom.js';
import { getFlow, catName, catGroup, catIcon, isSpend, flowSource, flowIsSample, goals } from '../views/cashflow.js';
import { openSheet, closeSheet } from './sheet.js';
import { openAsk } from './asksheet.js';
import { fmtHome } from '../services/currency.js';

export const PAL = ['#cdae74', '#8794d4', '#6cc2ae', '#d98a6a', '#6b665b'];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion');

/** 1,234.56 in the person's own currency, with a proper minus sign; whole units when asked. */
export function money(v, { dp = 2, sign = false } = {}) {
  return fmtHome(v, { dp, sign }); // in the person's own currency (Settings › Language and region)
}
const dayFmt = (d) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const longFmt = (d) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
// Statement descriptions are often in capitals: show them in title case, keeping acronyms and web addresses.
const ACR = new Set(['ATM', 'TFL', 'GB', 'UK', 'EE', 'O2', 'BT', 'DD', 'SO', 'HMRC', 'DWP', 'NHS', 'SLC', 'NI', 'ISA', 'TV', 'BP', 'H&M']);
const pretty = (t) => (t === t.toUpperCase()
  ? t.toLowerCase().split(/\s+/).map((w) => (ACR.has(w.toUpperCase()) ? w.toUpperCase() : w.includes('.') ? w[0].toUpperCase() + w.slice(1) : w.replace(/^[a-z]/, (c) => c.toUpperCase()))).join(' ')
  : t).replace(/\s{2,}/g, ' ').trim();

export const hidden = () => store.get('hidebal', false);
export function setHidden(v) { store.set('hidebal', !!v); }
export const masked = (txt) => (hidden() ? '<span class="mask" aria-label="Hidden">••••</span>' : txt);

/** Source line for anything built from the statement. */
export function sourceTag() {
  const s = flowSource();
  if (!s) return '';
  return flowIsSample() ? '<span class="tag sim">Invented statement</span>' : `<span class="tag ok">${icon('file', 's')}Your statement</span>`;
}

// ── Transactions ──────────────────────────────────────────────────────
export function recent(n = 6) { const f = getFlow(); return f ? [...f.rows].sort((a, b) => b.date - a.date).slice(0, n) : []; }
export function txRow(r, i) {
  const inc = r.amt > 0, g = catGroup(r.cat);
  return `<button type="button" class="tx" data-tx="${i}" aria-label="${esc(pretty(r.desc))}, ${esc(catName(r.cat))}, ${dayFmt(r.date)}, ${inc ? 'in' : 'out'} ${money(Math.abs(r.amt))}">
    <span class="tx-ic g-${esc(g)}">${icon(catIcon(r.cat))}</span>
    <span class="tx-t"><b>${esc(pretty(r.desc))}</b><small>${esc(catName(r.cat))} · ${dayFmt(r.date)}</small></span>
    <span class="tx-a ${inc ? 'in' : ''}">${inc ? money(r.amt, { sign: true }) : money(r.amt)}</span></button>`;
}
export function openTxn(r) {
  const inc = r.amt > 0, s = flowSource();
  openSheet({
    label: 'Transaction details', cls: 'shs-tx',
    html: `<div class="txd">
      <span class="txd-ic g-${esc(catGroup(r.cat))}">${icon(catIcon(r.cat))}</span>
      <h2 tabindex="-1" data-sh-focus>${esc(pretty(r.desc))}</h2>
      <div class="txd-a num ${inc ? 'in' : ''}">${inc ? money(r.amt, { sign: true }) : money(r.amt)}</div>
      <span class="txd-st">${icon('check', 's')}Booked on your statement</span>
      <div class="fl-rows">
        <div class="fl-row"><span>Date</span><b>${longFmt(r.date)}</b></div>
        <div class="fl-row"><span>Category</span><b>${esc(catName(r.cat))}</b></div>
        <div class="fl-row"><span>Direction</span><b>${inc ? 'Money in' : 'Money out'}</b></div>
        ${r.bal != null ? `<div class="fl-row"><span>Balance after</span><b class="num">${money(r.bal)}</b></div>` : ''}
        <div class="fl-row"><span>Source</span><b>${esc(s?.name || 'Statement')}</b></div>
        <div class="fl-row"><span>As written</span><b class="txd-raw">${esc(r.desc)}</b></div>
      </div>
      <p class="fl-help">Categories are worked out by fixed rules from the description. You can correct them in Insights.</p>
      <div class="fl-go"><a class="btn lg" href="#insights" data-sh-close>${icon('pie', 's')}See spending</a><button class="btn lg ghost" data-ask>${icon('chats', 's')}Ask about this</button></div>
    </div>`,
    onMount(b) { b.querySelector('[data-ask]').addEventListener('click', () => { closeSheet(true); openAsk({ ctx: { label: `${pretty(r.desc)} · ${dayFmt(r.date)}`, icon: catIcon(r.cat), txn: r, prompts: ['What is this payment?', 'Is this a regular payment?', 'Where did my money go?'] }, q: 'What is this payment?' }); }); },
  });
}

// ── Spending in the latest month of the statement ─────────────────────
export function spending() {
  const f = getFlow(); if (!f || !f.months.length) return null;
  const mOf = (r) => r.date.toISOString().slice(0, 7);
  const last = f.months.at(-1), prev = f.months.at(-2) || null;
  const inM = (m) => f.rows.filter((r) => mOf(r) === m);
  const sum = (rs) => -rs.filter(isSpend).reduce((a, r) => a + r.amt, 0);
  const L = inM(last), total = sum(L), prevTotal = prev ? sum(inM(prev)) : null;
  const by = {}; for (const r of L) if (isSpend(r)) by[r.cat] = (by[r.cat] || 0) - r.amt;
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
  const top = cats.slice(0, 4), rest = cats.slice(4).reduce((a, [, v]) => a + v, 0);
  const ds = L.map((r) => r.date), from = new Date(Math.min(...ds)), to = new Date(Math.max(...ds));
  const dim = new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate();
  const partial = from.getDate() > 3 || to.getDate() < dim - 3;
  const name = (m) => new Date(m + '-01').toLocaleDateString('en-GB', { month: 'long' });
  return { last, prev, total, prevTotal, top, rest, from, to, partial, monthName: name(last), prevName: prev ? name(prev) : '', change: prevTotal ? (total - prevTotal) / prevTotal : null };
}
export function spendBar(sp) {
  const parts = [...sp.top.map(([c, v], i) => ({ l: catName(c), v, c: PAL[i] })), ...(sp.rest > 0 ? [{ l: 'Everything else', v: sp.rest, c: PAL[4] }] : [])];
  return `<div class="sp-bar" role="img" aria-label="${esc(parts.map((p) => `${p.l} ${money(p.v, { dp: 0 })}`).join(', '))}">${parts.map((p) => `<i style="--w:${(p.v / sp.total * 100).toFixed(2)}%;--c:${p.c}"></i>`).join('')}</div>
    <ul class="sp-leg">${parts.map((p) => `<li><i style="--c:${p.c}"></i><span>${esc(p.l)}</span><b class="num">${money(p.v, { dp: 0 })}</b></li>`).join('')}</ul>`;
}

// ── Goals ─────────────────────────────────────────────────────────────
export function goalCard(g) {
  const p = g.target > 0 ? Math.min(1, (g.saved || 0) / g.target) : 0;
  const by = g.by ? new Date(g.by).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : '';
  return `<a class="gl" href="#insights-goals" aria-label="${esc(g.name)}: ${money(g.saved || 0, { dp: 0 })} of ${money(g.target, { dp: 0 })}${by ? ', by ' + by : ''}">
    <span class="gl-h"><b>${esc(g.name)}</b><small>${Math.round(p * 100)}%</small></span>
    <span class="gl-bar"><i style="--p:${(p * 100).toFixed(1)}%"></i></span>
    <span class="gl-f"><span class="num">${money(g.saved || 0, { dp: 0 })} <small>of ${money(g.target, { dp: 0 })}</small></span>${by ? `<small>by ${by}</small>` : ''}</span></a>`;
}
export { goals };

// ── Balance trend from the statement's own running balance ────────────
export function balanceSeries() {
  const f = getFlow(), s = flowSource(); if (!f) return null;
  const rows = f.rows; let pts = [];
  if (rows.some((r) => r.bal != null)) pts = rows.filter((r) => r.bal != null).map((r) => [r.date, r.bal]);
  else if (s?.check) { let b = s.check.opening; pts = rows.map((r) => [r.date, (b += r.amt)]); }
  if (pts.length < 2) return null;
  const byDay = new Map(); for (const [d, v] of pts) byDay.set(d.toDateString(), [d, v]); // last balance each day
  return [...byDay.values()];
}
export function trendSVG(series, { w = 320, h = 64 } = {}) {
  const vs = series.map(([, v]) => v), lo = Math.min(...vs), hi = Math.max(...vs), t0 = +series[0][0], t1 = +series.at(-1)[0];
  const X = (d) => ((+d - t0) / (t1 - t0 || 1)) * w, Y = (v) => h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 10);
  const d = series.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  return `<svg class="bal-tr" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="btg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#cdae74" stop-opacity=".28"/><stop offset="1" stop-color="#cdae74" stop-opacity="0"/></linearGradient></defs><path class="f" d="${d} L${w} ${h} L0 ${h}Z"/><path class="l" d="${d}"/></svg>`;
}

// ── Number transitions ────────────────────────────────────────────────
const shown = new Map();
/** Animate an element's figure from the last value shown under the same key. */
export function countUp(el, key, to, fmt) {
  const from = shown.get(key); shown.set(key, to);
  if (!el) return;
  if (from == null || from === to || reduce() || hidden()) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), D = 650;
  const step = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
