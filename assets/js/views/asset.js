// Instrument page: price, interactive chart, statistics, performance, alerts and research prompts.
import { $, esc, icon, chg, spct, fmt, menu, toast } from '../lib/dom.js';
import { state, saveWatch, uid, log } from '../state.js';
import { byId, quote, stats, series, status, fmtPx, fmtChg, curLabel, initials, onTick, TABS, RANGES } from '../services/market.js';
import { priceChart } from '../ui/charts.js';
import { fmtAxis, fmtTick, fmtTime } from '../ui/blocks.js';
import { composerHTML, bindComposer } from '../ui/composer.js';
import { renderTop, renderSide } from '../ui/shell.js';
import { startResearch } from '../services/research.js';
import { enabled } from '../services/plugins.js';
import * as AVL from '../services/live.js';

let root, id, range = '1D';
const KIND = { index: 'Index', equity: 'Equity', fx: 'Currency', crypto: 'Crypto', future: 'Future', yield: 'Government bond' };

export function mount(host, arg) {
  root = host; id = byId[arg] ? arg : 'ukx';
  render();
  root.addEventListener('click', onClick);
  const off = onTick((ids) => { if (ids.includes(id)) live(); });
  if (enabled('live')) fillLive(byId[id]);
  return { unmount: off };
}

function tabFor(i) { return (TABS.find((t) => t.cards.includes(i.id) || t.tables.some(([, l]) => l.includes(i.id))) || TABS[0]); }

