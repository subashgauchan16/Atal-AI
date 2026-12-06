// Markets: tabbed market desk with quote cards, tables, a written brief, watchlist and news.
import { $, $$, esc, icon, chg, spct, fmt, store, hhmm } from '../lib/dom.js';
import { state, saveWatch } from '../state.js';
import { TABS, quote, byId, spark, stats, status, find, fmtPx, fmtChg, NEWS, onTick, initials } from '../services/market.js';
import { sparkline } from '../ui/charts.js';
import { rich } from '../ui/blocks.js';
import { composerHTML, bindComposer } from '../ui/composer.js';
import { renderTop, renderSide } from '../ui/shell.js';
import { startResearch } from '../services/research.js';
import { briefHTML as morningBrief } from '../ui/brief.js';
import { enabled } from '../services/plugins.js';

let root, page = 0;
const briefs = {};
const CARD_HEAD = { uk: 'Top assets', indices: 'Benchmarks', crypto: 'Largest assets', commodities: 'Key contracts', bonds: 'Benchmark yields', forex: 'Sterling and majors' };
const QS = {
  uk: ['What’s driving the FTSE 100 this morning?', 'Which FTSE 100 stocks are leading and lagging?', 'Is today’s move in sterling meaningful?', 'Bull and bear case for Shell'],
  indices: ['How stretched is the S&P 500 after its run?', 'What’s moving the Nikkei 225 today?', 'Key technical levels on the DAX'],
  crypto: ['What’s moving Bitcoin today?', 'Bull and bear case for Ether', 'Alert me if Bitcoin falls below 100,000'],
  commodities: ['Key technical levels on $GC=F', 'Bull and bear case for Brent crude', 'What’s moving copper today?'],
  bonds: ['What do UK gilt yields say about rate expectations?', 'What would a 0.5% Bank Rate rise do to my portfolio?', 'Key technical levels on the UK 10-year gilt'],
  forex: ['What’s moving GBP/USD today?', 'Key technical levels on GBP/JPY', 'Is today’s move in sterling meaningful?'],
};

export function mount(host, arg) {
  root = host;
  if (arg && TABS.some((t) => t.id === arg)) state.marketTab = arg;
  render();
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr[data-go]')) { e.preventDefault(); location.hash = e.target.dataset.go; } });
  const off = onTick(tick);
  return { unmount: off };
}

const chip = (q) => (q.kind === 'yield' ? `<span class="chg ${q.change > 0 ? 'up' : q.change < 0 ? 'down' : 'flat'}">${esc(fmtChg(q, q.change))}</span>` : chg(q.pct));
const cardHTML = (id) => {
  const q = quote(id);
  return `<a class="qc" href="#asset-${id}" data-card="${id}" aria-label="${esc(q.name)} ${esc(fmtPx(q))} ${esc(spct(q.pct))}">
    <div class="qc-h"><span class="qc-n">${esc(q.name)}</span>${chip(q)}</div>
    <div class="qc-p"><span class="num" data-f="px">${esc(fmtPx(q))}</span><span class="num ${q.change >= 0 ? 'up' : 'down'}" data-f="chg">${esc(fmtChg(q, q.change))}</span></div>
    ${sparkline(spark(id), q.prev)}</a>`;
};

const rowHTML = (id) => {
  const q = quote(id);
  const s = stats(id);
  const pos = ((q.price - s.dayLo) / (s.dayHi - s.dayLo || 1)) * 100;
  const star = state.watchlist.includes(id);
  return `<tr data-go="asset-${id}" data-row="${id}" tabindex="0">
    <td><div class="tn"><span class="lt">${esc(initials(q))}</span><div><b>${esc(q.name)}</b><small>${esc(q.sym)}${q.group && q.kind === 'equity' ? ' · ' + esc(q.group) : ''}</small></div></div></td>
    <td class="num" data-f="px">${esc(fmtPx(q))}</td>
    <td class="num hm ${q.change >= 0 ? 'up' : 'down'}" data-f="chg">${esc(fmtChg(q, q.change))}</td>
    <td data-f="pct">${chip(q)}</td>
    <td class="hm"><div class="rng" title="Day range ${esc(fmtPx(q, s.dayLo))} – ${esc(fmtPx(q, s.dayHi))}"><i style="left:${Math.max(0, Math.min(100, pos))}%"></i></div></td>
    <td style="width:36px"><button class="ib sm" data-star="${id}" aria-pressed="${star}" aria-label="${star ? 'Remove from' : 'Add to'} watchlist">${icon(star ? 'starf' : 'star', 's')}</button></td></tr>`;
};

