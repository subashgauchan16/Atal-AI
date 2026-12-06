// Risk: value at risk, exposures and live scenario analysis on the sample portfolio,
// with research, simulation, paper trading and live trading kept visibly apart.
import { $, $$, esc, icon, gbp, sgbp, spct, fmt, toast } from '../lib/dom.js';
import { state } from '../state.js';
import { PORTFOLIO } from '../services/sample-data.js';
import { valueAtRisk, scenario } from '../services/calc.js';
import { hbars, lineChart, legend } from '../ui/charts.js';
import { renderTop } from '../ui/shell.js';
import { startResearch } from '../services/research.js';

let root;
const LIMIT = -10;
const MODES = [
  { id: 'research', t: 'Research', d: 'Read-only figures derived from research.', icon: 'brief' },
  { id: 'simulation', t: 'Simulation', d: 'What-if scenarios on the sample portfolio.', icon: 'gauge' },
  { id: 'paper', t: 'Paper trading', d: 'Not connected. Needs broker approval.', icon: 'file', locked: true },
  { id: 'live', t: 'Live trading', d: 'Not offered. Resolute AI places no trades.', icon: 'lock', locked: true },
];
const PRESETS = [['Rate shock', { rate: 1, equity: -5, fx: 2 }], ['Equity crash', { rate: -0.5, equity: -25, fx: -4 }], ['Stagflation', { rate: 1.5, equity: -15, fx: -3 }], ['Soft landing', { rate: -0.75, equity: 8, fx: 1 }], ['Reset', { rate: 0, equity: 0, fx: 0 }]];
const SL = [['rate', 'Interest rates', -1, 2, 0.25], ['equity', 'Share prices', -40, 20, 5], ['fx', 'Pound vs other currencies', -10, 10, 1]];
const fmtS = (k, v) => k === 'rate' ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}pp` : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`;

export function mount(host) {
  root = host;
  render();
  root.addEventListener('input', (e) => {
    const k = e.target.dataset?.k;
    if (!k) return;
    state.scenario[k] = parseFloat(e.target.value);
    e.target.style.setProperty('--fill', ((e.target.value - e.target.min) / (e.target.max - e.target.min)) * 100 + '%');
    $('#o-' + k).textContent = fmtS(k, state.scenario[k]);
    update();
  });
  root.addEventListener('click', (e) => {
    const p = e.target.closest('[data-pre]');
    if (p) { state.scenario = { ...PRESETS[+p.dataset.pre][1] }; syncSliders(); update(); return; }
    const m = e.target.closest('[data-mode]');
    if (m) { const md = MODES.find((x) => x.id === m.dataset.mode); if (md.locked) { toast(md.id === 'live' ? 'Live trading is not offered in Resolute AI' : 'Paper trading is not connected yet', 'err'); return; } state.riskMode = md.id; render(); $(`[data-mode="${md.id}"]`)?.focus(); return; }
    if (e.target.closest('[data-ask]')) startResearch('What would a 0.5% Bank Rate rise do to my portfolio?');
  });
  return {};
}