function render() {
  const i = byId[id], s = stats(id), q = s.q, st = status(i.venue);
  const tab = tabFor(i);
  const watched = state.watchlist.includes(id);
  const alerts = state.alerts.filter((a) => a.inst === id && !a.fired);
  renderTop({ ruled: true, left: `<a href="#markets-${tab.id}" class="ink3">Markets</a>${icon('chevr', 's ink4')}<b>${esc(i.name)}</b>` });
  const statsRows = [
    ['Previous close', fmtPx(i, i.prev)], ['Open', fmtPx(i, s.open)], ['Day range', `${fmtPx(i, s.dayLo)} – ${fmtPx(i, s.dayHi)}`], ['52-week range', `${fmtPx(i, s.wkLo)} – ${fmtPx(i, s.wkHi)}`],
    ['50-day average', fmtPx(i, s.ma50)], ['200-day average', fmtPx(i, s.ma200)], ['Realised vol, 20d', fmt(s.realisedVol, 1) + '%'], [i.kind === 'equity' || i.kind === 'future' ? 'Volume' : 'Venue', i.kind === 'equity' || i.kind === 'future' ? new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(i.volume) : st.name],
  ];
  const qs = [`What’s moving ${i.name} today?`, `Bull and bear case for ${i.name}`, `Key technical levels on ${i.name}`, `How volatile has ${i.name} been this month?`];
  root.innerHTML = `<div class="page" style="padding-bottom:12px;max-width:1160px">
    <a class="back" href="#markets-${tab.id}">${icon('chevl', 's')}${esc(tab.label)}</a>
    <div class="ah">
      <span class="lt lg">${esc(initials(i))}</span>
      <div class="ah-t"><h1>${esc(i.name)} <span class="tag">${esc(KIND[i.kind])}</span></h1><div class="sub">${esc(i.sym)} · ${esc(i.src)} · ${esc(curLabel(i))}</div></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn sm" data-act="alert" aria-haspopup="dialog">${icon('bell', 's')}${alerts.length ? `Alerts <span class="mono ink3">${alerts.length}</span>` : 'Set alert'}</button>
        <button class="btn sm ${watched ? '' : 'gilt'}" data-act="watch" aria-pressed="${watched}">${icon(watched ? 'starf' : 'star', 's')}${watched ? 'On watchlist' : 'Add to watchlist'}</button>
      </div>
    </div>
    <div class="big-px"><span class="num" data-live="px">${esc(fmtPx(i, q.price))}</span><span class="cur">${esc(i.kind === 'yield' ? '' : curLabel(i))}</span></div>
    <div class="px-chg"><span class="num ${q.change >= 0 ? 'up' : 'down'}" data-live="chg">${esc(fmtChg(i, q.change))} ${i.kind === 'yield' ? '' : esc(spct(q.pct))}</span><span class="ink3" style="display:inline-flex;align-items:center;gap:7px"><span class="ldot ${st.state === 'open' ? 'on' : ''}"></span>${esc(st.name)} ${st.state}</span><span class="tag sim">${icon('flask')}Simulated</span></div>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:18px;flex-wrap:wrap">
      <div class="seg" role="tablist" aria-label="Chart range">${RANGES.map((r) => `<button role="tab" data-range="${r}" aria-selected="${r === range}">${r}</button>`).join('')}</div>
      <span class="mono ink4" style="font-size:11.5px" data-rperf></span>
    </div>
    <div class="chart-box"><div class="readout" id="ro"></div><div class="fig" id="bigfig" style="height:clamp(240px,38vh,380px)"></div></div>
    <div class="perf" style="margin-top:14px">${Object.entries(s.perf).map(([k, v]) => `<div><span>${k}</span><b class="${v >= 0 ? 'up' : 'down'}">${esc(spct(v))}</b></div>`).join('')}</div>
    <div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;margin-top:24px" id="aRow">
      <section><div class="sh"><h2>Statistics</h2><span class="tag ok">${icon('check')}Computed from the feed</span></div><div class="stats" style="grid-template-columns:repeat(2,minmax(0,1fr))">${statsRows.map(([k, v]) => `<div class="st"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div></section>
      ${enabled('live') ? `<section><div class="sh"><h2>Live quote</h2><span class="meta">Alpha Vantage, your connector</span></div><div class="card pad" id="liveQ"><div class="skel" style="height:56px"></div></div></section>` : ''}
      <section><div class="sh"><h2>Ask Resolute AI</h2></div><div class="qlist" style="border:1px solid var(--line);border-radius:10px;padding:0 6px">${qs.map((x) => `<button class="q" data-q="${esc(x)}">${icon('ur', 's qi')}<span class="qt">${esc(x)}</span></button>`).join('')}<button class="q" data-act="alert">${icon('bell', 's qi')}<span class="qt">Set a price alert on ${esc(i.name)}</span><span class="qm">this session</span></button></div>
        ${alerts.length ? `<div class="sh" style="margin-top:18px"><h2>Active alerts</h2></div>${alerts.map((a) => `<div class="src" style="align-items:center"><span class="n">${icon('bell', 's')}</span><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><b>${a.dir === 'below' ? 'Falls below' : 'Rises above'} <span class="num">${esc(fmtPx(i, a.level))}</span></b><button class="ib sm" data-rm-alert="${a.id}" aria-label="Remove alert">${icon('x', 's')}</button></div></div>`).join('')}` : ''}</section>
    </div>
    <p class="note-line" style="margin-top:22px">${icon('info', 's')}Every price on this page is simulated in your browser from a fixed seed. Statistics are computed from that series, not from market data.</p>
  </div>
  <div class="dock" style="max-width:none"><div style="max-width:1112px">${composerHTML({ key: 'as', slim: true, placeholder: `Ask anything about ${i.sym}`, ctx: i.sym })}</div></div>`;
  if (matchMedia('(max-width: 900px)').matches) $('#aRow').style.gridTemplateColumns = 'minmax(0,1fr)';
  bindComposer(root, { key: 'as', onSubmit: startResearch, prefix: '$' + i.sym });
  draw();
}

function draw() {
  const i = byId[id];
  const pts = series(id, range);
  const base = range === '1D' ? i.prev : pts[0].v;
  const ro = $('#ro');
  const show = (p) => {
    const cur = p || pts[pts.length - 1];
    const c = ((cur.v - base) / base) * 100;
    ro.innerHTML = `<span class="num">${esc(fmtPx(i, cur.v))}</span><span class="num ${c >= 0 ? 'up' : 'down'}">${esc(spct(c))}</span><span class="num ink4">${esc(fmtTime(cur.t, range))}</span>`;
  };
  priceChart($('#bigfig'), { pts, base: range === '1D' ? i.prev : undefined, fy: (v) => fmtAxis(i, v), fx: (t) => fmtTick(t, range), onHover: show, label: `${i.name} price, ${range}` });
  show(null);
  const total = ((pts[pts.length - 1].v - base) / base) * 100;
  const rp = root.querySelector('[data-rperf]');
  if (rp) rp.innerHTML = `${range} change <span class="${total >= 0 ? 'up' : 'down'}">${esc(spct(total))}</span>`;
}

function live() {
  const i = byId[id], q = quote(id);
  const px = root.querySelector('[data-live="px"]');
  if (!px) return;
  const old = parseFloat(px.dataset.v || i.prev);
  px.textContent = fmtPx(i, q.price); px.dataset.v = q.price;
  px.classList.remove('flash-up', 'flash-down'); void px.offsetWidth; px.classList.add(q.price >= old ? 'flash-up' : 'flash-down');
  const c = root.querySelector('[data-live="chg"]');
  c.textContent = `${fmtChg(i, q.change)} ${i.kind === 'yield' ? '' : spct(q.pct)}`;
  c.className = 'num ' + (q.change >= 0 ? 'up' : 'down');
  if (range === '1D' && !root.querySelector('.xh[style=""]')) draw();
}

function alertDialog(anchor) {
  const i = byId[id];
  const el = menu(anchor, [{ html: `<form class="m-row" style="display:grid;gap:10px;padding:10px" data-af>
      <b>Alert me when ${esc(i.name)}</b>
      <div class="seg" role="radiogroup"><button type="button" role="radio" data-d="below" aria-checked="true">Falls below</button><button type="button" role="radio" data-d="above" aria-checked="false">Rises above</button></div>
      <label class="field"><span class="lbl">Level <span class="ink4 mono">now ${esc(fmtPx(i))}</span></span><input class="input num" id="alv" inputmode="decimal" value="${esc(fmtPx(i, i.price * (i.kind === 'yield' ? 0.99 : 0.99)).replace(/[,%]/g, ''))}"></label>
      <span class="hint">Fires in this window while the session is open. Simulated prices.</span>
      <button class="btn gilt" type="submit">${icon('bell', 's')}Create alert</button></form>` }], () => {}, { align: 'right', width: 300 });
  if (!el) return;
  let d = 'below';
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { d = b.dataset.d; el.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-checked', String(x === b))); } });
  el.querySelector('[data-af]').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = parseFloat(el.querySelector('#alv').value.replace(/[^0-9.]/g, ''));
    if (!isFinite(v) || v <= 0) { toast('Enter a price level', 'err'); return; }
    state.alerts.push({ id: uid('al'), inst: id, level: v, dir: d, at: new Date() });
    log({ level: 'ok', title: 'Alert created', detail: `${i.name} ${d} ${fmtPx(i, v)}` });
    el.remove();
    toast(`Alert set: ${i.name} ${d} ${fmtPx(i, v)}`);
    render();
  });
  setTimeout(() => el.querySelector('#alv')?.focus(), 30);
}

function onClick(e) {
  const r = e.target.closest('[data-range]');
  if (r) { range = r.dataset.range; root.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-selected', String(b === r))); draw(); return; }
  const q = e.target.closest('[data-q]');
  if (q) { startResearch(q.dataset.q); return; }
  const rm = e.target.closest('[data-rm-alert]');
  if (rm) { state.alerts = state.alerts.filter((a) => a.id !== rm.dataset.rmAlert); render(); return; }
  const a = e.target.closest('[data-act]');
  if (a?.dataset.act === 'alert') alertDialog(a);
  if (a?.dataset.act === 'watch') {
    const on = state.watchlist.includes(id);
    state.watchlist = on ? state.watchlist.filter((x) => x !== id) : [...state.watchlist, id];
    saveWatch(); renderSide(); render();
    toast(on ? 'Removed from watchlist' : 'Added to watchlist');
  }
}
export { chg };

// Live quotes plugin: the same instrument from the viewer's own Alpha Vantage account, labelled apart from the simulated price.
async function fillLive(i) {
  const el = () => document.getElementById('liveQ');
  const put = (h) => { const e = el(); if (e) e.innerHTML = h; };
  const k = i.kind;
  try {
    let line;
    if (k === 'equity') { const q = await AVL.quote(i.sym.replace(/\.L$/, '.LON')); line = [q.symbol, q.price.toLocaleString('en-GB', { maximumFractionDigits: 2 }), q.pct == null ? '' : `${q.pct >= 0 ? '+' : ''}${q.pct.toFixed(2)}%`, q.at, q.day ? 'Trading day ' + q.day : '']; }
    else if (k === 'fx' || k === 'crypto') { const [a, b] = k === 'fx' ? [i.sym.slice(0, 3), i.sym.slice(3, 6)] : i.sym.split('-'); const r = await AVL.fx(a, b); line = [r.pair, r.rate.toLocaleString('en-GB', { maximumFractionDigits: 4 }), '', r.at, r.when ? 'Last refreshed ' + r.when : '']; }
    else { put(`<p class="ink3" style="margin:0">Alpha Vantage has no matching symbol for ${esc(KIND[k] || k).toLowerCase()}s like this one. The simulated price above stays the only one shown.</p>`); return; }
    put(`<div class="cn-q"><span class="mono ink3">${esc(line[0])}</span><b class="num">${esc(line[1])}</b>${line[2] ? `<span class="num ${line[2].startsWith('-') ? 'down' : 'up'}">${esc(line[2])}</span>` : ''}<small class="ink4">${esc(line[4])}</small><small class="ink4">Live · Alpha Vantage · as of ${esc(new Date(line[3]).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}. Not used in answers yet.</small></div>`);
  } catch (e) { const x = AVL.explain(e); put(`<div class="callout warn">${icon('alert', 's')}<div><strong>${esc(x.title)}</strong>${esc(x.fix)}</div></div>`); }
}
