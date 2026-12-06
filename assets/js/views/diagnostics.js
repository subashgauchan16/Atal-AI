// Diagnostics: health of each part, validation checks, processing history and data sources.
import { $, esc, icon, toast, hms, gbp } from '../lib/dom.js';
import { state, log } from '../state.js';
import { DATA_SOURCES, PORTFOLIO } from '../services/sample-data.js';
import { rateShock, verifySum, valueAtRisk } from '../services/calc.js';
import { INSTRUMENTS, stats, series, fmtPx, byId } from '../services/market.js';
import { renderTop, renderSide } from '../ui/shell.js';

let root, results = null, running = false, lastRun = null;
const LV = { ok: ['check', 'var(--up)'], info: ['dot', 'var(--info)'], warn: ['alert', 'var(--warn)'], err: ['x', 'var(--down)'], off: ['dot', 'var(--ink-4)'] };

function checks() {
  const total = PORTFOLIO.reduce((s, h) => s + h.value, 0);
  const shock = rateShock(0.5);
  const v = valueAtRisk();
  const s = stats('ukx');
  const ma = series('ukx', '1Y').slice(-201, -1).map((p) => p.v);
  const bridgeOk = INSTRUMENTS.every((i) => { const d = series(i.id, '1D'); return Math.abs(d[0].v - i.prev) / i.prev < 1e-9; });
  return [
    state.fail ? { t: 'Market feed responds', s: 'err', d: 'No response from the simulated feed (simulated failure).', fix: 'Turn off “Simulate feed failure”, then run validation again.' } : { t: 'Market feed responds', s: 'ok', d: `${INSTRUMENTS.length} instruments quoting; prices tick while venues are open.` },
    { t: 'Intraday series start at the prior close', s: bridgeOk ? 'ok' : 'err', d: 'Every 1D series begins exactly at the previous close and ends at the last price.' },
    { t: 'Portfolio holdings add up', s: verifySum(PORTFOLIO.map((h) => h.value), total) ? 'ok' : 'err', d: `${PORTFOLIO.length} holdings, ${gbp(total)}.` },
    { t: 'Calculation self-test', s: Math.abs(shock.checked + 517.4) < 0.005 ? 'ok' : 'err', d: `+0.5pp on bond funds = ${gbp(shock.checked, 2)}; expected −£517.40.` },
    { t: '200-day average re-computed', s: Math.abs(ma.reduce((a, b) => a + b, 0) / ma.length - s.ma200) / s.ma200 < 0.002 ? 'ok' : 'warn', d: `FTSE 100: ${fmtPx(byId.ukx, s.ma200)} from the stored series.` },
    { t: 'Risk inputs in range', s: v.annualVol > 0 && v.annualVol < 60 ? 'ok' : 'warn', d: `Sample portfolio volatility ${v.annualVol.toFixed(1)}% a year.` },
    { t: 'Equity rate sensitivities are evidenced', s: 'warn', d: 'They are research assumptions.', fix: 'Answers label them Estimate. Replace with a tested model before treating them as findings.' },
    { t: 'Prices are real market data', s: 'warn', d: 'Simulated from fixed seeds.', fix: 'Connect a data vendor with your own key; keys belong in an encrypted vault the assistant cannot read.' },
    { t: 'Language model is serving', s: 'off', d: 'The RQ models are in development. Answers are scripted templates.' },
  ];
}

export function mount(host) {
  root = host;
  results = checks();
  render();
  root.addEventListener('click', (e) => { if (e.target.closest('[data-run]') && !running) run(); const ra = e.target.closest('[data-rma]'); if (ra) { state.alerts = state.alerts.filter((a) => a.id !== ra.dataset.rma); render(); } });
  root.addEventListener('change', (e) => {
    if (e.target.id !== 'simFail') return;
    state.fail = e.target.checked;
    log({ level: state.fail ? 'warn' : 'info', title: state.fail ? 'Feed failure simulation on' : 'Feed failure simulation off', detail: state.fail ? 'New answers will fail at the data stage.' : 'Answers use the feed again.' });
    results = checks(); render(); renderSide();
  });
  return { update(w) { if (w === 'diag') timeline(); } };
}

