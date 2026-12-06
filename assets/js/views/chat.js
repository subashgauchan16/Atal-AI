// Conversation: research-note answers that stream in, with provenance and follow-ups.
import { $, esc, icon, toast, copyText, rel } from '../lib/dom.js';
import { state, convById, agentById, emit } from '../state.js';
import { effortById, rqById, rqLabel, EDITIONS } from '../services/sample-data.js';
import { settings } from '../services/account.js';
import { applyGlossary } from '../ui/glossary.js';
import { evLegend } from '../ui/blocks.js';
import { renderBlock, pending, hydrate, toText } from '../ui/blocks.js';
import { composerHTML, bindComposer, agentTile, refreshBars } from '../ui/composer.js';
import { renderTop, openCtx, convMenu, closeCtx, openWork } from '../ui/shell.js';
import { fromMessage, fromLevel } from '../ui/derivation.js';
import { orb } from '../ui/quickask.js';
import { setAvatarState } from '../ui/avatars.js';
import { ask, onRun, stop } from '../services/research.js';

let root, cid, near = true;

export function mount(host, id) {
  root = host; cid = id;
  const c = convById(id);
  if (!c) {
    renderTop({ left: '<b>Conversation</b>' });
    root.innerHTML = `<div class="home"><div class="callout info">${icon('info', 's')}<div><strong>This conversation isn’t here</strong>It may have been deleted, or it was from an earlier visit; conversations last for this session. <a href="#home" class="ulink" style="text-decoration:underline">Start new research</a></div></div></div>`;
    return {};
  }
  render();
  const off = onRun((rid, ev, m) => { if (rid === cid) apply(ev, m); });
  return { unmount: () => { off(); closeCtx(); }, update(what) { if (what === 'convs') top(); } };
}

function top() {
  const c = convById(cid);
  if (!c) return;
  const last = [...c.msgs].reverse().find((m) => m.role === 'ai' && m.status === 'done');
  renderTop({
    ruled: true,
    left: `<button class="crumb-btn" data-act="cmenu" aria-haspopup="menu" title="${esc(c.title)}"><b data-title>${esc(c.title)}</b>${icon('chev', 's ink4')}</button>`,
    right: `${last ? `<button class="btn sm ghost hide-m" data-act="srcs">${icon('db', 's')}Sources</button>` : ''}<button class="ib" data-act="save" aria-pressed="${!!c.saved}" aria-label="${c.saved ? 'Remove from saved' : 'Save to library'}" title="${c.saved ? 'Saved' : 'Save to library'}">${icon(c.saved ? 'bookmarkf' : 'bookmark', 's')}</button>`,
  });
  $('#top').onclick = (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'cmenu') convMenu(a, cid, { onRename: rename });
    if (a.dataset.act === 'save') { c.saved = !c.saved; toast(c.saved ? 'Saved to library' : 'Removed from saved'); emit('convs'); top(); }
    if (a.dataset.act === 'srcs' && last) openCtx('sources', [cid, last.id]);
  };
}

function rename() {
  const c = convById(cid);
  const b = $('[data-title]');
  if (!b) return;
  const inp = document.createElement('input');
  inp.className = 'input';
  inp.style.cssText = 'height:30px;font-size:14px;width:min(420px,50vw)';
  inp.value = c.title;
  inp.setAttribute('aria-label', 'Conversation name');
  b.closest('.crumb-btn').replaceWith(inp);
  inp.focus(); inp.select();
  let done = false;
  const fin = (ok) => { if (done) return; done = true; if (ok && inp.value.trim()) c.title = inp.value.trim().slice(0, 90); emit('convs'); top(); };
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') fin(true); if (e.key === 'Escape') { e.stopPropagation(); fin(false); } });
  inp.addEventListener('blur', () => fin(true));
}

function render() {
  const c = convById(cid);
  top();
  root.innerHTML = `<div class="chat" id="thread" aria-live="polite">${c.msgs.map(msgHTML).join('')}</div>
    <div class="dock">${composerHTML({ key: 'chat', placeholder: 'Ask a follow-up…' })}<div class="disc">Prototype on simulated data. Not financial advice.</div></div>`;
  hydrate(root); applyGlossary(root);
  bindComposer(root, { key: 'chat', onSubmit: (t, a) => ask(cid, t, a), onStop: stop });
  root.addEventListener('click', onClick);
  const canvas = $('#canvas');
  const lastU = [...root.querySelectorAll('.mu')].pop();
  requestAnimationFrame(() => { canvas.scrollTop = state.streaming?.cid === cid || !lastU ? canvas.scrollHeight : lastU.offsetTop - 16; });
  canvas.onscroll = () => { near = canvas.scrollHeight - canvas.scrollTop - canvas.clientHeight < 240; };
  near = true;
}

