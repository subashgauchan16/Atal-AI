// Prompt composer shared by Home, chats, Markets and instrument pages.
// Controls: attach, agent, reasoning effort, risk profile, memory and sources, $ticker picker.
import { $, $$, esc, icon, bars, menu, closeMenu, toast } from '../lib/dom.js';
import { state, allAgents, agentById, saveComposer } from '../state.js';
import { EFFORT, effortById, RISK_PROFILES, AGENT_COLOURS, RQ_MODELS, rqById, rqLabel, READS } from '../services/sample-data.js';
import { readable, readsOn } from './trust.js';
import { settings } from '../services/account.js';
import { creditsFor } from '../services/usage.js';
import { t } from '../services/plugins.js';
import { find, INSTRUMENTS, fmtPx, quote } from '../services/market.js';
import { openModelPicker } from './picker.js';
import { avatarHTML } from './avatars.js';

export const agentTile = (a, cls = 'agt') => `<span class="${cls}" style="color:${AGENT_COLOURS[a.colour % AGENT_COLOURS.length]};border-color:${AGENT_COLOURS[a.colour % AGENT_COLOURS.length]}33">${esc(a.short)}</span>`;

export function composerHTML({ key, placeholder = 'Ask about markets, a ticker, macro or your portfolio…', slim = false, ctx = null }) {
  if (slim) {
    return `<form class="cmp slim" data-cmp="${key}" novalidate><div class="cmp-row">
      <label class="sr" for="p-${key}">Ask Resolute AI</label>
      <textarea id="p-${key}" rows="1" placeholder="${esc(placeholder)}"></textarea>
      ${ctx ? `<span class="cmp-ctx">${icon('markets', 's')}${esc(ctx)}</span>` : ''}
      <button type="submit" class="send" data-send aria-label="Send">${icon('right', 's')}</button></div></form>`;
  }
  return `<form class="cmp" data-cmp="${key}" novalidate>
    <div class="cmp-atts" data-atts></div>
    <label class="sr" for="p-${key}">Ask Resolute AI</label>
    <textarea id="p-${key}" rows="1" placeholder="${esc(t(placeholder))}">${esc(state.composer.draft)}</textarea>
    <div class="cmp-bar" data-bar></div>
    <input type="file" data-file accept=".pdf,.docx,.xlsx,.csv,.txt,.md" multiple hidden>
  </form>`;
}

function barHTML() {
  const c = state.composer;
  const a = agentById(c.agent);
  const e = effortById(c.effort);
  const rp = RISK_PROFILES.find((r) => r.id === c.risk);
  const busy = !!state.streaming;
  const md = rqById(c.model);
  return `<div class="cmp-ctl">
      <button type="button" class="ib sm" data-c="attach" aria-label="Attach a file" title="Attach PDF, Word, Excel, CSV or text, up to 1 MB">${icon('clip', 's')}</button>
      <button type="button" class="cc mdl" data-c="model" aria-haspopup="dialog" aria-label="Model ${esc(rqLabel(md))}. Change model">${avatarHTML(md.id, { size: 18 })}<span><span class="lab-m">RQ-</span>${esc(md.name.replace('RQ-', ''))} ${esc(md.version)}</span>${icon('chev', 'chev')}</button>
      <button type="button" class="cc" data-c="agent" aria-haspopup="menu" aria-label="Answer as ${esc(a.name)}"><span class="sw" style="background:${AGENT_COLOURS[a.colour % AGENT_COLOURS.length]}"></span><span class="lab-m">${esc(a.name)}</span>${icon('chev', 'chev')}</button>
      <button type="button" class="cc" data-c="effort" aria-haspopup="menu" aria-label="Reasoning effort ${esc(e.label)}${c.think ? ', extended thinking on' : ''}"><span class="ink2">${bars(e.bars)}</span><span class="lab-m">${esc(e.label)}</span>${c.think ? '<span class="think">THINK</span>' : ''}${icon('chev', 'chev')}</button>
      <button type="button" class="cc" data-c="risk" aria-haspopup="menu" aria-label="Risk profile ${esc(rp.label)}">${icon('shield', 's')}<span class="lab-m">${esc(rp.label)}</span>${icon('chev', 'chev')}</button>
      <button type="button" class="cc" data-c="reads" aria-haspopup="menu" aria-label="Sources: ${readsOn()} of ${READS.length}">${icon('db', 's')}<span class="lab-m">Sources</span><span class="mono">${readsOn()}/${READS.length}</span>${icon('chev', 'chev')}</button>
      <button type="button" class="ib sm" data-c="plus" aria-haspopup="menu" aria-label="Memory and files" title="Memory and files">${icon('plus', 's')}</button>
    </div>
    <button type="button" class="ib sm hide-m" data-c="mic" aria-label="Voice input (planned)" title="Voice input is planned">${icon('mic', 's')}</button>
    ${busy ? `<button type="button" class="send stop" data-c="stop" aria-label="Stop (Esc)">${icon('stop', 's')}</button>`
      : `<button type="submit" class="send" data-send aria-label="Send" ${c.draft.trim() ? '' : 'disabled'}>${icon('up', 's')}</button>`}`;
}

