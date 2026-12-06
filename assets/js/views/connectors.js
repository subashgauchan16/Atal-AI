// Connectors: data you bring under your own accounts. Alpha Vantage is live through the viewer's
// claude.ai connector; the rest show their real status and where their data may go.
import { $, esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { settings } from '../services/account.js';
import * as live from '../services/live.js';

const CONNECTORS = [
  { id: 'av', name: 'Alpha Vantage', kind: 'Market data', status: 'live', tag: 'Public data', icon: 'pulse',
    gives: 'Quotes, daily prices, company overviews, news with sentiment and exchange rates.', how: 'Your own Alpha Vantage account, through your claude.ai connector. The page calls it directly; no AI model sees the data.' },
  { id: 'edgar', name: 'SEC EDGAR', kind: 'Filings', status: 'planned', gate: 'Gate B', tag: 'Public data', icon: 'file',
    gives: '10-K and 10-Q filings and XBRL facts for US companies, free for anyone.', how: 'Read by the harness’s filings tool and cited by page. Allowed in every edition and in training.' },
  { id: 'fred', name: 'FRED macro', kind: 'Macro', status: 'planned', gate: 'Gate B', tag: 'Per series', icon: 'macro',
    gives: 'Rates, inflation and growth series.', how: 'Each series carries its own licence tag; some are third-party copyright and stay out of training.' },
  { id: 'alpaca', name: 'Alpaca', kind: 'Broker data', status: 'local', tag: 'Local only', icon: 'lock',
    gives: 'Live candles and your paper account, with your own keys.', how: 'Personal and Company editions only. Keys sit in the encrypted vault; data is read only by a model on your machine and never reaches a cloud AI or a rented GPU.' },
  { id: 'ch', name: 'Companies House', kind: 'UK companies', status: 'planned', gate: 'Gate E', tag: 'Public data', icon: 'bank',
    gives: 'UK company filings, officers and accounts.', how: 'Public register data, read by a harness tool.' },
  { id: 'files', name: 'Your files', kind: 'Uploads', status: 'live-local', tag: 'Yours', icon: 'clip',
    gives: 'PDF, Word, Excel, CSV and text you attach to a question.', how: 'Parsed on your device and referenced by hash. In the cloud edition, encrypted with your key.' },
];
const STATUS = { live: ['Live', 'ok'], 'live-local': ['Working', 'ok'], planned: ['Planned', ''], local: ['Local editions', 'gilt'] };

let root, sym = 'IBM', busy = '';

export function mount(host) { root = host; render(); root.addEventListener('click', onClick); root.addEventListener('submit', onSubmit); return {}; }

function card(c) {
  const [st, cls] = STATUS[c.status];
  const cloudBlocked = c.id === 'alpaca' && settings.edition === 'cloud';
  return `<article class="cn-card${c.id === 'av' ? ' main' : ''}">
    <div class="cn-h"><span class="cn-i">${icon(c.icon, 's')}</span><div><b>${esc(c.name)}</b><small>${esc(c.kind)}</small></div><span class="tag ${cls}">${cls === 'ok' ? icon('check') : icon('clock')}${esc(st)}${c.gate ? ' · ' + esc(c.gate) : ''}</span></div>
    <p>${esc(c.gives)}</p>
    <dl class="cn-kv"><dt>Data tag</dt><dd>${esc(c.tag)}</dd><dt>Where it goes</dt><dd>${esc(cloudBlocked ? 'Not available in the cloud edition. ' + c.how : c.how)}</dd></dl>
  </article>`;
}

function render() {
  renderTop({ ruled: true, left: '<b>Connectors</b>' });
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>Connectors: your data, under your own accounts</h1><p>Each connector says what it gives, its data tag and where its data may go. The policy gate enforces the tag on every tool call.</p></div></div>
    <section class="card pad cn-live" aria-labelledby="cnL">
      <div class="sh"><h2 id="cnL">${icon('pulse', 's')} Live from Alpha Vantage</h2><span class="meta">Through your claude.ai connector</span></div>
      <form class="cn-form" data-form="sym" novalidate><label class="sr" for="cnSym">Symbol</label><input class="input" id="cnSym" value="${esc(sym)}" placeholder="Symbol, e.g. IBM, AAPL or TSCO.LON" autocomplete="off" spellcheck="false">
        <button class="btn gilt" type="submit">${icon('search', 's')}Look up</button>
        <button class="btn" type="button" data-fx>${icon('swap', 's')}GBP/USD</button></form>
      <div class="cn-grid">
        <div class="cn-out" id="cnQ" aria-live="polite"><p class="ink3">Look up a symbol to fetch its latest quote, company overview and news.</p></div>
        <div class="cn-out" id="cnO"></div>
      </div>
      <div class="cn-out" id="cnN"></div>
      <p class="note-line">${icon('info', 's')}Live data appears only on this page and in the Live quotes plugin. Answers in the workspace still use the simulated feed until the harness reads connectors through the policy gate.</p>
    </section>
    <h2 class="cn-sec">All connectors</h2>
    <div class="cn-list">${CONNECTORS.map(card).join('')}</div>
  </div>`;
}

const stamp = (at) => `As of ${new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · Alpha Vantage`;
function fail(el, e) {
  const x = live.explain(e);
  el.innerHTML = `<div class="callout warn">${icon('alert', 's')}<div><strong>${esc(x.title)}</strong>${esc(x.fix)}${x.detail ? `<div class="mono ink4" style="font-size:11.5px;margin-top:4px">${esc(x.detail)}</div>` : ''}</div></div>`;
}
const fmt = (n, d = 2) => (n == null ? '—' : n.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }));
const big = (n) => (n == null ? '—' : n >= 1e12 ? fmt(n / 1e12, 2) + 'T' : n >= 1e9 ? fmt(n / 1e9, 1) + 'B' : n >= 1e6 ? fmt(n / 1e6, 1) + 'M' : fmt(n, 0));

async function lookup(s) {
  if (busy) return;
  busy = s;
  const q = $('#cnQ'), o = $('#cnO'), n = $('#cnN');
  q.innerHTML = o.innerHTML = n.innerHTML = '';
  q.innerHTML = '<div class="skel" style="height:96px"></div>';
  try {
    const r = await live.quote(s);
    q.innerHTML = `<div class="cn-q"><span class="mono ink3">${esc(r.symbol)}</span><b class="num">${esc(fmt(r.price))}</b><span class="${(r.change || 0) >= 0 ? 'up' : 'down'} num">${r.change == null ? '' : (r.change >= 0 ? '+' : '') + esc(fmt(r.change))} ${r.pct == null ? '' : '(' + (r.pct >= 0 ? '+' : '') + esc(fmt(r.pct)) + '%)'}</span><small class="ink4">${esc(r.day ? 'Trading day ' + r.day : '')}${r.volume ? ' · volume ' + esc(big(r.volume)) : ''}</small><small class="ink4">${esc(stamp(r.at))}</small></div>`;
  } catch (e) { fail(q, e); busy = ''; return; }
  o.innerHTML = '<div class="skel" style="height:96px"></div>';
  live.overview(s).then((c) => {
    o.innerHTML = `<div class="cn-co"><b>${esc(c.name)}</b><small class="ink3">${esc([c.sector, c.industry, c.exchange].filter(Boolean).join(' · '))}</small>
      <dl class="cn-kv"><dt>Market value</dt><dd class="num">${esc(big(c.cap))} ${esc(c.currency)}</dd><dt>P/E</dt><dd class="num">${esc(fmt(c.pe, 1))}</dd><dt>Dividend yield</dt><dd class="num">${c.dy == null ? '—' : esc(fmt(c.dy * 100, 2)) + '%'}</dd><dt>52-week range</dt><dd class="num">${esc(fmt(c.lo))} – ${esc(fmt(c.hi))}</dd></dl>
      <p class="ink3" style="font-size:12.5px;margin:6px 0 0">${esc(c.desc)}${c.desc.length >= 420 ? '…' : ''}</p><small class="ink4">${esc(stamp(c.at))}</small></div>`;
  }).catch((e) => fail(o, e));
  n.innerHTML = '<div class="skel" style="height:60px"></div>';
  live.news(s).then((r) => {
    n.innerHTML = r.items.length ? `<div class="cn-news"><div class="m-h" style="padding:0 0 6px">Latest news</div>${r.items.map((it) => `<div class="cn-ni">${it.url.startsWith('https://') ? `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">${esc(it.title)}</a>` : `<span>${esc(it.title)}</span>`}<small class="ink4">${esc(it.source)}${it.mood ? ' · ' + esc(it.mood) : ''}</small></div>`).join('')}<small class="ink4">${esc(stamp(r.at))}. Headlines belong to their publishers.</small></div>` : '<p class="ink3">No recent news for this symbol.</p>';
  }).catch((e) => fail(n, e)).finally(() => { busy = ''; });
}

function onSubmit(e) {
  e.preventDefault();
  const v = $('#cnSym').value.trim().toUpperCase();
  if (!/^[A-Z0-9.\-:]{1,15}$/.test(v)) { toast('Enter a symbol such as IBM or TSCO.LON', 'err'); return; }
  sym = v; lookup(v);
}
async function onClick(e) {
  if (e.target.closest('[data-fx]')) {
    const q = $('#cnQ'); q.innerHTML = '<div class="skel" style="height:96px"></div>';
    try { const r = await live.fx('GBP', 'USD'); q.innerHTML = `<div class="cn-q"><span class="mono ink3">${esc(r.pair)}</span><b class="num">${esc(r.rate.toFixed(4))}</b><small class="ink4">Last refreshed ${esc(r.when)}</small><small class="ink4">${esc(stamp(r.at))}</small></div>`; }
    catch (err) { fail(q, err); }
  }
}
