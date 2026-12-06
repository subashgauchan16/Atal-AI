// Forecasts: how much prices may move, scored when each forecast resolves. The real record opens
// first and is empty; the invented sample history sits behind a toggle that is off on every visit.
import { $, esc, icon, fmt } from '../lib/dom.js';
import { byId, quote, fmtPx, onTick } from '../services/market.js';
import { tracker, counts, resolveDue, MODEL } from '../services/forecasts.js';
import { renderTop } from '../ui/shell.js';
import { MODELS } from '../services/sample-data.js';

let root, showSample = false, filter = 'all';
const d8 = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const pm = (x) => '±' + fmt(x, 1) + '%';
const sgn = (x) => (x >= 0 ? '+' : '−') + fmt(Math.abs(x), 1) + '%';

export function mount(host) {
  root = host;
  render();
  root.addEventListener('click', onClick);
  root.addEventListener('change', (e) => { if (e.target.matches('[data-sample]')) { showSample = e.target.checked; render(); } });
  const off = onTick((ids) => { if (showSample && tracker.sample.some((f) => f.status === 'open' && ids.includes(f.inst))) { const ol = $('#openList'); if (ol) ol.innerHTML = openHTML(); } });
  return { unmount: off };
}

function countLine(list) {
  const c = counts(list);
  return `${c.made} forecast${c.made === 1 ? '' : 's'} made · ${c.resolved} resolved · scored at the checkpoint after week 26`;
}

function openHTML() {
  const open = tracker.sample.filter((f) => f.status === 'open');
  if (!open.length) return '<p class="ink3" style="margin:0;font-size:13px">No open forecasts.</p>';
  return open.map((f) => {
    const i = byId[f.inst], p = quote(f.inst).price, move = (p / f.from - 1) * 100;
    const pos = Math.max(0, Math.min(100, 50 + (move / (f.band * 2)) * 50)); // the bar spans twice the range each side
    const days = Math.max(0, Math.ceil((f.due - Date.now()) / 864e5));
    return `<div class="fr">
      <div class="fr-h"><b>${esc(i.name)}</b><span class="tag">${pm(f.band)} · ${f.days} trading days</span></div>
      <div class="fr-bar" role="img" aria-label="Moved ${sgn(move)} so far against an expected range of ${pm(f.band)}"><span class="fr-in"></span><i style="left:${pos}%"></i></div>
      <div class="fr-m"><span>From <span class="num">${esc(fmtPx(i, f.from))}</span></span><span class="num">${sgn(move)} so far</span><span>${days} day${days === 1 ? '' : 's'} left</span></div></div>`;
  }).join('');
}

function realHTML() {
  const vol = MODELS.find((m) => m.id === 'har-vol'), dir = MODELS.filter((m) => ['ridge', 'lgbm'].includes(m.id));
  return `<section class="card pad fe">
      <span class="empty-i">${icon('target')}</span>
      <h2>No forecasts yet</h2>
      <p>Forecasts appear here only from models that have passed their tests, and each is scored when it resolves.</p>
      <p class="fe-c num">${countLine(tracker.real)}</p>
    </section>
    <section class="card pad fm" aria-labelledby="fmT"><div class="sh"><h2 id="fmT">Which models may forecast</h2></div>
      <div class="fm-r"><span class="tag ok">${icon('check', 's')}Passed development tests</span><div><b>${esc(vol?.name || MODEL.name)}</b><small>Forecasts how much a price may move, not which way. ${esc(MODEL.detail.split('. ').slice(1).join('. '))}</small></div></div>
      ${dir.map((m) => `<div class="fm-r"><span class="tag bad">${icon('x', 's')}Failed</span><div><b>${esc(m.name)}</b><small>Tried to predict returns. It did not pass, so it makes no forecasts here.</small></div></div>`).join('')}
      <p class="note-line">${icon('info', 's')}Resolute does not forecast whether prices will rise or fall.</p></section>`;
}

function sampleHTML() {
  const list = tracker.sample;
  resolveDue(list);
  const rows = list.filter((f) => filter === 'all' || (filter === 'open' ? f.status === 'open' : f.status !== 'open'));
  return `<div class="fs-banner" role="note">${icon('flask')}<span><b>Sample history: invented.</b> Made up for this prototype from simulated prices. It is not a record of any real forecast.</span></div>
    <p class="fe-c num">${countLine(list)}</p>
    <section class="card pad" aria-labelledby="foT"><div class="sh"><h2 id="foT">Open</h2><span class="meta">sample prices</span></div><div id="openList" class="fr-l">${openHTML()}</div></section>
    <section class="card" aria-labelledby="faT"><div class="sh" style="padding:14px 16px 0;flex-wrap:wrap"><h2 id="faT">All sample forecasts</h2><div class="seg" role="radiogroup" aria-label="Filter">${[['all', 'All'], ['open', 'Open'], ['done', 'Resolved']].map(([k, l]) => `<button role="radio" data-f="${k}" aria-checked="${filter === k}">${l}</button>`).join('')}</div></div>
      <div class="scrollx"><table class="tbl"><thead><tr><th>Forecast</th><th class="hm">Made</th><th>Range</th><th>Outcome</th></tr></thead><tbody>
      ${rows.map((f) => `<tr style="cursor:default"><td><b style="white-space:normal">${esc(byId[f.inst].name)}</b><small class="ink4" style="display:block">${f.days} trading days · ${esc(MODEL.name.toLowerCase())}</small></td><td class="hm ink3">${esc(d8(f.made))}</td><td class="num">${pm(f.band)}</td>
        <td>${f.status === 'open' ? '<span class="tag info">Open</span>' : f.status === 'inside' ? `<span class="tag ok">${icon('check')}Inside</span><div class="ink4 num" style="font-size:11px;margin-top:3px">moved ${sgn(f.move)}</div>` : `<span class="tag bad">${icon('x')}Outside</span><div class="ink4 num" style="font-size:11px;margin-top:3px">moved ${sgn(f.move)}</div>`}</td></tr>`).join('')}
      </tbody></table></div></section>`;
}

function render() {
  renderTop({ ruled: true, left: '<b>Forecasts</b>' });
  root.innerHTML = `<div class="page fcst">
    <div class="ph"><div><h1>Forecasts</h1><p>How much a price may move over the next few days, scored when each forecast resolves: did the move come in inside the expected range or not.</p></div></div>
    <label class="fs-tog"><span class="switch"><input type="checkbox" data-sample ${showSample ? 'checked' : ''}><span class="tr"></span></span><span>Show sample history (invented)</span></label>
    ${showSample ? sampleHTML() : realHTML()}
    <p class="note-line" style="margin-top:16px">${icon('info', 's')}An expected range of ±1.8% means one standard deviation of the move from the volatility model. A forecast is scored only as inside or outside its range.</p>
  </div>`;
}

function onClick(e) {
  const f = e.target.closest('[data-f]');
  if (f) { filter = f.dataset.f; render(); }
}

