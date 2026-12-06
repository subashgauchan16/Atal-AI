// Portfolio builder: holdings valued in pounds from the simulated feed, live P&L,
// allocation, history and one-day risk. Every headline figure opens its working.
import { $, esc, icon, gbp, sgbp, spct, fmt, toast, menu, hms } from '../lib/dom.js';
import { store } from '../lib/dom.js';
import { uid } from '../state.js';
import { byId, find, quote, fmtPx, initials, onTick } from '../services/market.js';
import { book, valuation, history, HOLDABLE, unitLabel, qtyLabel, toGBP } from '../services/portfolio.js';
import { drv, inp } from '../services/derive.js';
import { priceChart } from '../ui/charts.js';
import { renderTop, renderSide, openWork } from '../ui/shell.js';
import { startResearch } from '../services/research.js';

let root, range = '1M', sort = { k: 'value', d: -1 };
const COL = { Equities: 'var(--gilt)', Crypto: 'var(--proto)', Commodities: 'var(--info)' };

export function mount(host) {
  root = host;
  render();
  root.addEventListener('click', onClick);
  root.addEventListener('change', (e) => { if (e.target.id === 'useF') { book.useInAnswers = e.target.checked; store.set('useFolio', book.useInAnswers); toast(book.useInAnswers ? 'Marked for use in answers' : 'Answers will use the sample portfolio'); } });
  const off = onTick((ids) => { if (book.holdings.some((h) => ids.includes(h.inst) || ids.includes('gbpusd'))) live(); });
  return { unmount: off };
}

function headline(v) {
  if (!v.rows.length) return 'Build your portfolio';
  const t = v.total >= 0 ? `up ${gbp(v.total)}` : `down ${gbp(-v.total)}`;
  const d = v.day >= 0 ? `up ${gbp(v.day)}` : `down ${gbp(-v.day)}`;
  return `Your holdings are ${t} since you bought, and ${d} today`;
}

function kpis(v) {
  return `<div class="grid g4" id="pk">
    <button class="card kpi dvk" data-k="value"><div class="kl">${icon('wallet', 's')}Value</div><div class="kv2">${gbp(v.value)}</div><div class="ks">${v.rows.length} holding${v.rows.length === 1 ? '' : 's'}</div></button>
    <button class="card kpi dvk" data-k="day"><div class="kl">${icon('clock', 's')}Today</div><div class="kv2 ${v.day >= 0 ? 'up' : 'down'}">${sgbp(v.day, 0)}</div><div class="ks">${spct(v.dayPct)}</div></button>
    <button class="card kpi dvk" data-k="total"><div class="kl">${icon('index', 's')}Total return</div><div class="kv2 ${v.total >= 0 ? 'up' : 'down'}">${sgbp(v.total, 0)}</div><div class="ks">${spct(v.totalPct)} on ${gbp(v.cost)} cost</div></button>
    <button class="card kpi dvk" data-k="var"><div class="kl">${icon('alert', 's')}1-day value at risk</div><div class="kv2 down">−${gbp(v.var95)}</div><div class="ks">95% · assumes ρ = ${v.rho}</div></button>
  </div>`;
}

