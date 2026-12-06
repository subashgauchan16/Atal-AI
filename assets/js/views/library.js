// Library: every conversation in this session, searchable, with saved research first.
import { $, esc, icon, rel } from '../lib/dom.js';
import { state, agentById } from '../state.js';
import { agentTile } from '../ui/composer.js';
import { renderTop, convMenu } from '../ui/shell.js';

let root, q = '', filter = 'all';

export function mount(host) {
  root = host;
  render();
  root.addEventListener('input', (e) => { if (e.target.id === 'libq') { q = e.target.value; list(); } });
  root.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; root.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-checked', String(b === f))); list(); return; }
    const m = e.target.closest('[data-more]');
    if (m) { e.preventDefault(); e.stopPropagation(); convMenu(m, m.dataset.more); }
  });
  return { update(w) { if (w === 'convs' || w === 'streaming') list(); } };
}

function render() {
  renderTop({ ruled: true, left: '<b>Chats</b>', right: `<a class="btn sm gilt" href="#ai">${icon('plus', 's')}New chat</a>` });
  root.innerHTML = `<div class="page" style="max-width:980px">
    <div class="ph"><div><h1>Chats</h1><p>Your conversations, kept encrypted in this browser. Save an answer to keep it at the top; open any chat to carry on.</p></div></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
      <label class="search" style="max-width:none"><span class="sr">Search research</span>${icon('search', 's')}<input id="libq" type="search" placeholder="Search titles and questions" value="${esc(q)}"></label>
      <div class="seg" role="radiogroup" aria-label="Filter">${[['all', 'All'], ['saved', 'Saved']].map(([k, l]) => `<button role="radio" data-f="${k}" aria-checked="${filter === k}">${l}</button>`).join('')}</div>
    </div>
    <div id="libl"></div>
  </div>`;
  list();
}

function list() {
  const s = q.toLowerCase();
  const rows = [...state.convs].sort((a, b) => (b.saved - a.saved) || (b.updated - a.updated))
    .filter((c) => (filter === 'all' || c.saved) && (!s || c.title.toLowerCase().includes(s) || c.msgs.some((m) => (m.text || '').toLowerCase().includes(s))));
  $('#libl').innerHTML = rows.length ? rows.map((c) => {
    const ai = [...c.msgs].reverse().find((m) => m.role === 'ai');
    const a = agentById(ai?.meta.agent || 'rq');
    const first = c.msgs.find((m) => m.role === 'user')?.text || '';
    return `<a class="lib-row" href="#c-${esc(c.id)}"><div><b>${c.saved ? `<span style="color:var(--gilt);vertical-align:-2px">${icon('bookmarkf', 's')}</span> ` : ''}${esc(c.title)}</b><small>${esc(first)} · ${c.msgs.filter((m) => m.role === 'user').length} question${c.msgs.filter((m) => m.role === 'user').length === 1 ? '' : 's'}</small></div>
      <span class="hm" style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-3)">${agentTile(a)}${esc(a.name)}</span>
      <span style="display:flex;align-items:center;gap:6px"><span class="mono ink4" style="font-size:11.5px">${esc(rel(c.updated))}</span><button class="ib sm" data-more="${esc(c.id)}" aria-label="Options">${icon('more', 's')}</button></span></a>`;
  }).join('') : `<div class="card pad" style="text-align:center;color:var(--ink-3)">${filter === 'saved' ? 'Nothing saved yet. Use the bookmark on any conversation.' : `No research matches “${esc(q)}”.`}</div>`;
}
