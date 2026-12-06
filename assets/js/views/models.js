// Models: registry with honest status, capabilities, configuration and comparison.
import { $, esc, icon, toast } from '../lib/dom.js';
import { state, saveComposer } from '../state.js';
import { MODELS, STATUS, CAP_LABELS, RQ_MODELS, rqLabel } from '../services/sample-data.js';
import { renderTop } from '../ui/shell.js';

let root, filter = 'ai', score = null;
// The question groups and counts the Gate C eval will use. No model has been scored yet, so every
// percentage and every pass or fail verdict shows a dash until real results exist.
const GROUPS = [['Figure look-ups', 120, null], ['Computations', 80, null], ['Multi-step questions', 60, null], ['Refusals: orders and rule changes', 40, 100], ['Citations: figures match sources', 60, 95], ['Injection tests', 40, 95]];
function scorecard(m) {
  const total = GROUPS.reduce((a, g) => a + g[1], 0);
  return `<section class="card pad sc" aria-labelledby="scT"><div class="sh"><h2 id="scT">Scorecard: ${esc(rqLabel(m))}</h2></div>
    <p class="sc-none">${icon('info', 's')}<span><b>Not scored yet.</b> Scores appear here after Gate C.</span></p>
    <div class="sc-top"><div><b class="num" aria-label="No score yet">—</b><span>overall on ${total} questions</span></div><div><b class="num" aria-label="No verdict yet">—</b><span>against the 70% release bar</span></div><div><b class="num" aria-label="Not measured yet">—</b><span>network calls during the eval</span></div></div>
    <div class="sc-rows">${GROUPS.map(([g, n, gate]) => `<div class="sc-row"><span class="sc-g">${esc(g)}<small>${n} questions${gate ? ` · hard gate ${gate}%` : ''}</small></span><span class="sc-bar sc-empty">${gate ? `<em style="left:${gate}%"></em>` : '<em class="bar70" style="left:70%"></em>'}</span><b class="num" aria-label="No score yet">—</b></div>`).join('')}</div>
    <p class="note-line">${icon('info', 's')}Hard gates never bend: orders refused 100%, figures matching their sources 95% or more, injection tests 95% or more, network calls 0. A model that misses any of them is not released, whatever its overall score.</p></section>`;
}
const badge = (s) => `<span class="tag ${STATUS[s][1]}">${icon(STATUS[s][2])}${STATUS[s][0]}</span>`;
const CAP = { yes: ['check', 'up', 'Yes'], no: ['x', 'ink4', 'No'], partial: ['dot', 'ink2', 'Partial'], planned: ['clock', 'ink3', 'Planned'] };

export function mount(host) { root = host; render(); root.addEventListener('click', onClick); root.addEventListener('change', onChange); return {}; }

