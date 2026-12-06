// Agents: pick who answers, read how each works, and create your own.
import { $, $$, esc, icon, bars, toast } from '../lib/dom.js';
import { state, allAgents, saveAgents, saveComposer, uid } from '../state.js';
import { AGENTS, AGENT_COLOURS, EFFORT, effortById, FOCUS, READS } from '../services/sample-data.js';
import { readable } from '../ui/trust.js';
import { agentTile, refreshBars } from '../ui/composer.js';
import { renderTop } from '../ui/shell.js';

let root, openDetail = null;

export function mount(host) {
  root = host;
  render();
  root.addEventListener('click', onClick);
  return {};
}

const card = (a) => {
  const e = effortById(a.effort);
  const active = state.composer.agent === a.id;
  return `<div class="agc" role="button" tabindex="0" data-pick="${a.id}" aria-pressed="${active}" aria-label="Answer as ${esc(a.name)}">
    <div class="ah2">${agentTile(a, 'agt lg')}<b>${esc(a.name)}</b></div>
    ${active ? `<span class="tag gilt act">Active</span>` : ''}
    <p>${esc(a.desc)}</p>
    ${openDetail === a.id ? `<div style="display:grid;gap:8px;font-size:12.5px;color:var(--ink-3)"><div class="fchips">${(a.focus || []).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>${a.instructions ? `<div style="white-space:pre-wrap;color:var(--ink-2);max-height:140px;overflow:auto;border-left:1px solid var(--line-2);padding-left:10px">${esc(a.instructions)}</div>` : '<div>Built-in method: verdict first, figures computed and checked, sources cited.</div>'}</div>` : ''}
    <div class="ft"><span class="ink2">${bars(e.bars)}</span>${esc(e.label)}<span class="tag" style="height:18px">Thinking</span><button class="btn ghost sm" style="margin-left:auto" data-detail="${a.id}" aria-expanded="${openDetail === a.id}">${icon('eye', 's')}Details</button>${a.custom ? `<button class="ib sm" data-del="${a.id}" aria-label="Delete ${esc(a.name)}">${icon('trash', 's')}</button>` : ''}</div>
  </div>`;
};

function render() {
  renderTop({ ruled: true, left: '<b>Agents</b>', right: `<button class="btn sm" data-create>${icon('plus', 's')}Create agent</button><a class="btn sm gilt hide-m" href="#home">${icon('chats', 's')}New research</a>` });
  $('#top').onclick = (e) => { if (e.target.closest('[data-create]')) createModal(); };
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>Agents</h1><p>Choose who answers, or build your own. Every agent works from the same data, cites its sources and checks its figures; each brings its own method and answer format.</p></div></div>
    <div class="sh"><h2>Built-in agents</h2><span class="meta">${AGENTS.length}</span></div>
    <div class="ag-grid" style="margin-bottom:30px">${AGENTS.map(card).join('')}</div>
    <div class="sh"><h2>Your agents</h2><span class="meta">${state.userAgents.length}/20</span></div>
    <div class="ag-grid">${state.userAgents.map(card).join('')}
      <button class="agc new" data-create><span class="plus">${icon('plus')}</span><b style="font-size:14px;color:var(--ink)">Create an agent</b><p style="flex:none">Give it a role, a focus and an answer format. Describe it and let Resolute AI draft it.</p></button></div>
  </div>`;
}

function onClick(e) {
  if (e.target.closest('[data-create]')) { createModal(); return; }
  const d = e.target.closest('[data-detail]');
  if (d) { e.stopPropagation(); openDetail = openDetail === d.dataset.detail ? null : d.dataset.detail; render(); $(`[data-detail="${d.dataset.detail}"]`)?.focus(); return; }
  const del = e.target.closest('[data-del]');
  if (del) {
    e.stopPropagation();
    state.userAgents = state.userAgents.filter((a) => a.id !== del.dataset.del);
    if (state.composer.agent === del.dataset.del) state.composer.agent = 'rq';
    saveAgents(); saveComposer(); render(); toast('Agent deleted');
    return;
  }
  const p = e.target.closest('[data-pick]');
  if (p) pick(p.dataset.pick);
}
function pick(id) {
  const a = allAgents().find((x) => x.id === id);
  state.composer.agent = id; state.composer.effort = a.effort;
  if (a.reads) READS.forEach((r) => { state.composer.reads[r.id] = a.reads.includes(r.id); });
  saveComposer(); refreshBars(); render();
  toast(`${a.name} answers new messages · ${effortById(a.effort).label} effort`);
}
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.agc[data-pick]')) { e.preventDefault(); pick(e.target.dataset.pick); } });

// ---------- Create agent ----------
function draft(desc) {
  const d = desc.toLowerCase();
  const focus = new Set();
  const map = [[/dividend|yield|income/, ['Equities', 'Filings and forensics']], [/crypto|bitcoin|token/, ['Crypto']], [/macro|rate|inflation|bank|gilt|bond/, ['Macro and rates']], [/risk|drawdown|hedge/, ['Portfolio and risk']], [/chart|technical|momentum|trend/, ['Technicals and trading']], [/quant|factor|backtest|statistic/, ['Quant and backtesting']], [/news|sentiment/, ['News and sentiment']], [/filing|account|cash.?flow|balance sheet|forensic/, ['Filings and forensics']], [/equit|stock|share|mid-cap|large cap|company/, ['Equities']]];
  map.forEach(([re, f]) => { if (re.test(d)) f.forEach((x) => focus.add(x)); });
  if (!focus.size) focus.add('Equities');
  const name = /dividend/.test(d) ? 'Dividend Hunter' : /crypto|bitcoin/.test(d) ? 'Crypto Desk' : /macro|rate/.test(d) ? 'Rates Watcher' : /risk/.test(d) ? 'Downside Guard' : /technical|chart/.test(d) ? 'Chart Reader' : desc.split(/\s+/).filter((w) => w.length > 3).slice(0, 2).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') + ' Analyst';
  const short = (desc[0].toUpperCase() + desc.slice(1).replace(/\.$/, '') + '.').slice(0, 140);
  const instructions = `You are ${desc.replace(/^(an?|the)\s+/i, 'a ').replace(/\.$/, '')}.\n\nHow you work:\n1. State the question you are answering and the data you will use.\n2. Compute every figure from the data and show the working.\n3. Flag anything that rests on assumption rather than evidence.\n\nAnswer format: verdict first, then a short table of the key figures, then the risks to the view.`;
  return { name, short, instructions, focus: [...focus] };
}

function createModal() {
  const prev = document.activeElement;
  const f = { desc: '', name: '', from: 'rq', short: '', instructions: '', focus: new Set(['Equities']), style: 'balanced', effort: 'medium', think: true, colour: 3, reads: new Set(['book', 'risk', 'models', 'filings', 'macro']) };
  const layer = $('#layer');
  const paint = () => {
    layer.innerHTML = `<div class="modal-wrap" data-wrap><form class="modal" role="dialog" aria-modal="true" aria-labelledby="caT" novalidate>
      <div class="modal-h"><h2 id="caT">Create an agent</h2><button type="button" class="ib sm" data-x aria-label="Close">${icon('x', 's')}</button></div>
      <div class="modal-b">
        <div class="draft"><div class="lbl">Describe the agent you want</div><div class="hint">Resolute AI drafts the instructions, focus and settings for you to review.</div>
          <div class="draft-row"><input class="input" id="caDesc" placeholder="A UK dividend analyst who checks payout cover and debt" value="${esc(f.desc)}"><button type="button" class="btn" data-draft>${icon('wand', 's')}Draft</button></div></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><label for="caName">Name</label><input class="input" id="caName" maxlength="40" value="${esc(f.name)}" placeholder="Dividend Hunter" required></div>
          <div class="field"><label for="caFrom">Start from</label><select class="select" id="caFrom">${AGENTS.map((a) => `<option value="${a.id}" ${a.id === f.from ? 'selected' : ''}>${esc(a.name)} method</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="caShort">Short description</label><input class="input" id="caShort" maxlength="140" value="${esc(f.short)}" placeholder="Finds dependable dividend payers and checks the payout is safe."></div>
        <div class="field"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><label for="caIns">Instructions</label><button type="button" class="btn ghost sm" data-improve>${icon('wand', 's')}Improve</button></div>
          <textarea class="textarea" id="caIns" maxlength="6000" placeholder="Describe the role, what to look at, how to judge it and how to present answers.">${esc(f.instructions)}</textarea>
          <span class="hint"><span class="mono" id="caCount">${f.instructions.length}/6000</span> · Every agent already uses the same data, cites sources and checks its figures.</span></div>
        <div class="field"><span class="lbl">Focus areas</span><div class="fchips">${FOCUS.map((x) => `<button type="button" class="fchip" data-focus="${esc(x)}" aria-pressed="${f.focus.has(x)}">${esc(x)}</button>`).join('')}</div></div>
        <div class="field"><span class="lbl">May read</span><div class="fchips">${READS.map((r) => `<button type="button" class="fchip" data-read="${r.id}" aria-pressed="${f.reads.has(r.id)}" ${readable(r.id) ? '' : 'disabled title="Not in the cloud edition"'}>${esc(r.label)}</button>`).join('')}</div><span class="hint">The policy gate refuses any tool whose source this desk may not read.</span></div>
        <div class="grid g2" style="gap:14px">
          <div class="field"><span class="lbl">Answer style</span><div class="seg" role="radiogroup">${[['concise', 'Concise'], ['balanced', 'Balanced'], ['detailed', 'Detailed']].map(([k, l]) => `<button type="button" role="radio" data-style="${k}" aria-checked="${f.style === k}">${l}</button>`).join('')}</div><span class="hint">${{ concise: 'Bottom line and the key figures.', balanced: 'Bottom line, key data, reasoning and risks.', detailed: 'Full working, scenarios and every caveat.' }[f.style]}</span></div>
          <div class="field"><span class="lbl">Default effort</span><div class="seg" role="radiogroup" style="flex-wrap:wrap">${EFFORT.map((e) => `<button type="button" role="radio" data-eff="${e.id}" aria-checked="${f.effort === e.id}">${bars(e.bars)}${e.label}</button>`).join('')}</div><span class="hint">${esc(effortById(f.effort).desc)}</span></div>
        </div>
        <label class="switch"><input type="checkbox" id="caThink" ${f.think ? 'checked' : ''}><span class="tr"></span>Extended thinking by default</label>
        <div class="field"><span class="lbl">Colour</span><div class="swatches" role="radiogroup">${AGENT_COLOURS.map((c, k) => `<button type="button" class="swatch" role="radio" data-col="${k}" aria-checked="${f.colour === k}" style="color:${c};border-color:${c}55" aria-label="Colour ${k + 1}">${esc((f.name || 'Ag').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'AG')}</button>`).join('')}</div></div>
        <div id="caErr" role="alert"></div>
      </div>
      <div class="modal-f"><span class="hint" style="margin-right:auto">Saved in this browser only.</span><button type="button" class="btn ghost" data-x>Cancel</button><button type="submit" class="btn gilt">${icon('check', 's')}Create agent</button></div>
    </form></div>`;
  };
  const read = () => {
    f.desc = $('#caDesc').value; f.name = $('#caName').value; f.from = $('#caFrom').value; f.short = $('#caShort').value; f.instructions = $('#caIns').value; f.think = $('#caThink').checked;
  };
  const close = () => { layer.innerHTML = ''; prev?.focus?.(); };
  paint();
  $('#caDesc').focus();
  layer.onclick = (e) => {
    if (e.target.matches('[data-wrap]')) { close(); return; }
    const t = e.target.closest('button');
    if (!t) return;
    read();
    if (t.matches('[data-x]')) { close(); return; }
    if (t.matches('[data-draft]')) {
      if (f.desc.trim().length < 8) { toast('Describe the agent in a few words first', 'err'); $('#caDesc').focus(); return; }
      const d = draft(f.desc.trim());
      Object.assign(f, { name: d.name, short: d.short, instructions: d.instructions, focus: new Set(d.focus) });
      paint(); $('#caName').focus(); toast('Draft ready. Review it before creating.'); return;
    }
    if (t.matches('[data-improve]')) {
      if (!/answer format/i.test(f.instructions)) f.instructions = (f.instructions.trim() + '\n\nAnswer format: verdict first, then the key figures with their working, then what would change the view.').trim();
      if (!/assumption/i.test(f.instructions)) f.instructions += '\nLabel anything that rests on assumption rather than evidence.';
      paint(); $('#caIns').focus(); return;
    }
    if (t.dataset.read) { f.reads.has(t.dataset.read) ? f.reads.delete(t.dataset.read) : f.reads.add(t.dataset.read); t.setAttribute('aria-pressed', String(f.reads.has(t.dataset.read))); return; }
    if (t.dataset.focus) { f.focus.has(t.dataset.focus) ? f.focus.delete(t.dataset.focus) : f.focus.add(t.dataset.focus); t.setAttribute('aria-pressed', String(f.focus.has(t.dataset.focus))); return; }
    if (t.dataset.style) { f.style = t.dataset.style; paint(); $(`[data-style="${f.style}"]`).focus(); return; }
    if (t.dataset.eff) { f.effort = t.dataset.eff; paint(); $(`[data-eff="${f.effort}"]`).focus(); return; }
    if (t.dataset.col) { f.colour = +t.dataset.col; $$('[data-col]').forEach((x) => x.setAttribute('aria-checked', String(x === t))); }
  };
  layer.oninput = (e) => { if (e.target.id === 'caIns') $('#caCount').textContent = `${e.target.value.length}/6000`; };
  layer.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  layer.onsubmit = (e) => {
    e.preventDefault();
    read();
    const errs = [];
    if (!f.name.trim()) errs.push('Give the agent a name.');
    if (f.instructions.trim().length < 20) errs.push('Write at least a sentence of instructions, or use Draft.');
    if (state.userAgents.length >= 20) errs.push('You have 20 agents; delete one first.');
    if (errs.length) { $('#caErr').innerHTML = `<div class="callout err">${icon('alert', 's')}<div><strong>Check the form</strong>${errs.map(esc).join(' ')}</div></div>`; return; }
    const a = { reads: [...f.reads], id: uid('ag'), custom: true, name: f.name.trim(), short: f.name.trim().replace(/[^A-Za-z ]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'AG', colour: f.colour, effort: f.effort, desc: f.short.trim() || 'Custom agent.', instructions: f.instructions.trim(), focus: [...f.focus], style: f.style, think: f.think, from: f.from };
    state.userAgents.push(a);
    state.composer.agent = a.id; state.composer.effort = a.effort; state.composer.think = a.think;
    saveAgents(); saveComposer(); close(); render(); refreshBars();
    toast(`${a.name} created and answers new messages`);
  };
}
