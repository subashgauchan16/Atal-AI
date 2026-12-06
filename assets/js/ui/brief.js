// Morning brief plugin: biggest moves on the watchlist, alerts close to firing, forecasts due soon.
// Lives on Markets: it is about markets, not your own money.
import { esc, icon, spct } from '../lib/dom.js';
import { state } from '../state.js';
import { quote, fmtPx, byId as BY } from '../services/market.js';
import { tracker } from '../services/forecasts.js';
export function briefHTML() {
  const moves = state.watchlist.map((id) => quote(id)).sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct)).slice(0, 3);
  const near = state.alerts.filter((a) => !a.fired).map((a) => ({ a, d: Math.abs(a.level / quote(a.inst).price - 1) * 100 })).sort((x, y) => x.d - y.d).slice(0, 2);
  const due = tracker.real.filter((f) => f.status === 'open').sort((a, b) => a.due - b.due).slice(0, 2); // real record only
  return `<section class="brief" aria-labelledby="brH"><div class="brief-h"><span class="bi">${icon('today', 's')}</span><b id="brH">Your brief</b><span class="ink4">Simulated feed · Morning brief plugin</span></div>
    <div class="brief-g"><div><span class="lbl">Biggest moves on your watchlist</span>${moves.map((q) => `<a href="#asset-${esc(q.id)}" class="brief-r"><span>${esc(q.name)}</span><b class="${q.pct >= 0 ? 'up' : 'down'} num">${spct(q.pct)}</b></a>`).join('')}</div>
    <div><span class="lbl">Alerts and forecasts</span>${near.map(({ a, d }) => `<a href="#alerts" class="brief-r"><span>${esc(BY[a.inst].name)} ${a.dir} ${esc(fmtPx(BY[a.inst], a.level))}</span><b class="num ink3">${d.toFixed(1)}% away</b></a>`).join('') || '<span class="brief-r ink4">No alerts set. <a href="#alerts" class="au-link">Set one</a></span>'}${due.map((f) => `<a href="#forecasts" class="brief-r"><span>${esc(BY[f.inst].name)} range ±${f.band.toFixed(1)}%</span><b class="num ink3">due ${esc(f.due.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}</b></a>`).join('')}</div></div></section>`;
}