const COLS = [['name', 'Holding'], ['qty', 'Quantity'], ['last', 'Last'], ['value', 'Value'], ['dayPL', 'Today'], ['totalPL', 'Total return'], ['weight', 'Weight']];
function table(v) {
  const rows = [...v.rows].sort((a, b) => { const k = sort.k; const av = k === 'name' ? a.i.name : a[k] ?? 0, bv = k === 'name' ? b.i.name : b[k] ?? 0; return (av > bv ? 1 : av < bv ? -1 : 0) * sort.d; });
  return `<table class="tbl"><thead><tr>${COLS.map(([k, l], n) => `<th class="${['qty', 'last', 'weight'].includes(k) ? 'hm' : ''}" ${n === 0 ? '' : ''}><button class="sortb" data-sort="${k}" aria-sort="${sort.k === k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none'}">${l}${sort.k === k ? icon(sort.d > 0 ? 'up' : 'chev', 's') : ''}</button></th>`).join('')}<th><span class="sr">Actions</span></th></tr></thead>
    <tbody>${rows.map((r) => `<tr data-h="${r.id}" style="cursor:default">
      <td><a class="tn" href="#asset-${r.inst}"><span class="lt">${esc(initials(r.i))}</span><div><b>${esc(r.i.name)}</b><small>${esc(r.i.sym)} · ${esc(r.cls)}</small></div></a></td>
      <td class="num hm">${esc(fmt(r.qty, r.qty % 1 ? 4 : 0))}</td>
      <td class="num hm">${esc(fmtPx(r.i))}</td>
      <td class="num">${esc(gbp(r.value))}</td>
      <td class="num ${r.dayPL >= 0 ? 'up' : 'down'}">${esc(sgbp(r.dayPL, 0))}</td>
      <td class="num ${r.totalPL >= 0 ? 'up' : 'down'}">${esc(sgbp(r.totalPL, 0))}<div class="ink4" style="font-size:11px">${esc(spct(r.totalPct, 1))}</div></td>
      <td class="num hm">${esc(fmt(r.weight, 1))}%</td>
      <td style="width:40px"><button class="ib sm" data-more="${r.id}" aria-label="Options for ${esc(r.i.name)}">${icon('more', 's')}</button></td></tr>`).join('')}</tbody></table>`;
}

function alloc(v) {
  const top = [...v.rows].sort((a, b) => b.weight - a.weight);
  const big = top.filter((r) => r.weight > 25);
  return `<div style="display:flex;height:10px;border-radius:3px;overflow:hidden;gap:2px;margin-bottom:10px">${v.classes.map((c) => `<span style="flex:${c.v};background:${COL[c.c]}" title="${c.c}"></span>`).join('')}</div>
    <div class="legend" style="margin-bottom:16px">${v.classes.map((c) => `<span><i style="background:${COL[c.c]};height:8px"></i>${c.c} ${fmt((c.v / v.value) * 100, 0)}%</span>`).join('')}</div>
    <div style="display:grid;gap:9px">${top.map((r) => `<div class="hb" style="grid-template-columns:minmax(6em,10em) minmax(0,1fr) 3.6em"><span class="lab">${esc(r.i.name)}</span><span class="trk" style="background:var(--bg-2)"><span class="fl" style="left:0;width:${Math.min(100, r.weight * 2)}%;background:${COL[r.cls]};opacity:.85"></span></span><span class="num">${fmt(r.weight, 1)}%</span></div>`).join('')}</div>
    <div class="ink4" style="font-size:11.5px;margin-top:6px">Bar length: weight × 2, so a full bar is 50%.</div>
    ${big.length ? `<div class="callout warn" style="margin-top:14px">${icon('alert', 's')}<div><strong>Concentrated</strong>${big.map((r) => esc(r.i.name)).join(', ')} ${big.length === 1 ? 'is' : 'are'} over 25% of the portfolio.</div></div>` : ''}`;
}