function render() {
  const tab = TABS.find((t) => t.id === state.marketTab) || TABS[0];
  const st = status(tab.venue);
  renderTop({ ruled: true, left: `<b>Markets</b>`, right: '' });
  const wl = state.watchlist;
  const pages = Math.max(1, Math.ceil(wl.length / 6));
  page = Math.min(page, pages - 1);
  root.innerHTML = `<div class="page" style="padding-bottom:12px">
    ${enabled('brief') ? morningBrief() : ''}
    <div class="mk-top">
      <div class="mk-title">${icon('markets', 'l')}RQ Markets</div>
      <label class="search"><span class="sr">Search instruments</span>${icon('search', 's')}<input id="mkq" type="search" placeholder="Search stocks, indices, crypto, commodities…" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="mkres"></label>
      <span class="tag sim" style="margin-left:auto">${icon('flask')}Simulated feed</span>
    </div>
    <div class="mtabs" role="tablist" aria-label="Market">${TABS.map((t) => `<a class="mtab" role="tab" href="#markets-${t.id}" aria-selected="${t.id === tab.id}">${icon(t.icon, 's')}${esc(t.label)}</a>`).join('')}
      <span class="mkt xstat"><span class="ldot ${st.state === 'open' ? 'on' : ''}"></span>${esc(st.name)} ${st.state}</span></div>
    <div class="split">
      <div style="display:grid;gap:26px">
        <section><div class="sh"><h2>${esc(CARD_HEAD[tab.id])}</h2><span class="meta">Simulated · <span data-clock2>${hhmm()}</span></span></div>
          <div class="qcards">${tab.cards.map(cardHTML).join('')}</div></section>
        <section><div class="sh"><h2>Market brief</h2><span class="meta">${briefs[tab.id] ? 'Written ' + esc(briefs[tab.id].at) : ''}</span></div>
          <div class="card brief" id="brief">${briefHTML(tab)}</div></section>
        <section><div class="qlist" style="border:1px solid var(--line);border-radius:10px;padding:0 6px">${QS[tab.id].map((q) => `<button class="q" data-q="${esc(q)}">${icon('ur', 's qi')}<span class="qt">${esc(q.replace('$GC=F', 'Gold'))}</span><span class="qm">ask Resolute AI</span></button>`).join('')}</div></section>
        ${tab.tables.map(([title, ids]) => `<section><div class="sh"><h2>${esc(title)}</h2><span class="meta">${ids.length} instruments</span></div>
          <div class="scrollx"><table class="tbl"><thead><tr><th>Name</th><th>Last</th><th class="hm">Change</th><th>% Chg</th><th class="hm">Day range</th><th><span class="sr">Watch</span></th></tr></thead><tbody>${ids.map(rowHTML).join('')}</tbody></table></div></section>`).join('')}
      </div>
      <aside class="rail" aria-label="Watchlist and news">
        <section><div class="sh"><h2>Watchlist ${icon('chevr', 's ink4')}</h2><span class="meta">${wl.length}</span></div>
          <div class="wl">${wl.slice(page * 6, page * 6 + 6).map((id) => { const q = quote(id); return `<a class="wl-r" href="#asset-${id}" data-wl="${id}"><span class="lt">${esc(initials(q))}</span><span class="nm"><b>${esc(q.name)}</b><small>${esc(q.sym)}</small></span><span class="px"><b data-f="px">${esc(fmtPx(q))}</b><small class="${q.pct >= 0 ? 'up' : 'down'}" data-f="pct">${esc(spct(q.pct))}</small></span></a>`; }).join('') || '<div class="s-empty">Use the star on any row to follow it.</div>'}</div>
          ${pages > 1 ? `<div class="pager"><button class="ib sm" data-pg="-1" aria-label="Previous page" ${page === 0 ? 'disabled' : ''}>${icon('chevl', 's')}</button>${page + 1}/${pages}<button class="ib sm" data-pg="1" aria-label="Next page" ${page === pages - 1 ? 'disabled' : ''}>${icon('chevr', 's')}</button></div>` : ''}</section>
        <section><div class="sh"><h2>Headlines</h2><span class="tag">Sample</span></div>
          <div class="news">${(NEWS[tab.id] || []).map(([h, id, mins]) => `<a class="nw" href="#asset-${id}"><span class="nsrc">RQ sample wire · ${mins < 60 ? mins + 'm' : Math.round(mins / 60) + 'h'} ago · ${esc(byId[id].name)}</span><b>${esc(h)}</b></a>`).join('')}</div>
          <p class="note-line" style="margin-top:10px">${icon('info', 's')}Written for the prototype. Not real reporting.</p></section>
      </aside>
    </div>
  </div>
  <div class="dock wide">${composerHTML({ key: 'mk', slim: true, placeholder: `Ask anything about ${tab.ask}`, ctx: tab.label })}</div>`;
  bindComposer(root, { key: 'mk', onSubmit: startResearch });
  bindSearch();
}