export function refreshBars() {
  $$('[data-bar]').forEach((b) => { b.innerHTML = barHTML(); });
  $$('[data-atts]').forEach((el) => { el.innerHTML = state.composer.attachments.map((f, k) => `<span class="att">${icon('file', 's')}${esc(f.name)}<span class="ink4 mono">${esc(f.size)}</span><button type="button" class="x" data-rm="${k}" aria-label="Remove ${esc(f.name)}">${icon('x', 's')}</button></span>`).join(''); });
}

function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 240) + 'px'; }

/** Wire a composer inside root. onSubmit(text, attachments). onStop() for the stop button. */
export function bindComposer(root, { key, onSubmit, onStop, prefix = '' }) {
  const form = root.querySelector(`[data-cmp="${key}"]`);
  if (!form) return;
  const ta = form.querySelector('textarea');
  const full = !form.classList.contains('slim');
  if (full) form.querySelector('[data-bar]').innerHTML = barHTML();
  if (full) refreshBars();
  grow(ta);
  let pop = null, picks = [], sel = 0;

  const send = () => {
    const text = ta.value.trim();
    if (!text || state.streaming) return;
    closeTick();
    const atts = full ? [...state.composer.attachments] : [];
    if (full) { state.composer.draft = ''; state.composer.attachments = []; }
    ta.value = '';
    grow(ta);
    onSubmit(prefix && !text.includes('$') ? `${text} ${prefix}` : text, atts);
  };

  ta.addEventListener('input', () => {
    grow(ta);
    if (full) {
      const had = !!state.composer.draft.trim();
      state.composer.draft = ta.value;
      if (had !== !!ta.value.trim()) refreshBars();
    } else form.querySelector('[data-send]').disabled = !ta.value.trim();
    tickCheck();
  });
  if (!full) form.querySelector('[data-send]').disabled = true;
  ta.addEventListener('keydown', (e) => {
    if (pop) {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % picks.length; drawTick(); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + picks.length) % picks.length; drawTick(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertTick(picks[sel]); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeTick(); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
  });
  ta.addEventListener('blur', () => setTimeout(closeTick, 150));
  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });

  // $ticker picker
  function tickCheck() {
    const before = ta.value.slice(0, ta.selectionStart);
    const m = before.match(/\$([A-Za-z0-9.=^\-/]*)$/);
    if (!m) { closeTick(); return; }
    picks = m[1] ? find(m[1], 6) : ['ukx', 'gc', 'btc', 'azn', 'gbpusd', 'uk10y'].map((id) => INSTRUMENTS.find((i) => i.id === id));
    if (!picks.length) { closeTick(); return; }
    sel = Math.min(sel, picks.length - 1);
    drawTick();
  }
  function drawTick() {
    if (!pop) { pop = document.createElement('div'); pop.className = 'tick-pop'; pop.setAttribute('role', 'listbox'); form.appendChild(pop); pop.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('[data-k]'); if (b) insertTick(picks[+b.dataset.k]); }); }
    pop.innerHTML = `<div class="m-h">Instruments</div>` + picks.map((i, k) => { const q = quote(i.id); return `<div class="m-i" role="option" data-k="${k}" aria-selected="${k === sel}"><span class="lt" style="width:26px;height:26px;font-size:9.5px">${esc(i.sym.replace(/[^A-Z0-9]/g, '').slice(0, 4))}</span><span class="mt"><b>${esc(i.name)}</b><span class="mono">${esc(i.sym)}</span></span><span class="mr ${q.pct >= 0 ? 'up' : 'down'}">${esc(fmtPx(i))}</span></div>`; }).join('');
  }
  function insertTick(i) {
    const pos = ta.selectionStart;
    const before = ta.value.slice(0, pos).replace(/\$[A-Za-z0-9.=^\-/]*$/, '$' + i.sym + ' ');
    ta.value = before + ta.value.slice(pos);
    ta.setSelectionRange(before.length, before.length);
    ta.dispatchEvent(new Event('input'));
    closeTick();
    ta.focus();
  }
  function closeTick() { pop?.remove(); pop = null; sel = 0; }

  if (!full) return;
  const file = form.querySelector('[data-file]');
  file.addEventListener('change', () => {
    for (const f of file.files) {
      if (f.size > 1e6) { toast(`${f.name} is over 1 MB`, 'err'); continue; }
      state.composer.attachments.push({ name: f.name, size: Math.max(1, Math.round(f.size / 1e3)) + ' KB' });
    }
    file.value = '';
    refreshBars();
  });
  form.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm) { state.composer.attachments.splice(+rm.dataset.rm, 1); refreshBars(); return; }
    const b = e.target.closest('[data-c]');
    if (!b) return;
    const c = state.composer;
    const k = b.dataset.c;
    if (k === 'attach') file.click();
    if (k === 'stop') onStop?.();
    if (k === 'mic') toast('Voice input is planned');
    if (k === 'model') { openModelPicker({ onPick: () => import('./shell.js').then((m) => m.afterPick()) }); return; }
    if (k === 'agent') {
      menu(b, [{ head: 'Answer as' }, ...allAgents().map((a) => ({ id: a.id, title: a.name, desc: a.desc, checked: c.agent === a.id, lead: agentTile(a) })), { sep: true }, { id: '_agents', title: 'Browse and create agents', icon: 'agents' }],
        (it) => { if (it.id === '_agents') { location.hash = 'agents'; return; } c.agent = it.id; c.effort = agentById(it.id).effort || c.effort; saveComposer(); refreshBars(); toast(`${agentById(it.id).name} answers new messages · ${effortById(c.effort).label} effort`); }, { place: 'above', width: 340 });
    }
    if (k === 'effort') {
      const el = menu(b, [{ head: 'Reasoning effort' }, ...EFFORT.map((e) => ({ id: e.id, title: e.label, desc: e.desc, right: settings.edition === 'cloud' ? `≈ ${creditsFor(1200 + 700 * e.bars, c.model)} cr` : e.time, checked: c.effort === e.id, lead: `<span class="lead" style="color:${e.id === 'max' ? 'var(--gilt)' : 'var(--ink-2)'}">${bars(e.bars)}</span>` })), { sep: true },
        { html: `<label class="m-row switch" style="width:100%"><span class="mt"><b>Extended thinking</b><span>Plans before answering. Low and Medium think on complex questions; High and above on every question.</span></span><input type="checkbox" data-think ${c.think ? 'checked' : ''}><span class="tr"></span></label>` },
        { foot: `Planned for the RQ models${settings.edition === 'cloud' ? `; estimates for ${rqLabel(rqById(c.model))}` : ''}. In this build the scripted preview answers the same way at every effort.` }],
        (it) => { c.effort = it.id; saveComposer(); refreshBars(); }, { place: 'above', width: 360 });
      el?.querySelector('[data-think]')?.addEventListener('change', (ev) => { c.think = ev.target.checked; saveComposer(); refreshBars(); });
    }
    if (k === 'risk') {
      menu(b, [{ head: 'Answers follow' }, ...RISK_PROFILES.map((r, n) => ({ id: r.id, title: r.label, desc: r.desc, checked: c.risk === r.id, lead: `<span class="lead ink2">${bars(n)}</span>` })), { sep: true }, { id: '_risk', title: 'Manage risk profiles', icon: 'sliders' }],
        (it) => { if (it.id === '_risk') { location.hash = 'risk'; return; } c.risk = it.id; saveComposer(); refreshBars(); }, { place: 'above', width: 300 });
    }
    if (k === 'plus') openPlus(b);
    if (k === 'reads') {
      menu(b, [{ head: 'Sources this question may read' }, ...READS.map((r) => ({ id: r.id, title: r.label, desc: readable(r.id) ? (r.tag === 'local-only' ? 'Local only: read by the model on this machine' : r.tag === 'public' ? 'Public data' : r.tag === 'mixed' ? 'Tagged per series' : 'Your own data') : 'Not in the cloud edition', right: r.fresh, checked: readable(r.id) && c.reads[r.id], disabled: !readable(r.id), keep: true })), { foot: 'The policy gate refuses any tool whose source is switched off.' }],
        (it, el) => { c.reads[it.id] = !c.reads[it.id]; saveComposer(); refreshBars(); el.querySelectorAll('.m-i').forEach((x) => { if (x.querySelector('b')?.textContent === it.title) x.setAttribute('aria-checked', String(c.reads[it.id])); }); }, { place: 'above', width: 360 });
    }
  });

  function openPlus(b) {
    const c = state.composer;
    menu(b, [
      { head: 'Memory' },
      { id: 'mem', title: 'Use memory in this chat', desc: 'Answers use your risk profile, watchlist and sample portfolio.', checked: c.memory, keep: true },
      { sep: true }, { id: 'attach', title: 'Attach a file', desc: 'PDF, Word, Excel, CSV, text or Markdown, up to 1 MB', icon: 'clip' },
    ], (it, el) => {
      if (it.id === 'attach') { file.click(); return; }
      if (it.id === 'mem') c.memory = !c.memory;
      saveComposer();
      const btn = el.querySelector(`[data-i="${[...el.querySelectorAll('.m-i')].findIndex((x) => x.querySelector('b')?.textContent === it.title)}"]`);
      el.querySelectorAll('.m-i').forEach((x) => { if (x.querySelector('b')?.textContent === it.title) x.setAttribute('aria-checked', String(c.memory)); });
      btn?.focus();
    }, { place: 'above', width: 330 });
  }
}

export function focusComposer() { const t = $('.cmp textarea'); t?.focus(); return !!t; }
export { closeMenu };