function render() {
  const v = valueAtRisk();
  const ro = state.riskMode === 'research';
  const cls = ['Equities', 'Bonds', 'Cash'].map((c) => ({ c, v: PORTFOLIO.filter((h) => h.cls === c).reduce((s, h) => s + h.value, 0) }));
  renderTop({ ruled: true, left: '<span class="rk-crumb"><a href="#risk" class="ink3 hide-s">Portfolios</a><span class="hide-s">' + icon('chevr', 's ink4') + '</span><b>Sample portfolio</b></span>', right: `<button class="btn sm hide-m" data-ask>${icon('ur', 's')}Ask about rates</button>` });
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>On a bad day the sample portfolio could lose about ${esc(gbp(v.var95))}</h1><p>One-day loss not exceeded on 19 days in 20, from sample volatility and correlation assumptions. Nothing here places a trade.</p></div><span class="tag sim" style="height:26px;padding:0 10px">${icon('flask')}${ro ? 'Research' : 'Simulation'} · sample data</span></div>
    <button class="btn sm only-m rk-ask" data-ask>${icon('ur', 's')}Ask about rates</button>
    <div class="rmodes" role="radiogroup" aria-label="Output type">${MODES.map((m) => `<button class="rmode" role="radio" data-mode="${m.id}" aria-checked="${state.riskMode === m.id}" ${m.locked ? 'aria-disabled="true"' : ''}><span class="rmode-t">${icon(m.icon, 's')}<b>${m.t}</b>${m.locked ? icon('lock', 's rmode-l') : ''}</span><span class="rmode-d">${m.d}</span></button>`).join('')}</div>
    <div class="grid g4" style="margin-bottom:22px">
      <div class="card kpi"><div class="kl">${icon('wallet', 's')}Value</div><div class="kv2">${gbp(v.total)}</div><div class="ks">5 holdings · sample</div></div>
      <div class="card kpi"><div class="kl">${icon('pulse', 's')}Volatility, a year</div><div class="kv2">${fmt(v.annualVol, 1)}%</div><div class="ks">${fmt(v.dailyVol, 2)}% on a typical day</div></div>
      <div class="card kpi"><div class="kl">${icon('alert', 's')}1-day value at risk</div><div class="kv2 down">−${gbp(v.var95)}</div><div class="ks">95%, parametric</div></div>
      <div class="card kpi"><div class="kl">${icon('layers', 's')}Largest exposure</div><div class="kv2">${Math.round((cls[0].v / v.total) * 100)}%</div><div class="ks">Equities</div></div>
    </div>
    <div class="grid" style="grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:16px;margin-bottom:22px;align-items:start" id="rRow">
      <section class="card pad" style="display:grid;gap:18px"><div class="sh" style="margin:0;flex-wrap:wrap"><h2>Scenario analysis</h2><div style="display:flex;gap:6px;flex-wrap:wrap">${PRESETS.map(([l], k) => `<button class="btn sm" data-pre="${k}" ${ro ? 'disabled' : ''}>${l}</button>`).join('')}</div></div>
        ${ro ? `<div class="note-line">${icon('lock', 's')}Research is read-only. Choose Simulation to run what-ifs.</div>` : ''}
        <div class="grid g3" style="gap:18px">${SL.map(([k, l, mn, mx, st]) => `<div class="sl"><label for="sl-${k}">${l}</label><output id="o-${k}" for="sl-${k}">${fmtS(k, state.scenario[k])}</output><input type="range" id="sl-${k}" data-k="${k}" min="${mn}" max="${mx}" step="${st}" value="${state.scenario[k]}" style="--fill:${((state.scenario[k] - mn) / (mx - mn)) * 100}%" ${ro ? 'disabled' : ''}></div>`).join('')}</div>
        <div id="scOut"></div></section>
      <section class="card pad"><div class="sh"><h2>Holdings</h2><span class="tag">Sample</span></div>
        <div style="display:flex;height:8px;border-radius:2px;overflow:hidden;margin:4px 0 8px">${cls.map((x) => `<span style="width:${(x.v / v.total) * 100}%;background:${x.c === 'Equities' ? 'var(--gilt)' : x.c === 'Bonds' ? 'var(--info)' : 'var(--ink-4)'}" title="${x.c}"></span>`).join('')}</div>
        <div class="legend" style="margin-bottom:10px">${cls.map((x) => `<span><i style="background:${x.c === 'Equities' ? 'var(--gilt)' : x.c === 'Bonds' ? 'var(--info)' : 'var(--ink-4)'};height:8px"></i>${x.c} ${Math.round((x.v / v.total) * 100)}%</span>`).join('')}</div>
        <table class="tbl"><thead><tr><th>Holding</th><th>Value</th><th class="hm">Vol</th></tr></thead><tbody>${PORTFOLIO.map((h) => `<tr style="cursor:default"><td style="font-size:13px">${esc(h.name)}</td><td class="num">${gbp(h.value)}</td><td class="num hm ink3">${h.vol ? h.vol + '%' : '—'}</td></tr>`).join('')}</tbody></table></section>
    </div>
    <section class="card pad" style="margin-bottom:22px"><div class="sh"><h2>How the portfolio responds to share prices</h2><span id="swl"></span></div><div class="fig" id="sweep" style="height:260px"></div><p class="note-line" style="margin-top:10px">${icon('info', 's')}Portfolio change as share prices move from −40% to +20%, holding your rate and currency settings.</p></section>
    <div class="callout info">${icon('info', 's')}<div><strong>How these figures are made</strong>Bonds move by duration. Equities add your share-price setting, an assumed rate sensitivity and each fund’s overseas share. Value at risk assumes normal returns and sample correlations, so it understates extreme days.</div></div>
  </div>`;
  if (matchMedia('(max-width: 1080px)').matches) $('#rRow').style.gridTemplateColumns = 'minmax(0,1fr)';
  update();
}

function syncSliders() {
  $$('input[type=range]', root).forEach((i) => { const k = i.dataset.k; i.value = state.scenario[k]; i.style.setProperty('--fill', ((state.scenario[k] - i.min) / (i.max - i.min)) * 100 + '%'); $('#o-' + k).textContent = fmtS(k, state.scenario[k]); });
}

function update() {
  const r = scenario(state.scenario);
  const breach = r.changePct <= LIMIT;
  const eq = r.rows.filter((x) => x.kind === 'equity').reduce((s, x) => s + x.gbpChange, 0);
  $('#scOut').innerHTML = `<div class="big-res"><span class="num ${r.change < 0 ? 'down' : r.change > 0 ? 'up' : ''}">${sgbp(r.change, 0)}</span><span class="num ink3" style="font-size:16px">${spct(r.changePct)}</span><span class="ink3" style="font-size:13px">to ${gbp(r.total + r.change)}</span></div>
    ${breach ? `<div class="callout warn" style="margin-top:12px">${icon('alert', 's')}<div><strong>Beyond the sample loss limit of ${Math.abs(LIMIT)}%</strong>Equity funds drive ${r.change ? Math.round((eq / r.change) * 100) : 0}% of this loss.</div></div>` : ''}
    <div style="margin-top:16px">${hbars(r.rows.filter((x) => x.kind !== 'cash').map((x) => ({ label: x.name, value: x.gbpChange, est: x.kind !== 'bond' })), (v) => sgbp(v, 0))}</div>
    <div class="note-line" style="margin-top:10px">${icon('info', 's')}Solid: duration maths. Hatched: includes assumed equity sensitivities.</div>`;
  const pts = [];
  for (let e = -40; e <= 20; e += 2.5) pts.push({ x: e, p: scenario({ ...state.scenario, equity: e }).changePct, lim: LIMIT });
  const ser = [{ key: 'p', label: 'Portfolio change', color: 'var(--gilt)' }, { key: 'lim', label: 'Loss limit', color: 'var(--down)', dash: '4 4', w: 1.2 }];
  $('#swl').innerHTML = legend(ser);
  lineChart($('#sweep'), { points: pts, series: ser, fx: (v) => `${v > 0 ? '+' : ''}${v}%`, fy: (v, full) => `${v.toFixed(full ? 1 : 0)}%`, marker: { x: state.scenario.equity, label: 'Your setting' }, yZero: true, label: 'Portfolio change against share price move' });
}