function briefHTML(tab) {
  const b = briefs[tab.id];
  if (b) return `<div class="brief-h"><span class="bi">${icon('brief')}</span><b>Today in ${esc(tab.label.replace(' markets', ''))}</b><span class="tag ok" style="margin-left:auto">${icon('check')}From the feed</span></div><div class="prose" id="briefText">${rich(b.text, b.streaming)}</div>${b.streaming ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-brief>${icon('refresh', 's')}Rewrite</button><button class="btn sm ghost" data-q="${esc(QS[tab.id][0])}">${icon('ur', 's')}Go deeper</button></div>`}`;
  return `<div class="brief-h"><span class="bi">${icon('brief')}</span><b>Today in ${esc(tab.label.replace(' markets', ''))}</b></div><p>Resolute AI reads every quote on this tab and writes the brief with its figures. Nothing here is pre-written.</p><div><button class="btn gilt sm" data-brief>${icon('pen', 's')}Write today’s brief</button></div>`;
}

function composeBrief(tab) {
  const ids = [...new Set([...tab.cards, ...tab.tables.flatMap(([, l]) => l)])];
  const qs = ids.map(quote).sort((a, b) => b.pct - a.pct);
  const up = qs.filter((q) => q.pct > 0).length;
  const lead = qs[0], lag = qs[qs.length - 1];
  const head = quote(tab.cards[0]);
  const hv = stats(head.id).realisedVol;
  const size = Math.abs(head.pct) / (hv / Math.sqrt(252));
  const fmtMove = (q) => (q.kind === 'yield' ? `${q.change >= 0 ? 'up' : 'down'} ${Math.abs(q.change * 100).toFixed(1)}bp at ${fmtPx(q)}` : `${q.pct >= 0 ? 'up' : 'down'} ${fmt(Math.abs(q.pct), 2)}% at ${fmtPx(q)}`);
  return `**${head.name}** is ${fmtMove(head)}, ${size >= 1.5 ? 'a large move' : size >= 0.8 ? 'an ordinary move' : 'a quiet session'} against its recent volatility. Breadth is ${up >= ids.length * 0.6 ? 'broad' : up <= ids.length * 0.4 ? 'weak' : 'mixed'}: **${up} of ${ids.length}** instruments on this tab are higher.\n\n**${lead.name}** leads, ${fmtMove(lead)}; **${lag.name}** lags, ${fmtMove(lag)}. Figures are from the simulated feed as of ${hhmm()}.`;
}

async function writeBrief() {
  const tab = TABS.find((t) => t.id === state.marketTab);
  const full = composeBrief(tab);
  briefs[tab.id] = { text: '', streaming: true, at: hhmm() };
  const box = $('#brief');
  box.innerHTML = briefHTML(tab);
  for (let k = 0; k <= full.length; k += 4) {
    briefs[tab.id].text = full.slice(0, k);
    const t = $('#briefText');
    if (!t) return;
    t.innerHTML = rich(briefs[tab.id].text, true);
    await new Promise((r) => setTimeout(r, 14));
  }
  briefs[tab.id] = { text: full, streaming: false, at: hhmm() };
  if ($('#brief')) $('#brief').innerHTML = briefHTML(tab);
}

function bindSearch() {
  const inp = $('#mkq');
  let res = null, hits = [], k = 0;
  const close = () => { res?.remove(); res = null; inp.setAttribute('aria-expanded', 'false'); };
  const draw = () => {
    hits = find(inp.value, 7);
    if (!hits.length) { close(); return; }
    if (!res) { res = document.createElement('div'); res.className = 'res'; res.id = 'mkres'; res.setAttribute('role', 'listbox'); inp.parentElement.appendChild(res); res.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('[data-k]'); if (b) location.hash = 'asset-' + hits[+b.dataset.k].id; }); }
    inp.setAttribute('aria-expanded', 'true');
    res.innerHTML = hits.map((i, n) => { const q = quote(i.id); return `<div class="m-i" role="option" data-k="${n}" aria-selected="${n === k}" style="align-items:center;${n === k ? 'background:var(--panel-3)' : ''}"><span class="lt" style="width:26px;height:26px;font-size:9.5px">${esc(initials(i))}</span><span class="mt"><b>${esc(i.name)}</b><span class="mono">${esc(i.sym)} · ${esc(i.kind)}</span></span><span class="mr ${q.pct >= 0 ? 'up' : 'down'}">${esc(fmtPx(i))} ${esc(spct(q.pct))}</span></div>`; }).join('');
  };
  inp.addEventListener('input', () => { k = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (!res) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); k = (k + 1) % hits.length; draw(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); k = (k - 1 + hits.length) % hits.length; draw(); }
    if (e.key === 'Enter') { e.preventDefault(); location.hash = 'asset-' + hits[k].id; }
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
  });
  inp.addEventListener('blur', () => setTimeout(close, 120));
}

function onClick(e) {
  const star = e.target.closest('[data-star]');
  if (star) {
    e.preventDefault(); e.stopPropagation();
    const id = star.dataset.star;
    const on = state.watchlist.includes(id);
    state.watchlist = on ? state.watchlist.filter((x) => x !== id) : [...state.watchlist, id];
    saveWatch(); renderSide(); render();
    return;
  }
  const row = e.target.closest('tr[data-go]');
  if (row) { location.hash = row.dataset.go; return; }
  if (e.target.closest('[data-brief]')) { writeBrief(); return; }
  const q = e.target.closest('[data-q]');
  if (q) { startResearch(q.dataset.q); return; }
  const pg = e.target.closest('[data-pg]');
  if (pg) { page += +pg.dataset.pg; render(); }
}

function flash(el, up) { if (!el) return; el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(up ? 'flash-up' : 'flash-down'); }

function tick(ids) {
  const c2 = $('[data-clock2]'); if (c2) c2.textContent = hhmm();
  for (const id of ids) {
    const q = quote(id);
    $$(`[data-card="${id}"], [data-row="${id}"], [data-wl="${id}"]`, root).forEach((el) => {
      const px = el.querySelector('[data-f="px"]');
      if (!px) return;
      const old = parseFloat(px.dataset.v || q.prev);
      px.textContent = fmtPx(q); px.dataset.v = q.price;
      flash(px, q.price >= old);
      const ch = el.querySelector('[data-f="chg"]');
      if (ch) { ch.textContent = fmtChg(q, q.change); ch.className = ch.className.replace(/\b(up|down)\b/, q.change >= 0 ? 'up' : 'down'); }
      const pc = el.querySelector('[data-f="pct"]');
      if (pc) { if (el.matches('[data-wl]')) { pc.textContent = spct(q.pct); pc.className = q.pct >= 0 ? 'up' : 'down'; } else pc.innerHTML = chip(q); }
      if (el.matches('[data-card]')) {
        const sp = el.querySelector('.spark');
        const tmp = document.createElement('div'); tmp.innerHTML = sparkline(spark(id), q.prev);
        sp.replaceWith(tmp.firstElementChild);
        const hd = el.querySelector('.chg'); hd.outerHTML = chip(q);
      }
    });
  }
}
export { store };