function msgHTML(m) {
  if (m.role === 'user') return `<div class="mu" data-uid="${m.id}">${esc(m.text)}${m.atts?.length ? `<div class="atts">${m.atts.map((a) => `<span class="att" style="padding-right:9px">${icon('file', 's')}${esc(a.name)}</span>`).join('')}</div>` : ''}</div>`;
  return `<article class="ans" id="m-${m.id}" aria-label="Answer">${ansInner(m)}</article>`;
}

function head(m) {
  const a = agentById(m.meta.agent), e = effortById(m.meta.effort), done = m.status === 'done';
  const meta = [`${esc(a.name)}`, `${esc(rqLabel(rqById(m.meta.model)))} selected`, `${esc(e.label)} effort${m.meta.think ? ' · extended thinking' : ''}`].join('<span class="d"></span>');
  return `<div class="ans-h"><span class="ans-av">${orb('sm', m.status === 'streaming' ? (m.stepsDone ? 'write' : 'think') : 'idle')}</span><span class="ans-who"><b>Resolute AI</b><span class="tag sim" title="No RQ model is serving yet. The scripted preview wrote this answer from research templates over simulated data.">${icon('flask')}Preview answer</span></span>${done ? `<span class="when">${esc(rel(m.meta.at))}</span>` : ''}
    <span class="ans-meta" title="Selected settings apply once an RQ model serves">${meta}</span></div>`;
}

function trail(m) {
  if (!m.steps?.length) return '';
  if (m.status === 'streaming' && !m.stepsDone) {
    return `<div class="trail" data-trail>${m.steps.map((s, k) => `<div class="stp ${k < m.step ? 'done' : k === m.step ? 'now' : ''}"><span class="sd">${k < m.step ? icon('check', 's') : ''}</span>${esc(s)}</div>`).join('')}</div>`;
  }
  return `<div><button class="trail-done" data-act="trail" aria-expanded="false">${icon('check', 's')}Prepared in ${m.thinkMs != null ? (m.thinkMs < 1000 ? m.thinkMs + ' ms' : (m.thinkMs / 1000).toFixed(1) + ' s') : 'one pass'} · ${m.steps.length} step${m.steps.length === 1 ? "" : "s"} · see what it did${icon('chev', 's')}</button><div class="trail steps-wrap" hidden style="margin-top:8px">${m.steps.map((s) => `<div class="stp done"><span class="sd">${icon('check', 's')}</span>${esc(s)}</div>`).join('')}</div></div>`;
}

function tail(m) {
  if (m.status === 'error') return `<div class="callout err" role="alert">${icon('alert', 's')}<div><strong>${esc(m.error.message)}</strong>${esc(m.error.fix)}<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="retry" data-id="${m.id}">${icon('refresh', 's')}Retry</button><a class="btn sm ghost" href="#diagnostics">Open diagnostics</a></div></div></div>`;
  if (m.status === 'stopped') return `<div class="callout info">${icon('info', 's')}<div><strong>Stopped</strong>This answer is incomplete and was not checked.</div></div><div class="acts"><button class="btn ghost" data-act="retry" data-id="${m.id}">${icon('refresh', 's')}Regenerate</button></div>`;
  if (m.status !== 'done') return '';
  const n = m.meta.sources.length;
  const k = m.meta.check, ed = EDITIONS[settings.edition] || EDITIONS.cloud;
  const run = m.meta.tokens ? `<div class="runline">${k && k.figures > 0 ? `<span class="${k.matched === k.figures ? 'ok' : 'warn'}">${icon(k.matched === k.figures ? 'check' : 'alert', 's')}${k.matched} of ${k.figures} figures match their sources</span><span class="d"></span>` : '<span class="ink4">No figures in this answer</span><span class="d"></span>'}<span>${esc(rqLabel(rqById(m.meta.model)))}</span><span class="d"></span><span>${m.meta.tokens.toLocaleString('en-GB')} tokens</span>${settings.edition === 'cloud' ? `<span class="d"></span><span>${m.meta.credits} credits</span>` : ''}<span class="d"></span><span>${esc(ed.where)} · scripted preview</span></div>` : '';
  return `${run}<div class="acts">
      <button class="btn ghost" data-act="copy" data-id="${m.id}">${icon('copy', 's')}Copy</button>
      <button class="btn ghost" data-act="retry" data-id="${m.id}">${icon('refresh', 's')}Regenerate</button>
      ${n ? `<button class="btn ghost" data-act="sources" data-id="${m.id}">${icon('db', 's')}${n} source${n === 1 ? '' : 's'}</button>` : ''}
      <button class="btn ghost" data-act="checks" data-id="${m.id}">${icon('shield', 's')}Checks</button>
    </div>
    ${m.meta.follow?.length ? `<div class="follow"><div class="m-h" style="padding:12px 4px 4px">Ask next</div>${m.meta.follow.map((q) => `<button class="q" data-follow="${esc(q)}">${icon('ur', 's qi')}<span class="qt">${esc(q)}</span></button>`).join('')}</div>` : ''}`;
}

