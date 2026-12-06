// Invest: the watchlist, the product shelves, and "What moved and why": the day's most unusual moves
// explained in plain words, sorted by how unusual they were for that instrument, never by gain.
// Every price here is sample data from the simulated feed. There is no buying or selling.
import { esc, icon } from '../lib/dom.js';
import { state } from '../state.js';
import { renderTop } from '../ui/shell.js';
import { INSTRUMENTS, byId, quote, fmtPx, spark, onTick } from '../services/market.js';
import { sparkline } from '../ui/charts.js';
import { openAsk } from '../ui/asksheet.js';
import { openSheet } from '../ui/sheet.js';

const typical = (i) => i.vol / Math.sqrt(252); // a typical day's move, in %
const pc = (x) => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2) + '%';

/** The day's moves, most unusual first, with a plain-words explanation. */
export function moves(n = 4) {
  const ref = quote('ukx');
  const pool = INSTRUMENTS.filter((i) => (i.kind === 'equity' && i.venue === 'LSE') || ['gc', 'cl', 'gbpusd', 'ukx', 'spx'].includes(i.id));
  return pool.map((i) => { const q = quote(i.id); return { i, q, z: Math.abs(q.pct) / typical(i) }; })
    .filter((m) => Math.abs(m.q.pct) >= 0.05).sort((a, b) => b.z - a.z).slice(0, n)
    .map((m) => {
      const { i, q, z } = m, up = q.pct >= 0, ratio = z.toFixed(1);
      const how = z < 1 ? `an ordinary day for it, about ${ratio}× its typical daily move` : z < 2 ? `a bigger move than usual, about ${ratio}× its typical day` : `an unusual move, about ${ratio}× its typical day`;
      let mkt = '';
      if (i.kind === 'equity' && i.venue === 'LSE') {
        const same = Math.sign(ref.pct) === Math.sign(q.pct) && Math.abs(ref.pct) >= 0.05;
        mkt = same ? ` The FTSE 100 ${ref.pct >= 0 ? 'rose' : 'fell'} ${Math.abs(ref.pct).toFixed(2)}% too, so ${Math.abs(ref.pct) >= Math.abs(q.pct) * 0.6 ? 'most' : 'some'} of the move came with the wider market.` : ` The FTSE 100 ${ref.pct >= 0 ? 'rose' : 'fell'} ${Math.abs(ref.pct).toFixed(2)}%, so this move was specific to ${i.name}.`;
      }
      return { ...m, text: `${i.name} ${up ? 'rose' : 'fell'} ${Math.abs(q.pct).toFixed(2)}% today: ${how}.${mkt} No news feed is connected, so the reason itself isn’t known here.` };
    });
}

export function mount(root) {
  renderTop({ left: '<b>Invest</b>', finance: true });
  const draw = () => {
    root.innerHTML = `<div class="page inv">
      <div class="ph"><div><h1>Invest</h1><p>Follow markets and understand what moved. Resolute doesn’t buy or sell investments.</p></div><span class="tag sim">${icon('flask')}Sample prices</span></div>
      <div class="inv-prod" role="list">${[['#markets-uk', 'chart', 'Stocks', 'UK shares'], ['etf', 'layers', 'ETFs', 'Index funds'], ['#markets-commodities', 'drop', 'Commodities', 'Gold, oil, metals']].map(([h, ic, t, s]) => h.startsWith('#') ? `<a class="inv-p" role="listitem" href="${h}"><span class="inv-pi">${icon(ic === 'chart' ? 'markets' : ic)}</span><b>${t}</b><small>${s}</small></a>` : `<button class="inv-p" role="listitem" data-etf><span class="inv-pi">${icon(ic)}</span><b>${t}</b><small>${s}</small></button>`).join('')}</div>

      <section class="card fc inv-why" aria-labelledby="wmT"><div class="sec-h"><h2 id="wmT">What moved and why</h2><span class="tag sim">Sample data</span></div>
        <p class="inv-n">Sorted by how unusual each move was for that instrument, not by the size of the gain.</p>
        <div id="wmL" class="wm-l">${moves().map((m) => `<article class="wm"><div class="wm-h"><b>${esc(m.i.name)}</b><span class="wm-z ${m.z >= 2 ? 'hi' : ''}">${m.z.toFixed(1)}× a typical day</span></div><p>${esc(m.text)}</p><button class="lnk" data-why="${m.i.id}">${icon('chats', 's')}Ask about ${esc(m.i.name)}</button></article>`).join('')}</div></section>

      <section class="card fc" aria-labelledby="wlT"><div class="sec-h"><h2 id="wlT">Watchlist</h2><a class="sec-a" href="#markets">All markets ${icon('chevr', 's')}</a></div>
        <div class="list-c" id="wlL">${state.watchlist.filter((id) => byId[id]).map(row).join('')}</div></section>
    </div>`;
  };
  const row = (id) => { const q = quote(id), i = byId[id]; return `<a class="tx inv-w" href="#asset-${id}"><span class="tx-t"><b>${esc(i.name)}</b><small>${esc(i.sym)} · ${esc(i.cur)}</small></span><span class="inv-sp" aria-hidden="true">${sparkline(spark(id), i.prev, { h: 30 })}</span><span class="inv-pr"><b class="num">${esc(fmtPx(i, q.price))}</b><small class="num ${q.pct >= 0 ? 'up' : 'down'}">${pc(q.pct)}</small></span></a>`; };
  draw();
  root.addEventListener('click', (e) => {
    const w = e.target.closest('[data-why]'); if (w) { const i = byId[w.dataset.why]; openAsk({ ctx: { label: `${i.name} today`, icon: 'markets', prompts: [`How is ${i.name} today?`, 'What moved today and why?'] }, q: `How is ${i.name} today?` }); return; }
    if (e.target.closest('[data-etf]')) openSheet({ label: 'ETFs', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>ETFs</h2><p>There’s no ETF data in this prototype yet. Index funds track indices like the FTSE 100 and S&P 500, which you’ll find under Markets.</p><div class="fl-go"><a class="btn lg" href="#markets-indices" data-sh-close>See indices</a><button class="btn lg ghost" data-sh-close>Close</button></div></div>` });
  });
  const off = onTick(() => { const l = root.querySelector('#wlL'); if (l) l.innerHTML = state.watchlist.filter((id) => byId[id]).map(row).join(''); });
  return { unmount: off };
}