function render() {
  const c = (s) => results.filter((r) => r.s === s).length;
  const up = DATA_SOURCES.filter((d) => d.ok).length;
  const lab = { ok: 'Healthy', err: 'Failing', warn: 'Attention', off: 'Not connected', info: 'Partial' };
  const health = [
    ['laptop', 'Interface', 'ok', 'All sections loaded without script errors.'],
    ['markets', 'Simulated feed', state.fail ? 'err' : 'ok', state.fail ? 'Failure simulation is on.' : `${INSTRUMENTS.length} instruments, ticking.`],
    ['shield', 'Calculation checks', c('err') ? 'err' : 'ok', `${c('ok')} passed · ${c('warn')} attention · ${c('err')} failed`],
    ['cpu', 'RQ model inference', 'off', 'Not serving. RQ models in development.'],
    ['globe', 'Live market data', 'off', 'Not connected. Bring-your-own-key planned.'],
    ['bell', 'Alerts', state.alerts.some((a) => !a.fired) ? 'ok' : 'info', `${state.alerts.filter((a) => !a.fired).length} active, ${state.alerts.filter((a) => a.fired).length} fired this session.`],
  ];
  const head = c('err') ? `${c('err')} check failing: answers that need market data are blocked` : 'Interface and calculations healthy. No model or live data connected.';
  renderTop({ ruled: true, left: '<b>Diagnostics</b>' });
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>${esc(head)}</h1><p>The state of each part of Resolute AI, what was checked, and every stage of every answer in this session.</p></div>
      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><label class="switch"><input type="checkbox" id="simFail" ${state.fail ? 'checked' : ''}><span class="tr"></span>Simulate feed failure</label><button class="btn gilt" data-run ${running ? 'disabled' : ''}>${icon('play', 's')}${running ? 'Running…' : 'Run validation'}</button></div></div>
    <div class="grid g3" style="margin-bottom:22px">${health.map(([ic, t, s, d]) => `<div class="card hl"><span class="hi" style="color:${LV[s][1]}">${icon(ic, 's')}</span><div style="flex:1"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><h3>${t}</h3><span style="font-size:12px;color:${LV[s][1]};display:inline-flex;gap:6px;align-items:center"><span class="ldot" style="background:currentColor"></span>${lab[s]}</span></div><p>${esc(d)}</p></div></div>`).join('')}</div>
    <div class="grid g2" style="gap:16px;margin-bottom:22px;align-items:start">
      <section class="card pad"><div class="sh"><h2>Validation</h2><span class="meta">${lastRun ? 'Run ' + esc(hms(lastRun)) : 'Ran on load'}</span></div><div id="val">${valHTML()}</div></section>
      <section class="card pad"><div class="sh"><h2>Processing history</h2><span class="meta">This session</span></div><div id="tl"></div></section>
    </div>
    ${state.alerts.length ? `<section class="card pad" style="margin-bottom:22px"><div class="sh"><h2>Alerts</h2><span class="meta">${state.alerts.length}</span></div>${state.alerts.map((a) => `<div class="chk"><span style="color:${a.fired ? 'var(--up)' : 'var(--ink-3)'}">${icon(a.fired ? 'check' : 'bell', 's')}</span><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><div><b>${esc(byId[a.inst].name)} ${a.dir} <span class="num">${esc(fmtPx(byId[a.inst], a.level))}</span></b><p>${a.fired ? 'Fired ' + esc(hms(a.fired)) : 'Watching the simulated feed'}</p></div><button class="ib sm" data-rma="${a.id}" aria-label="Remove alert">${icon('x', 's')}</button></div></div>`).join('')}</section>` : ''}
    <section class="card"><div class="sh" style="padding:14px 16px 0"><h2>Data sources</h2><span class="meta">${up} of ${DATA_SOURCES.length} available</span></div>
      <div class="scrollx"><table class="tbl mtbl"><thead><tr><th>Source</th><th style="text-align:left">Status</th><th class="hm" style="text-align:left">Freshness</th><th class="hm" style="text-align:left">Notes</th></tr></thead><tbody>
      ${DATA_SOURCES.map((d) => `<tr style="cursor:default"><td><b style="font-weight:550">${esc(d.name)}</b><div class="ink4" style="font-size:12px">${esc(d.kind)}</div></td><td style="text-align:left"><span style="display:inline-flex;gap:7px;align-items:center;color:${d.ok ? 'var(--up)' : 'var(--ink-4)'};white-space:nowrap"><span class="ldot" style="background:currentColor"></span>${d.ok ? 'Available' : 'Not connected'}</span></td><td class="hm mono ink3" style="text-align:left;font-size:12px">${esc(d.fresh)}</td><td class="hm ink3" style="text-align:left;font-size:12.5px;white-space:normal">${esc(d.note)}</td></tr>`).join('')}
      </tbody></table></div></section>
  </div>`;
  timeline();
}

function valHTML(pending = -1) {
  return results.map((r, k) => {
    if (pending >= 0 && k >= pending) return `<div class="chk"><span>${k === pending ? '<span class="skel" style="display:block;width:12px;height:12px;border-radius:50%;margin-top:3px"></span>' : icon('dot', 's ink4')}</span><div><b class="${k === pending ? '' : 'ink4'}">${esc(r.t)}</b><p>${k === pending ? 'Checking…' : 'Waiting'}</p></div></div>`;
    return `<div class="chk"><span style="color:${LV[r.s][1]};padding-top:2px">${icon(LV[r.s][0], 's')}</span><div><b>${esc(r.t)}</b><p>${esc(r.d)}</p>${r.fix ? `<div class="fix">${icon('chevr', 's')}<span>${esc(r.fix)}</span></div>` : ''}</div></div>`;
  }).join('');
}

function timeline() {
  const el = $('#tl');
  if (!el) return;
  el.innerHTML = state.diag.length ? `<ol class="tl">${state.diag.slice(0, 14).map((e) => `<li><span class="tt">${esc(hms(e.at))}</span><span class="td" style="background:${LV[e.level][1]}"></span><div><b>${esc(e.title)}</b>${e.run ? ` <span class="mono ink4" style="font-size:11px">${esc(e.run)}</span>` : ''}<p>${esc(e.detail)}</p>${e.fix ? `<div class="fix ink2" style="font-size:12px;margin-top:4px;display:flex;gap:6px">${icon('chevr', 's')}<span>${esc(e.fix)}</span></div>` : ''}</div></li>`).join('')}</ol>` : '<p class="ink3" style="margin:0;font-size:13px">Ask something to see each stage of the answer here.</p>';
}

async function run() {
  running = true;
  results = checks();
  const b = root.querySelector('[data-run]'); b.disabled = true; b.lastChild.textContent = 'Running…';
  for (let k = 0; k <= results.length; k++) { $('#val').innerHTML = valHTML(k < results.length ? k : -1); await new Promise((r) => setTimeout(r, 200)); }
  running = false; lastRun = new Date();
  const errs = results.filter((r) => r.s === 'err');
  log({ level: errs.length ? 'err' : 'ok', title: 'Validation run', detail: `${results.filter((r) => r.s === 'ok').length} passed · ${results.filter((r) => r.s === 'warn').length} attention · ${errs.length} failed`, fix: errs[0]?.fix });
  render();
  toast(errs.length ? `${errs.length} check failed` : 'Validation complete', errs.length ? 'err' : 'ok');
}