function ansInner(m) {
  return `${head(m)}${trail(m)}${evLegend()}<div class="blocks" style="display:grid;gap:16px">${m.blocks.map((b, bi) => renderBlock(b, { bi })).join('')}</div>${tail(m)}`;
}

let live = null;
function apply(ev, m) {
  const thread = $('#thread');
  if (!thread) return;
  let el = document.getElementById('m-' + m.id);
  const stick = () => { if (near) { const cv = $('#canvas'); cv.scrollTop = cv.scrollHeight; } };
  if (ev.type === 'new') {
    const c = convById(cid);
    const u = c.msgs[c.msgs.indexOf(m) - 1];
    if (u?.role === 'user' && !thread.querySelector(`[data-uid="${u.id}"]`)) thread.insertAdjacentHTML('beforeend', msgHTML(u));
    thread.insertAdjacentHTML('beforeend', msgHTML(m));
    refreshBars();
    near = true; stick();
    return;
  }
  if (!el) return;
  const blocks = el.querySelector('.blocks');
  switch (ev.type) {
    case 'start': case 'step': { const t = el.querySelector('[data-trail]'); if (t) t.outerHTML = trail(m); else el.innerHTML = ansInner(m); stick(); break; }
    case 'steps-done': el.querySelector('[data-trail]')?.remove(); setAvatarState(el.querySelector('.ans-av'), 'writing'); break;
    case 'pending': blocks.insertAdjacentHTML('beforeend', pending(ev.kind)); stick(); break;
    case 'block': blocks.querySelector('[aria-busy]')?.remove(); blocks.insertAdjacentHTML('beforeend', renderBlock(ev.block, { streaming: ev.streaming, bi: m.blocks.length - 1 })); live = ev.streaming ? blocks.lastElementChild : null; hydrate(blocks); stick(); break;
    case 'check': break;
    case 'token': if (live) { const b = m.blocks[m.blocks.length - 1]; const tmp = document.createElement('div'); tmp.innerHTML = renderBlock(b, { streaming: true, bi: m.blocks.length - 1 }); const nu = tmp.firstElementChild; live.replaceWith(nu); live = nu; } stick(); break;
    case 'block-end': live?.querySelector('.caret')?.remove(); live = null; break;
    default: el.innerHTML = ansInner(m); hydrate(el); applyGlossary(el); top(); refreshBars(); stick();
      if (m.status === 'done') { const av = el.querySelector('.ans-av'); setAvatarState(av, 'done'); setTimeout(() => setAvatarState(av, 'idle'), 2400); }
  }
}

function onClick(e) {
  const c = convById(cid);
  const cite = e.target.closest('.cite');
  if (cite) { const art = cite.closest('.ans'); openCtx('sources', [cid, art.id.slice(2)], +cite.dataset.cite); return; }
  const dv = e.target.closest('[data-drv]');
  if (dv) { const art = dv.closest('.ans'); const msg = c?.msgs.find((x) => 'm-' + x.id === art.id); const d = msg && fromMessage(msg, dv.dataset.drv); if (d) openWork(d, [cid, msg.id]); return; }
  const lv = e.target.closest('[data-lv]');
  if (lv) { const art = lv.closest('.ans'); const [id, key] = lv.dataset.lv.split('|'); openWork(fromLevel(id, key), [cid, art.id.slice(2)]); return; }
  const f = e.target.closest('[data-follow]');
  if (f) { ask(cid, f.dataset.follow); return; }
  const a = e.target.closest('[data-act]');
  if (!a || !c) return;
  if (a.dataset.act === 'trail') { const w = a.nextElementSibling; w.hidden = !w.hidden; a.setAttribute('aria-expanded', String(!w.hidden)); return; }
  const m = c.msgs.find((x) => x.id === a.dataset.id);
  if (!m) return;
  if (a.dataset.act === 'copy') copyText(toText(m.blocks));
  if (a.dataset.act === 'sources') openCtx('sources', [cid, m.id]);
  if (a.dataset.act === 'checks') openCtx('checks', [cid, m.id]);
  if (a.dataset.act === 'retry') {
    if (state.streaming) return;
    const k = c.msgs.indexOf(m);
    const u = c.msgs.slice(0, k).reverse().find((x) => x.role === 'user');
    c.msgs.splice(k, 1);
    document.getElementById('m-' + m.id)?.remove();
    ask(cid, u.text, u.atts || [], { reuse: true });
  }
}