function render() {
  const v = valuation();
  renderTop({ ruled: true, left: `<span class="ink3">Portfolios</span>${icon('chevr', 's ink4')}<b>My portfolio</b>`, right: `<button class="btn sm gilt" data-add>${icon('plus', 's')}Add holding</button>` });
  $('#top').onclick = (e) => { if (e.target.closest('[data-add]')) editor(); };
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1 id="pH">${esc(headline(v))}</h1><p>Holdings valued in pounds from the simulated feed and kept in this browser. Click any headline figure to see how it was calculated.</p></div>
      <button class="btn" data-ask>${icon('ur', 's')}Ask about my portfolio</button></div>
    ${book.example ? `<div class="notice" style="margin-bottom:18px"><span class="ni">${icon('info')}</span><div class="nt"><b>Example holdings</b>These seven positions are made up so the page opens working. Edit them, or clear them and add your own.</div><button class="btn sm" data-clear>Clear all</button></div>` : ''}
    ${v.rows.length ? `${kpis(v)}
    <section class="card" style="margin:16px 0"><div class="sh" style="padding:14px 16px 0;flex-wrap:wrap"><h2>Value over time</h2><div class="seg" role="tablist" aria-label="Range">${['1D', '1M', '6M', '1Y'].map((r) => `<button role="tab" data-range="${r}" aria-selected="${r === range}">${r}</button>`).join('')}</div></div>
      <div class="chart-box" style="border:0;margin:0;background:none"><div class="readout" id="pro"></div><div class="fig" id="pfig" style="height:260px"></div></div>
      <div class="blk-f" style="border-top:1px solid var(--line)">${icon('info', 's')}Today’s quantities and today’s exchange rates applied to past prices. Simulated.</div></section>
    <div class="grid" style="grid-template-columns:minmax(0,8fr) minmax(0,4fr);gap:16px;align-items:start" id="pRow">
      <section class="card"><div class="sh" style="padding:14px 16px 0"><h2>Holdings</h2><span class="meta">${v.rows.length}</span></div><div class="scrollx" id="ptbl">${table(v)}</div></section>
      <section class="card pad"><div class="sh"><h2>Allocation</h2></div><div id="palloc">${alloc(v)}</div>
        <div style="border-top:1px solid var(--line);margin-top:16px;padding-top:14px;display:grid;gap:6px"><label class="switch"><input type="checkbox" id="useF" ${book.useInAnswers ? 'checked' : ''}><span class="tr"></span>Use in Resolute AI answers</label><span class="hint">Answers read these holdings once the RQ models are serving. Until then they use the sample portfolio.</span></div></section>
    </div>
    <p class="note-line" style="margin-top:18px">${icon('info', 's')}Cost is converted to pounds at today’s rate, so currency moves since purchase are not separated out. Not financial advice.</p>`
    : `<div class="card pad" style="text-align:center;padding:48px 20px;display:grid;gap:12px;justify-items:center"><span class="lt lg">${icon('folio', 'l')}</span><b style="font-size:16px">No holdings yet</b><p class="ink3" style="margin:0;max-width:46ch">Add shares, crypto or gold. Resolute AI values them in pounds, tracks today’s profit and loss and shows your allocation and risk.</p><button class="btn gilt" data-add>${icon('plus', 's')}Add your first holding</button></div>`}
  </div>`;
  if (matchMedia('(max-width: 1080px)').matches && $('#pRow')) $('#pRow').style.gridTemplateColumns = 'minmax(0,1fr)';
  if (v.rows.length) chart();
}

function chart() {
  const pts = history(range);
  if (pts.length < 2) return;
  const base = pts[0].v;
  const ro = $('#pro');
  const show = (p) => { const c = p || pts[pts.length - 1]; const ch = ((c.v - base) / base) * 100; ro.innerHTML = `<span class="num">${esc(gbp(c.v))}</span><span class="num ${ch >= 0 ? 'up' : 'down'}">${esc(spct(ch))}</span><span class="num ink4">${esc(range === '1D' ? c.t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : c.t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }))}</span>`; };
  priceChart($('#pfig'), { pts, fy: (v) => '£' + fmt(v / 1000, 1) + 'k', fx: (t) => (range === '1D' ? t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })), onHover: show, label: 'Portfolio value' });
  show(null);
}

function live() {
  const v = valuation();
  if (!v.rows.length || !$('#pk')) return;
  $('#pk').outerHTML = kpis(v);
  $('#ptbl').innerHTML = table(v);
  $('#pH').textContent = headline(v);
}

function working(k) {
  const v = valuation();
  const ins = (f) => v.rows.map((r) => inp(`${r.i.name}: ${fmt(r.qty, r.qty % 1 ? 4 : 0)} ${qtyLabel(r.i)} × ${fmtPx(r.i)}${r.i.cur === 'GBP' ? '' : ' → £'}`, f(r), gbp(f(r), 2), 'feed'));
  if (k === 'value') return drv('Portfolio value', v.value, gbp(v.value, 2), 'sum', ins((r) => r.value), 'Σ quantity × last price, converted to pounds', { note: `Pence ÷ 100; dollars ÷ GBP/USD ${fmt(byId.gbpusd.price, 4)} from the feed.` });
  if (k === 'day') return drv('Profit and loss today', v.day, sgbp(v.day), 'sum', v.rows.map((r) => inp(`${r.i.name}: ${fmt(r.qty, r.qty % 1 ? 4 : 0)} × (${fmtPx(r.i)} − ${fmtPx(r.i, r.i.prev)})`, r.dayPL, sgbp(r.dayPL), 'feed')), 'Σ quantity × (last − previous close), in pounds');
  if (k === 'total') return drv('Total return', v.total, sgbp(v.total), 'sub', [inp('Value now', v.value, gbp(v.value, 2), 'calc'), inp('Cost of holdings', v.cost, gbp(v.cost, 2), 'user')], 'value − cost', { note: 'Cost uses your average prices, converted at today’s exchange rates.' });
  return drv('One-day value at risk, 95%', v.var95, gbp(v.var95, 2), 'none', [...v.rows.map((r) => inp(`${r.i.name}: ${fmt(r.vol, 1)}% vol × ${gbp(r.value)}`, r.vol, fmt(r.vol, 1) + '%', 'calc')), inp('Correlation between every pair', v.rho, String(v.rho), 'assumption')], '1.645 × √(Σᵢ Σⱼ σᵢ σⱼ ρᵢⱼ), σ = daily vol × value', { note: 'Assumes normal returns, so it understates extreme days.' });
}

function editor(h = null) {
  const prev = document.activeElement;
  let inst = h ? byId[h.inst] : null;
  const layer = $('#layer');
  const paint = () => {
    layer.innerHTML = `<div class="modal-wrap" data-wrap><form class="modal" role="dialog" aria-modal="true" aria-labelledby="heT" novalidate style="width:min(520px,100%)">
      <div class="modal-h"><h2 id="heT">${h ? 'Edit holding' : 'Add a holding'}</h2><button type="button" class="ib sm" data-x aria-label="Close">${icon('x', 's')}</button></div>
      <div class="modal-b">
        <div class="field" style="position:relative"><label for="heQ">Instrument</label>
          ${inst ? `<div class="src" style="align-items:center"><span class="lt">${esc(initials(inst))}</span><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><div><b>${esc(inst.name)}</b><span class="mono ink4" style="font-size:11.5px">${esc(inst.sym)} · now ${esc(fmtPx(inst))}</span></div>${h ? '' : `<button type="button" class="btn sm ghost" data-change>Change</button>`}</div></div>`
          : `<input class="input" id="heQ" placeholder="Search shares, crypto or gold" autocomplete="off"><div id="heR"></div><span class="hint">UK shares, crypto, gold and silver can be held. Indices and yields can’t.</span>`}</div>
        ${inst ? `<div class="grid g2" style="gap:14px">
          <div class="field"><label for="heN">Quantity <span class="ink4">(${qtyLabel(inst)})</span></label><input class="input num" id="heN" inputmode="decimal" value="${h ? h.qty : ''}" placeholder="${inst.kind === 'crypto' ? '0.25' : '100'}"></div>
          <div class="field"><label for="heC">Average cost <span class="ink4">(${unitLabel(inst)})</span></label><input class="input num" id="heC" inputmode="decimal" value="${h ? h.cost : ''}" placeholder="${esc(fmtPx(inst).replace(/,/g, ''))}"></div></div>
        <div class="field"><label for="heD">Date bought <span class="ink4">(optional)</span></label><input class="input" type="date" id="heD" value="${h?.added || ''}" max="${new Date().toLocaleDateString('en-CA')}"></div>
        <div class="ink3" style="font-size:12.5px" id="heP"></div>` : ''}
        <div id="heE" role="alert"></div>
      </div>
      <div class="modal-f"><button type="button" class="btn ghost" data-x>Cancel</button><button type="submit" class="btn gilt" ${inst ? '' : 'disabled'}>${icon('check', 's')}${h ? 'Save' : 'Add holding'}</button></div></form></div>`;
    const q = $('#heQ');
    if (q) {
      q.focus();
      q.oninput = () => { const hits = find(q.value, 10).filter(HOLDABLE).slice(0, 6); $('#heR').innerHTML = hits.length ? `<div class="menu" style="position:static;margin-top:6px;animation:none;box-shadow:none;border:1px solid var(--line-2);width:100%;max-width:none">${hits.map((i) => `<button type="button" class="m-i" data-pick="${i.id}" style="align-items:center"><span class="lt" style="width:26px;height:26px;font-size:9.5px">${esc(initials(i))}</span><span class="mt"><b>${esc(i.name)}</b><span class="mono">${esc(i.sym)}</span></span><span class="mr">${esc(fmtPx(i))}</span></button>`).join('')}</div>` : (q.value ? '<div class="hint" style="margin-top:6px">No holdable instrument matches.</div>' : ''); };
    } else { $('#heN')?.focus(); preview(); }
  };
  const preview = () => {
    const n = parseFloat($('#heN')?.value), c = parseFloat($('#heC')?.value);
    const el = $('#heP');
    if (!el) return;
    el.innerHTML = n > 0 ? `Worth <b class="num">${esc(gbp(toGBP(inst, inst.price) * n, 2))}</b> now${c > 0 ? ` · cost <span class="num">${esc(gbp(toGBP(inst, c) * n, 2))}</span>` : ''}` : '';
  };
  const close = () => { layer.innerHTML = ''; prev?.focus?.(); };
  paint();
  layer.onclick = (e) => {
    if (e.target.matches('[data-wrap]') || e.target.closest('[data-x]')) { close(); return; }
    const p = e.target.closest('[data-pick]');
    if (p) { inst = byId[p.dataset.pick]; paint(); return; }
    if (e.target.closest('[data-change]')) { inst = null; paint(); }
  };
  layer.oninput = (e) => { if (e.target.id === 'heN' || e.target.id === 'heC') preview(); };
  layer.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  layer.onsubmit = (e) => {
    e.preventDefault();
    const n = parseFloat($('#heN').value), c = parseFloat($('#heC').value), d = $('#heD').value;
    const errs = [];
    if (!(n > 0)) errs.push('Enter a quantity above zero.');
    if (!(c > 0)) errs.push('Enter the average price you paid.');
    if (d && new Date(d) > new Date()) errs.push('The purchase date is in the future.');
    if (errs.length) { $('#heE').innerHTML = `<div class="callout err">${icon('alert', 's')}<div><strong>Check the form</strong>${errs.map(esc).join(' ')}</div></div>`; return; }
    if (h) Object.assign(h, { qty: n, cost: c, added: d });
    else book.holdings.push({ id: uid('h'), inst: inst.id, qty: n, cost: c, added: d });
    book.save(); close(); render(); renderSide();
    toast(h ? 'Holding updated' : `${inst.name} added`);
  };
}

function onClick(e) {
  const k = e.target.closest('[data-k]');
  if (k) { openWork(working(k.dataset.k)); return; }
  if (e.target.closest('[data-add]')) { editor(); return; }
  if (e.target.closest('[data-ask]')) { startResearch('What would a 0.5% Bank Rate rise do to my portfolio?'); return; }
  if (e.target.closest('[data-clear]')) { book.holdings = []; book.save(); render(); renderSide(); toast('Example holdings cleared'); return; }
  const r = e.target.closest('[data-range]');
  if (r) { range = r.dataset.range; root.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-selected', String(b === r))); chart(); return; }
  const s = e.target.closest('[data-sort]');
  if (s) { sort = { k: s.dataset.sort, d: sort.k === s.dataset.sort ? -sort.d : -1 }; $('#ptbl').innerHTML = table(valuation()); return; }
  const m = e.target.closest('[data-more]');
  if (m) {
    const h = book.holdings.find((x) => x.id === m.dataset.more);
    menu(m, [{ id: 'edit', title: 'Edit', icon: 'edit' }, { id: 'view', title: 'Open instrument', icon: 'markets' }, { sep: true }, { id: 'rm', title: `Remove ${byId[h.inst].name}`, icon: 'trash' }], (it) => {
      if (it.id === 'edit') editor(h);
      if (it.id === 'view') location.hash = 'asset-' + h.inst;
      if (it.id === 'rm') { const idx = book.holdings.indexOf(h); book.holdings.splice(idx, 1); book.save(); render(); renderSide(); toast(`${byId[h.inst].name} removed`); }
    }, { align: 'right' });
  }
}
export { hms, quote };