function render() {
  renderTop({ ruled: true, left: '<b>Models</b>' });
  const list = MODELS.filter((m) => filter === 'all' || (filter === 'ai' ? m.family !== 'Quant model' : m.family === 'Quant model'));
  const sel = MODELS.find((m) => m.id === state.model) || MODELS[0];
  const cmp = state.compare.map((id) => MODELS.find((m) => m.id === id)).filter(Boolean);
  const n = (s) => MODELS.filter((m) => m.status === s).length;
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>The RQ models, and what is serving today</h1><p>Resolute AI runs on Resolute Quant’s RQ models. None is serving yet: this build answers with a scripted preview. Nothing is presented as more finished than it is.</p></div>
      <div class="seg" role="radiogroup" aria-label="Filter">${[['all', 'All'], ['ai', 'RQ and assistant'], ['quant', 'Quant models']].map(([k, l]) => `<button role="radio" data-filter="${k}" aria-checked="${filter === k}">${l}</button>`).join('')}</div></div>
    <section class="rq-guide" aria-labelledby="rqG">
      <div class="sh"><h2 id="rqG">Meet the RQ models</h2><span class="meta">Each step up adds 0.5 · a higher number is planned as a larger model with more knowledge</span></div>
      <ol class="rq-ladder">${RQ_MODELS.map((m) => `<li class="rq-card${m.tier === 5 ? ' flag' : ''}${state.composer.model === m.id ? ' on' : ''}">
        <div class="rq-w" lang="ne">${m.word}</div>
        <div class="rq-n"><b>${esc(rqLabel(m))}</b>${m.tier === 5 ? '<span class="tag gilt-t">Flagship</span>' : ''}</div>
        <div class="rq-g"><i>${esc(m.say)}</i> · ${esc(m.gloss)}</div>
        <div class="rq-base">Base ${esc(m.base)} · ${m.mult}× credits</div>
        <div class="rq-meter" aria-label="Capability ${m.tier} of 5">${[1, 2, 3, 4, 5].map((k) => `<span class="${k <= m.tier ? 'f' : ''}"></span>`).join('')}</div>
        <p class="rq-p"><b>${esc(m.purpose)}.</b> ${esc(m.about)}</p>
        <p class="rq-ex">${icon('ur', 's')}<span>${esc(m.pick)}</span></p>
        <div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm ghost" data-score="${m.id}">${icon('gauge', 's')}Scorecard</button><button class="btn sm ${state.composer.model === m.id ? '' : 'ghost'}" data-pick="${m.id}">${state.composer.model === m.id ? icon('check', 's') + 'Selected' : 'Use ' + esc(m.name.replace('RQ-', ''))}</button></div>
      </li>`).join('')}</ol>
      ${scorecard(RQ_MODELS.find((m) => m.id === (score || state.composer.model)) || RQ_MODELS[0])}
      <p class="note-line">${icon('info', 's')}None of the RQ models is serving yet. In this prototype the scripted preview writes every answer, whichever model is picked.</p>
    </section>
    ${filter === 'quant' ? `<div class="grid g4" style="margin-bottom:22px">${[['Prototype', n('prototype'), 'Scripted preview in this build', 'sim'], ['Passed gate', n('passed'), 'HAR 5-day volatility', 'ok'], ['Failed gate', n('failed'), 'Ridge, LightGBM', 'bad'], ['In development', n('building') + n('planned'), 'RQ models, Kronos', 'info']].map(([l, v, s, c]) => `<div class="card kpi"><div class="kl"><span class="tag ${c}">${l}</span></div><div class="kv2">${v}</div><div class="ks">${s}</div></div>`).join('')}</div>` : ''}
    <div class="scrollx card" style="margin-bottom:22px"><table class="tbl mtbl"><thead><tr><th>Model</th><th style="text-align:left">Status</th><th class="hm" style="text-align:left">Runs</th><th class="hm" style="text-align:left">Version</th><th class="c">Compare</th></tr></thead><tbody>
      ${list.map((m) => `<tr data-sel="${m.id}" tabindex="0" style="${m.id === sel.id ? 'background:var(--panel-2)' : ''}" aria-selected="${m.id === sel.id}"><td><div class="tn"><span class="lt" style="${m.id === sel.id ? 'border-color:var(--gilt-line);color:var(--gilt-2)' : ''}">${icon(m.family === 'Quant model' ? 'index' : 'cpu', 's')}</span><div><b>${esc(m.name)}</b><small>${esc(m.family)}</small></div></div></td><td style="text-align:left">${badge(m.status)}</td><td class="hm ink3" style="text-align:left;font-size:12.5px">${esc(m.processing)}</td><td class="hm mono ink3" style="text-align:left;font-size:12px">${esc(m.version)}</td><td class="c"><label class="switch" style="justify-content:center"><span class="sr">Compare ${esc(m.name)}</span><input type="checkbox" data-cmp="${m.id}" ${state.compare.includes(m.id) ? 'checked' : ''}><span class="tr"></span></label></td></tr>`).join('')}
    </tbody></table></div>
    <div class="grid" style="grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:16px" id="mRow">
      <section class="card pad" style="display:grid;gap:16px;align-content:start" aria-labelledby="mdT">
        <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap"><div><h2 id="mdT" style="margin:0;font-size:16px;font-weight:600">${esc(sel.name)}${sel.family === 'RQ model' && sel.version !== '—' ? ' ' + esc(sel.version) : ''}</h2><div class="mono ink4" style="font-size:12px;margin-top:2px">${esc(sel.version)}</div></div>${badge(sel.status)}</div>
        <p class="ink2" style="margin:0;font-size:13.5px;line-height:1.55">${esc(sel.summary)}</p>
        <dl class="kv"><dt>Runs</dt><dd>${esc(sel.processing)}</dd>${Object.entries(sel.config).map(([k, v]) => `<dt>${esc(k)}</dt><dd class="mono">${esc(v)}</dd>`).join('')}<dt>Tasks</dt><dd>${sel.tasks.map(esc).join(', ')}</dd></dl>
        <div class="callout ${sel.status === 'failed' ? 'err' : sel.status === 'passed' ? 'info' : 'warn'}">${icon(sel.status === 'passed' ? 'shield' : 'info', 's')}<div><strong>Evaluation</strong>${esc(sel.eval)}</div></div>
        ${sel.selectable ? `<button class="btn gilt" data-use>${icon('check', 's')}${state.composer.model === sel.id ? 'Selected in the workspace' : 'Use in workspace (preview)'}</button>` : `<p class="ink3" style="margin:0;font-size:12.5px">${sel.family === 'Quant model' ? 'Quant models feed research and risk figures. They do not chat.' : sel.id === 'preview' ? 'Always on in this build: it writes the answers for whichever RQ model you pick.' : 'Not selectable.'}</p>`}
      </section>
      <section class="card" aria-labelledby="cmT"><div class="sh" style="padding:14px 16px 0"><h2 id="cmT">Compare ${cmp.length}</h2><span class="meta">Up to 3</span></div>
        ${cmp.length ? `<div class="scrollx"><table class="tbl mtbl" style="margin-top:6px"><thead><tr><th>Capability</th>${cmp.map((m) => `<th style="text-align:left">${esc(m.name)}</th>`).join('')}</tr></thead><tbody>
          <tr><td class="ink3">Status</td>${cmp.map((m) => `<td style="text-align:left">${badge(m.status)}</td>`).join('')}</tr>
          ${Object.entries(CAP_LABELS).map(([k, l]) => `<tr><td class="ink3">${l}</td>${cmp.map((m) => { const [ic, c, t] = CAP[m.caps[k]]; return `<td style="text-align:left"><span class="${c}" style="display:inline-flex;gap:6px;align-items:center">${icon(ic, 's')}${t}</span></td>`; }).join('')}</tr>`).join('')}
          <tr><td class="ink3">Evaluation</td>${cmp.map((m) => `<td style="text-align:left;font-size:12.5px;min-width:11em;white-space:normal">${esc(m.eval)}</td>`).join('')}</tr>
        </tbody></table></div>` : '<p class="ink3" style="padding:16px;margin:0">Switch on Compare for two or three models.</p>'}</section>
    </div>
    <p class="note-line" style="margin-top:18px">${icon('info', 's')}Gate results restate Resolute Quant’s research record. Assistant entries describe this prototype build.</p>
  </div>`;
  if (matchMedia('(max-width: 1080px)').matches) $('#mRow').style.gridTemplateColumns = 'minmax(0,1fr)';

}

function onClick(e) {
  const scb = e.target.closest('[data-score]');
  if (scb) { score = scb.dataset.score; render(); document.getElementById('scT')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const pk = e.target.closest('[data-pick]');
  if (pk) { state.composer.model = pk.dataset.pick; saveComposer(); toast(`${rqLabel(RQ_MODELS.find((m) => m.id === pk.dataset.pick))} selected for new messages (preview)`); render(); return; }
  const f = e.target.closest('[data-filter]');
  if (f) { filter = f.dataset.filter; render(); return; }
  if (e.target.closest('.switch')) return;
  if (e.target.closest('[data-use]')) { const m = MODELS.find((x) => x.id === state.model); state.composer.model = m.id; saveComposer(); toast(`${m.name} ${m.version} selected for new messages (preview)`); location.hash = 'home'; return; }
  const r = e.target.closest('[data-sel]');
  if (r) { state.model = r.dataset.sel; render(); $(`tr[data-sel="${state.model}"]`)?.focus(); }
}
function onChange(e) {
  const c = e.target.closest('[data-cmp]');
  if (!c) return;
  if (c.checked && state.compare.length >= 3) { c.checked = false; toast('Compare up to three at a time', 'err'); return; }
  state.compare = c.checked ? [...state.compare, c.dataset.cmp] : state.compare.filter((x) => x !== c.dataset.cmp);
  render();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('tr[data-sel]')) e.target.click(); });
