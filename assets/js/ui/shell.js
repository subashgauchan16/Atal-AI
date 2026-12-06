// Application shell: sidebar, top bar, command palette, provenance drawer.
import { $, $$, esc, icon, mark, menu, toast, rel, hhmm, store, spct } from '../lib/dom.js';
import { state, emit, convById, agentById, allAgents, saveComposer } from '../state.js';
import { quote, byId, find, status, fmtPx, INSTRUMENTS } from '../services/market.js';
import { effortById, RISK_PROFILES, rqById, rqLabel, RQ_MODELS } from '../services/sample-data.js';
import { session, isGuest, displayName, initials, settings } from '../services/account.js';
import { trustChip, openTrust, edition } from './trust.js';
import { t, enabled } from '../services/plugins.js';
import { agentTile, refreshBars } from './composer.js';
import { renderDerivation, recompute } from './derivation.js';
import { valuation } from '../services/portfolio.js';
import { avatarHTML } from './avatars.js';
import { openModelPicker } from './picker.js';
import { openNotifications, unseen } from './notify.js';
import { openRequests } from '../services/payments.js';
import { openAsk } from './asksheet.js';
import { openFlow } from './flows.js';
import { openSheet } from './sheet.js';

const app = $('#app');
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD = isMac ? '⌘' : 'Ctrl';
const phone = () => matchMedia('(max-width: 900px)').matches;

// ---------- Sidebar ----------
export function renderSide() {
  const r = state.route;
  const cur = (n) => (r.name === n ? 'aria-current="page"' : '');
  const sec = (k, label, count, add, body) => `<div class="s-sec" data-open="${state.sections[k] !== false}" data-sec="${k}"><div class="s-sec-h"><button data-toggle="${k}" aria-expanded="${state.sections[k] !== false}">${icon('chev', 'chev')}<span>${label}</span>${count != null ? `<span class="mono" style="margin-left:6px">${count}</span>` : ''}</button>${add ? `<button class="add" data-add="${k}" aria-label="${add}" title="${add}">${icon('plus', 's')}</button>` : ''}</div><div class="s-body">${body}</div></div>`;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const week = new Date(today.getTime() - 6 * 864e5);
  const convs = [...state.convs].sort((a, b) => b.updated - a.updated);
  const grp = [['Today', convs.filter((c) => c.updated >= today)], ['Previous 7 days', convs.filter((c) => c.updated < today && c.updated >= week)], ['Older', convs.filter((c) => c.updated < week)]].filter(([, l]) => l.length);
  const item = (c) => `<a class="s-item" href="#c-${esc(c.id)}" ${r.name === 'chat' && r.arg === c.id ? 'aria-current="page"' : ''} title="${esc(c.title)}">${c.saved ? `<span style="color:var(--gilt);display:flex">${icon('bookmarkf', 's')}</span>` : ''}<span class="t">${esc(c.title)}</span><button class="more" data-more="${esc(c.id)}" aria-label="Options for ${esc(c.title)}">${icon('more', 's')}</button></a>`;
  $('#side').innerHTML = `
    <div class="s-brand">${mark()}<span class="s-word"><span>Resolute <span class="ai">AI</span></span><small>Powered by Resolute Quant</small></span><button class="ib sm hide-m" data-act="collapse" aria-label="Collapse sidebar" title="Collapse sidebar (${MOD} B)">${icon('sidebar', 's')}</button><button class="ib sm only-m" data-act="close" aria-label="Close menu">${icon('x', 's')}</button></div>
    <nav class="s-nav" aria-label="Main">
      <a class="nav" href="#home" ${cur('home')}>${icon('home')}<span>${t('Home')}</span></a>
      <a class="nav" href="#insights" ${r.name === 'insights' || r.name === 'cashflow' ? 'aria-current="page"' : ''}>${icon('pie')}<span>${t('Insights')}</span></a>
      <a class="nav" href="#invest" ${cur('invest')}>${icon('markets')}<span>${t('Invest')}</span></a>
      <a class="nav" href="#payments" ${cur('payments')}>${icon('swap')}<span>${t('Payments')}</span>${openRequests().length ? `<span class="k">${openRequests().length}</span>` : ''}</a>
      <a class="nav" href="#rewards" ${cur('rewards')}>${icon('star')}<span>${t('Rewards')}</span></a>
      <a class="nav" href="#cards" ${cur('cards')}>${icon('card')}<span>${t('Cards')}</span></a>
      <a class="nav" href="#ai" ${r.name === 'ai' || r.name === 'chat' ? 'aria-current="page"' : ''}>${icon('chats')}<span>Resolute AI</span></a>
      <a class="nav" href="#profile" ${cur('profile')}>${icon('user')}<span>${t('You')}</span></a>
      <span class="nav-g">Assistant</span>
      <a class="nav" href="#ai" data-act="new">${icon('plus')}<span>${t('New chat')}</span><span class="k">${MOD} J</span></a>
      <button class="nav" data-act="search">${icon('search')}<span>${t('Search')}</span><span class="k">${MOD} K</span></button>
      <a class="nav" href="#library" ${cur('library')}>${icon('library')}<span>${t('Chats')}</span></a>
      <span class="nav-g">Money tools</span>
      ${enabled('money') ? `<a class="nav" href="#money" ${cur('money')}>${icon('calc')}<span>${t('Calculators')}</span></a>` : ''}
      <a class="nav" href="#alerts" ${cur('alerts')}>${icon('bell')}<span>${t('Alerts')}</span>${state.alerts.filter((a) => !a.fired).length ? `<span class="k">${state.alerts.filter((a) => !a.fired).length}</span>` : ''}</a>
      <span class="nav-g">Explore</span>
      <a class="nav" href="#markets" ${r.name === 'markets' || r.name === 'asset' ? 'aria-current="page"' : ''}>${icon('markets')}<span>${t('Markets')}</span><span class="k">${MOD} ⇧ F</span></a>
      <a class="nav" href="#forecasts" ${cur('forecasts')}>${icon('target')}<span>${t('Forecasts')}</span></a>
      <a class="nav" href="#agents" ${cur('agents')}>${icon('agents')}<span>${t('Agents')}</span></a>
      <a class="nav" href="#models" ${cur('models')}>${icon('models')}<span>${t('Models')}</span></a>
    </nav>
    <div class="s-scroll">
      ${sec('watch', t('Watchlist'), state.watchlist.length, 'Add to watchlist', state.watchlist.slice(0, 6).map((id) => { const q = quote(id); return `<a class="s-item" href="#asset-${id}" ${r.name === 'asset' && r.arg === id ? 'aria-current="page"' : ''} data-wq="${id}"><span class="dot" style="background:${q.pct >= 0 ? 'var(--up)' : 'var(--down)'}"></span><span class="t">${esc(q.name)}</span><span class="m ${q.pct >= 0 ? 'up' : 'down'}" data-wp>${spct(q.pct)}</span></a>`; }).join('') + (state.watchlist.length > 6 ? `<a class="s-more" href="#markets">All ${state.watchlist.length} in Markets</a>` : '') || '<div class="s-empty">Star an instrument to follow it.</div>')}
      ${sec('folio', t('Portfolios'), 2, 'Add a holding', (() => { const v = valuation(); return `<a class="s-item" href="#portfolio" ${cur('portfolio')}>${icon('wallet', 's')}<span class="t">${t('My portfolio')}</span><span class="m ${v.day >= 0 ? 'up' : 'down'}">${v.rows.length ? (v.day >= 0 ? '+' : '−') + '£' + Math.round(Math.abs(v.day)) : '—'}</span></a>`; })())}
      ${sec('sys', t('System'), null, null, `<a class="s-item" href="#trust" ${cur('trust')}>${icon('shield', 's')}<span class="t">${t('Trust centre')}</span></a><a class="s-item" href="#connectors" ${cur('connectors')}>${icon('db', 's')}<span class="t">${t('Connectors')}</span></a><a class="s-item" href="#plugins" ${cur('plugins')}>${icon('grid', 's')}<span class="t">${t('Plugins')}</span></a><a class="s-item" href="#models" ${cur('models')}>${icon('models', 's')}<span class="t">${t('Models')}</span></a><a class="s-item" href="#diagnostics" ${cur('diagnostics')}>${icon('pulse', 's')}<span class="t">${t('Diagnostics')}</span></a><a class="s-item" href="#risk" ${cur('risk')}>${icon('risk', 's')}<span class="t">${t('Risk')}</span></a><a class="s-item" href="#plans" ${cur('plans')}>${icon('coin', 's')}<span class="t">${t('Plans')}</span></a><a class="s-item" href="#settings" ${cur('settings')}>${icon('sliders', 's')}<span class="t">${t('Settings')}</span></a>`)}
      ${grp.map(([g, l]) => `<div class="s-hist-h">${g}</div>${l.map(item).join('')}`).join('')}
    </div>
    <div class="s-foot"><button class="user" data-act="user" aria-haspopup="menu"><span class="av">${esc(isGuest() ? '' : initials())}${isGuest() ? icon('user', 's') : ''}</span><div style="flex:1;min-width:0"><div class="nm">${esc(displayName() || 'Not signed in')}</div><div class="pl">${isGuest() ? 'Demo · no account' : `${esc(edition().name)} · Preview plan`}</div></div>${icon('chev', 's ink4')}</button></div>`;
}

export function updateSideQuotes(ids) {
  for (const id of ids) {
    const el = $(`#side [data-wq="${id}"]`);
    if (!el) continue;
    const q = quote(id);
    el.querySelector('[data-wp]').textContent = spct(q.pct);
    el.querySelector('[data-wp]').className = 'm ' + (q.pct >= 0 ? 'up' : 'down');
    el.querySelector('.dot').style.background = q.pct >= 0 ? 'var(--up)' : 'var(--down)';
  }
}

function bindSide() {
  $('#side').addEventListener('click', (e) => {
    const more = e.target.closest('[data-more]');
    if (more) { e.preventDefault(); e.stopPropagation(); convMenu(more, more.dataset.more); return; }
    const t = e.target.closest('[data-toggle]');
    if (t) { const k = t.dataset.toggle; state.sections[k] = state.sections[k] === false; store.set('sections', state.sections); renderSide(); return; }
    const add = e.target.closest('[data-add]');
    if (add) { if (add.dataset.add === 'watch') openPalette('$'); else location.hash = 'portfolio'; return; }
    const a = e.target.closest('[data-act]');
    if (a?.dataset.act === 'collapse') { setSide(state.side === 'full' ? 'min' : 'full'); return; }
    if (a?.dataset.act === 'close') { closeDrawer(); return; }
    if (a?.dataset.act === 'search') { closeDrawer(); openPalette(); return; }
    if (a?.dataset.act === 'user') { userMenu(a); return; }
    if (a?.dataset.act === 'new') { state.composer.draft = ''; }
    if (e.target.closest('a')) closeDrawer();
  });
  $('#side').addEventListener('dblclick', (e) => { if (state.side === 'min' && e.target.closest('.s-brand')) setSide('full'); });
  $('#side .s-brand')?.addEventListener('click', () => {});
}

export function convMenu(anchor, id, { onRename } = {}) {
  const c = convById(id);
  if (!c) return;
  menu(anchor, [
    { id: 'rename', title: 'Rename', icon: 'edit' },
    { id: 'save', title: c.saved ? 'Remove from saved' : 'Save to library', icon: c.saved ? 'bookmarkf' : 'bookmark' },
    { sep: true },
    { id: 'del', title: 'Delete conversation', icon: 'trash' },
  ], (it) => {
    if (it.id === 'save') { c.saved = !c.saved; toast(c.saved ? 'Saved to library' : 'Removed from saved'); emit('convs'); }
    if (it.id === 'rename') { if (onRename) onRename(); else { location.hash = 'c-' + id; setTimeout(() => $('[data-act="rename"]')?.click(), 80); } }
    if (it.id === 'del') {
      const idx = state.convs.indexOf(c);
      state.convs.splice(idx, 1);
      toast('Conversation deleted');
      if (state.route.name === 'chat' && state.route.arg === id) location.hash = 'home'; else emit('convs');
    }
  }, { align: 'right' });
}

function userMenu(a) {
  const s = session(), guest = isGuest();
  menu(a, [
    { head: guest ? 'Exploring the demo' : `${displayName()} · ${s?.email || ''}` },
    { id: 'settings', title: 'Settings', icon: 'sliders' },
    { id: 'keys', title: 'Keyboard shortcuts', icon: 'keyboard', right: '?' },
    { id: 'notice', title: 'Show prototype notice again', icon: 'info' },
    { id: 'reset', title: 'Reset demo data', icon: 'refresh' },
    { sep: true },
    ...(guest ? [{ id: 'signup', title: 'Create an account', icon: 'user' }, { id: 'signin', title: 'Sign in', icon: 'lock' }] : [{ id: 'signout', title: 'Sign out', icon: 'out' }]),
  ], (it) => {
    if (it.id === 'settings') location.hash = 'settings';
    if (it.id === 'signout') window.dispatchEvent(new CustomEvent('rq:signout'));
    if (it.id === 'signin' || it.id === 'signup') window.dispatchEvent(new CustomEvent('rq:signin', { detail: it.id }));
    if (it.id === 'keys') openShortcuts();
    if (it.id === 'notice') { state.notice = true; store.set('notice', true); location.hash = 'home'; emit('all'); }
    if (it.id === 'reset') { try { Object.keys(localStorage).filter((k) => k.startsWith('rqai2:')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } location.reload(); }
  }, { place: 'above' });
}

export function setSide(v) { state.side = v; store.set('side', v); app.dataset.side = v; }
export function openDrawer() { state.drawer = true; app.dataset.drawer = 'open'; $('#scrimSide').hidden = false; setTimeout(() => $('#side .nav')?.focus(), 50); }
export function closeDrawer() { if (!state.drawer) return; state.drawer = false; app.dataset.drawer = 'closed'; $('#scrimSide').hidden = true; }
export function toggleSide() { if (phone()) (state.drawer ? closeDrawer() : openDrawer()); else setSide(state.side === 'full' ? 'min' : 'full'); }

// ---------- Top bar ----------
// Data provenance in one place: every screen says whether its numbers are live, delayed, simulated or unavailable.
export const DS = { live: 'Live', delayed: 'Delayed', sim: 'Simulated', none: 'Unavailable' };
export const dsChip = (kind = 'sim', detail = '') => `<span class="ds ds-${kind}"><i aria-hidden="true"></i><span>${DS[kind]}</span>${detail ? `<span class="ds-d">${detail}</span>` : ''}</span>`;
export function nextOpen(now = new Date()) {
  const d = new Date(now);
  for (let k = 0; k < 8; k++) {
    const day = d.getDay(), m = d.getHours() * 60 + d.getMinutes();
    if (day >= 1 && day <= 5 && (k > 0 || m < 480)) { const w = k === 0 ? 'today' : k === 1 ? 'tomorrow' : d.toLocaleDateString('en-GB', { weekday: 'short' }); return `${w} 08:00`; }
    d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0);
  }
  return 'Mon 08:00';
}
// The model you are talking to, always one click from changing. Honest about preview status.
export function modelSwitch() {
  const m = rqById(state.composer.model);
  return `<button class="msw" data-act="model" aria-haspopup="dialog" aria-label="Model ${esc(rqLabel(m))}, preview. Change model">${avatarHTML(m.id, { size: 22 })}<b>${esc(rqLabel(m))}</b><span class="msw-p">Preview</span>${icon('chev', 's')}</button>`;
}
// After a model is picked anywhere: refresh the composer chips and the header switcher.
const bellBtn = () => { const n = unseen(); return `<button class="ib bell-btn" data-act="notif" aria-label="Notifications${n ? `, ${n} new` : ''}">${icon('bell')}${n ? '<span class="bell-dot" aria-hidden="true"></span>' : ''}</button>`; };
export function afterPick() { refreshBars(); document.querySelectorAll('.msw').forEach((el) => { el.outerHTML = modelSwitch(); }); }
export function renderTop({ left = '', right = '', ruled = false, finance = false } = {}) {
  const s = status('LSE'), ag = agentById(state.composer.agent);
  $('#top').className = 'top' + (ruled ? ' ruled' : '');
  $('#top').innerHTML = `<button class="ib only-m" data-act="drawer" aria-label="Open menu">${icon('menu')}</button>
    <div class="crumb">${left}</div>
    ${finance ? '<div class="top-c"></div>' : `<div class="top-c hide-m">${modelSwitch()}</div>`}
    <div class="top-r">${right}${finance ? '' : `<button class="ds-btn" data-act="what" aria-label="Data status: simulated. LSE ${s.state}. What is real in this build">${dsChip('sim', `<span class="hide-s">LSE ${s.state} · </span><span data-clock>${hhmm()}</span>`)}</button><span class="hide-m">${trustChip()}</span>`}${bellBtn()}<a class="av-btn" href="#profile" aria-label="Your profile and settings" title="Your profile">${esc(initials())}</a></div>`;
  $('#top').classList.toggle('top-fin', finance);
  // Phone bar (under 760 px): avatar, the Ask field (the way into the AI from any screen), cards, +.
  $('#top').insertAdjacentHTML('beforeend', `<div class="tp" role="toolbar" aria-label="Top bar">
    <a class="tp-av" href="#profile" aria-label="Your profile">${esc(initials())}</a>
    <button class="tp-ask" data-act="ask" aria-label="Ask Resolute or search">${icon('search', 's')}<span>Ask Resolute or search</span><span class="tp-r" aria-hidden="true">R</span></button>
    <a class="ib tp-b" href="#cards" aria-label="Cards">${icon('card')}</a>
    <button class="ib tp-b" data-act="plus" aria-label="New">${icon('plus')}</button></div>`);
}
function bindTop() {
  $('#top').addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'drawer') openDrawer();
    if (a.dataset.act === 'trust') { openTrust(); return; }
    if (a.dataset.act === 'model') { openModelPicker({ onPick: afterPick }); return; }
    if (a.dataset.act === 'ask') { openAsk(); return; }
    if (a.dataset.act === 'plus') { openPlus(); return; }
    if (a.dataset.act === 'notif') { openNotifications(() => { a.querySelector('.bell-dot')?.remove(); a.setAttribute('aria-label', 'Notifications'); }); return; }
    if (a.dataset.act === 'what') menu(a, [
      { head: 'What is real in this build' },
      { title: 'Interface, charts and controls', desc: 'Fully working, in your browser.', icon: 'check' },
      { title: 'Calculations', desc: 'Computed and re-checked when shown. Marked Checked.', icon: 'shield' },
      { title: 'Market prices', desc: 'Simulated from fixed seeds. They move only while each venue is open, and are not real quotes. Live data appears only on the Connectors page and instrument pages, marked Live.', icon: 'markets' },
      { title: 'Answers', desc: 'Research templates, not a trained model. The RQ models (Gyan 2.0 to Bodhi 4.0) are in development.', icon: 'flask' },
      { title: 'Where it runs', desc: 'In this browser tab. No model is running locally or hosted.', icon: 'laptop' },
      { sep: true }, { id: 'diag', title: 'Open diagnostics', icon: 'pulse' },
    ], (it) => { if (it.id === 'diag') location.hash = 'diagnostics'; }, { width: 340 });
  });
  setInterval(() => { const c = $('[data-clock]'); if (c) c.textContent = hhmm(); }, 15e3);
}

// ---------- Palette ----------
export function openPalette(initial = '') {
  const prev = document.activeElement;
  const layer = $('#layer');
  layer.innerHTML = `<div class="pal-wrap" data-wrap><div class="pal" role="dialog" aria-modal="true" aria-label="Search">
    <div class="pal-in">${icon('search', 'l')}<input id="palQ" placeholder="Search instruments, conversations, agents and commands" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palL"></div>
    <div class="pal-l" id="palL" role="listbox"></div>
    <div class="pal-f"><span><span class="kbd">↑</span> <span class="kbd">↓</span> move</span><span><span class="kbd">Enter</span> open</span><span><span class="kbd">Esc</span> close</span><span style="margin-left:auto">Type <span class="kbd">$</span> for instruments</span></div></div></div>`;
  const inp = $('#palQ');
  inp.value = initial;
  let idx = 0, items = [];
  const go = (h) => () => { location.hash = h; };
  const build = () => {
    const raw = inp.value.trim();
    const instOnly = raw.startsWith('$');
    const q = raw.replace(/^\$/, '').toLowerCase();
    const out = [];
    const insts = q ? find(q, 6) : state.watchlist.slice(0, 5).map((id) => byId[id]);
    insts.forEach((i) => { const qq = quote(i.id); out.push({ g: 'Instruments', label: i.name, sub: i.sym, right: `${fmtPx(i)} ${spct(qq.pct)}`, lead: `<span class="lt" style="width:24px;height:24px;font-size:9px">${esc(i.sym.replace(/[^A-Z0-9]/g, '').slice(0, 3))}</span>`, run: go('asset-' + i.id) }); });
    if (!instOnly) {
      state.convs.filter((c) => !q || c.title.toLowerCase().includes(q) || c.msgs.some((m) => (m.text || '').toLowerCase().includes(q))).slice(0, 5).forEach((c) => out.push({ g: 'Conversations', label: c.title, right: rel(c.updated), icon: c.saved ? 'bookmarkf' : 'chats', run: go('c-' + c.id) }));
      allAgents().filter((a) => !q || a.name.toLowerCase().includes(q)).slice(0, q ? 4 : 0).forEach((a) => out.push({ g: 'Agents', label: `Answer as ${a.name}`, lead: agentTile(a), run: () => { state.composer.agent = a.id; toast(`${a.name} answers new messages`); emit('composer'); } }));
      [['New chat', 'plus', go('ai'), `${MOD} J`], ['Markets', 'markets', go('markets'), `${MOD} ⇧ F`], ['My portfolio', 'wallet', go('portfolio')], ['Forecasts', 'target', go('forecasts')], ['Library', 'library', go('library')], ['Agents', 'agents', go('agents')], ['Models', 'models', go('models')], ['Diagnostics', 'pulse', go('diagnostics')], ['Risk and scenarios', 'risk', go('risk')], ['Keyboard shortcuts', 'keyboard', openShortcuts, '?'], ['Toggle sidebar', 'sidebar', toggleSide, `${MOD} B`]]
        .filter(([l]) => !q || l.toLowerCase().includes(q)).forEach(([l, ic, run, k]) => out.push({ g: 'Go to', label: l, icon: ic, run, right: k }));
    }
    items = out;
    idx = Math.min(idx, Math.max(0, out.length - 1));
    let g = '';
    $('#palL').innerHTML = out.length ? out.map((it, k) => `${it.g !== g ? `<div class="pal-g">${(g = it.g)}</div>` : ''}<button class="pal-i" role="option" data-k="${k}" aria-selected="${k === idx}">${it.lead || icon(it.icon || 'dot', 's')}<span>${esc(it.label)}${it.sub ? ` <span class="mono ink4" style="font-size:11.5px">${esc(it.sub)}</span>` : ''}</span>${it.right ? `<span class="r">${esc(it.right)}</span>` : ''}</button>`).join('') : `<div class="s-empty" style="padding:24px;text-align:center">Nothing matches “${esc(raw)}”.</div>`;
    $('#palL [aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  };
  const close = () => { layer.innerHTML = ''; prev?.focus?.(); };
  const pick = (k) => { const it = items[k]; close(); it?.run(); };
  inp.addEventListener('input', () => { idx = 0; build(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = (idx + 1) % Math.max(1, items.length); build(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); idx = (idx - 1 + items.length) % Math.max(1, items.length); build(); }
    if (e.key === 'Enter') { e.preventDefault(); pick(idx); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  });
  $('#palL').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) pick(+b.dataset.k); });
  $('[data-wrap]').addEventListener('pointerdown', (e) => { if (e.target.matches('[data-wrap]')) close(); });
  build();
  inp.focus();
}

export function openShortcuts() {
  const prev = document.activeElement;
  const rows = [[`${MOD} K`, 'Search instruments, chats and commands'], [`${MOD} I`, 'Quick ask'], [`${MOD} J`, 'New chat'], [`${MOD} ⇧ F`, 'Markets'], [`${MOD} B`, 'Collapse sidebar'], ['/', 'Focus the prompt'], ['$', 'Pick an instrument while typing'], ['Enter', 'Send'], ['Shift Enter', 'New line'], ['Esc', 'Stop an answer, close a panel'], ['?', 'This list']];
  $('#layer').innerHTML = `<div class="pal-wrap" data-wrap><div class="pal" role="dialog" aria-modal="true" aria-labelledby="scT" style="width:min(480px,100%)"><div class="modal-h"><h2 id="scT">Keyboard shortcuts</h2><button class="ib sm" data-x aria-label="Close">${icon('x', 's')}</button></div><div style="padding:8px 18px 16px">${rows.map(([k, l]) => `<div style="display:flex;justify-content:space-between;gap:16px;padding:9px 0;border-bottom:1px solid var(--line);font-size:13.5px"><span class="ink2">${l}</span><span>${k.split(' ').map((x) => `<span class="kbd">${x}</span>`).join(' ')}</span></div>`).join('')}</div></div></div>`;
  const close = () => { $('#layer').innerHTML = ''; prev?.focus?.(); };
  $('[data-x]').onclick = close;
  $('[data-wrap]').addEventListener('pointerdown', (e) => { if (e.target.matches('[data-wrap]')) close(); });
  $('[data-wrap]').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  $('[data-x]').focus();
}

// ---------- Provenance drawer ----------
const KIND = { sim: ['sim', 'Simulated'], calc: ['ok', 'Computed'], sample: ['', 'Sample'], assumption: ['est', 'Interpretation'] };
const CHECK = { pass: ['check', 'var(--up)', 'Passed'], warn: ['alert', 'var(--warn)', 'Labelled'], fail: ['x', 'var(--down)', 'Failed'], off: ['dot', 'var(--ink-4)', 'Not used'] };

export function openCtx(tab, msgRef, hl = null) { Object.assign(state.ctx, { open: true, tab, msg: msgRef, hl, drv: tab === 'work' ? state.ctx.drv : null, check: null }); renderCtx(); }
/** Open the Working tab for a derivation; msgRef is optional. */
export function openWork(d, msgRef = null) { Object.assign(state.ctx, { open: true, tab: 'work', msg: msgRef, hl: null, drv: d, check: null }); renderCtx(); setTimeout(() => $('#ctx [data-ct="work"]')?.focus(), 30); }
export function closeCtx() { state.ctx.open = false; renderCtx(); }

export function renderCtx() {
  const el = $('#ctx');
  const scrim = $('#scrimCtx');
  el.classList.toggle('open', state.ctx.open);
  scrim.hidden = !state.ctx.open;
  if (!state.ctx.open) return;
  const [cid, mid] = state.ctx.msg || [];
  const c = convById(cid);
  const m = c?.msgs.find((x) => x.id === mid);
  const tabsFor = [...(state.ctx.drv ? [['work', 'Working']] : []), ...(m?.meta?.sources ? [['sources', 'Sources'], ['run', 'Run details'], ['checks', 'Checks']] : [])];
  if (state.ctx.tab === 'work' && state.ctx.drv) {
    el.innerHTML = `<div class="ctx-h"><div class="ctx-tabs" role="tablist">${tabsFor.map(([k, l]) => `<button class="ctx-tab" role="tab" data-ct="${k}" aria-selected="${k === 'work'}">${l}</button>`).join('')}</div><button class="ib sm" data-cx aria-label="Close panel">${icon('x', 's')}</button></div><div class="ctx-b">${renderDerivation(state.ctx.drv, state.ctx.check)}</div>`;
    return;
  }
  if (!m?.meta?.sources) { el.innerHTML = ''; return; }
  const a = agentById(m.meta.agent);
  const t = state.ctx.tab;
  let body = '';
  if (t === 'sources') {
    body = `<div class="ctx-sec"><h4>Cited in this answer</h4>${m.meta.sources.length ? m.meta.sources.map((s, k) => `<div class="src ${state.ctx.hl === k + 1 ? 'hl' : ''}" id="src${k + 1}"><span class="n">${k + 1}</span><div><b>${esc(s.title)}</b><div class="sm"><span>${esc(s.origin)}</span><span class="tag ${KIND[s.kind][0]}">${KIND[s.kind][1]}</span>${s.fresh ? `<span>${esc(s.fresh)}</span>` : ''}</div></div></div>`).join('') : '<p class="ink3" style="margin:0;font-size:13px">No sources were used for this reply.</p>'}</div>
      <div class="callout info">${icon('info', 's')}<div><strong>About the data</strong>Market figures come from a simulated feed generated in your browser. Portfolio figures come from a sample file. Nothing is fetched from the internet.</div></div>`;
  } else if (t === 'run') {
    const rp = RISK_PROFILES.find((x) => x.id === m.meta.risk);
    body = `<div class="ctx-sec"><h4>Agent and settings</h4><dl class="kv"><dt>Agent</dt><dd style="display:flex;justify-content:flex-end;align-items:center;gap:8px">${agentTile(a)}${esc(a.name)}</dd><dt>Effort</dt><dd>${esc(effortById(m.meta.effort).label)}${m.meta.think ? ' · extended thinking' : ''}</dd><dt>Risk profile</dt><dd>${esc(rp?.desc || '—')}</dd><dt>Model</dt><dd>${esc(rqLabel(rqById(m.meta.model)))} <span class="ink4">selected</span></dd><dt>Answered by</dt><dd>Scripted preview <span class="mono ink4">0.5.0-preview</span></dd><dt>Status</dt><dd><span class="tag sim">${icon('flask')}Prototype</span></dd></dl></div>
      <div class="ctx-sec"><h4>Where it ran</h4><dl class="kv"><dt>Processing</dt><dd>In this browser, scripted</dd><dt>Local model</dt><dd>Not running</dd><dt>Hosted model</dt><dd>Not running</dd><dt>Data left device</dt><dd>No</dd></dl></div>
      <div class="ctx-sec"><h4>Run</h4><dl class="kv"><dt>Run ID</dt><dd class="mono">${esc(m.meta.run)}</dd><dt>Finished</dt><dd class="mono">${esc(m.meta.at.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</dd><dt>Duration</dt><dd class="mono">${(m.meta.durationMs / 1000).toFixed(1)} s</dd></dl></div>
      <div class="callout warn">${icon('alert', 's')}<div><strong>Not a trained model’s answer</strong>The RQ models are in development. This reply was assembled from a research template; its figures were computed and checked.</div></div>`;
  } else {
    body = `<div class="ctx-sec"><h4>Verification</h4>${m.meta.checks.map((k) => { const [ic, col, lab] = CHECK[k.status]; return `<div class="chk"><span style="color:${col};padding-top:2px">${icon(ic, 's')}</span><div><b>${esc(k.label)}</b><p><span style="color:${col}">${lab}</span>${k.note ? ' · ' + esc(k.note) : ''}</p></div></div>`; }).join('')}</div>
      <div class="ctx-sec"><h4>Confidence</h4>${m.meta.conf ? `<div class="conf"><span class="cm">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= m.meta.conf ? 'on' : ''}"></i>`).join('')}</span><span>${m.meta.conf} of 5</span></div><p class="ink3" style="font-size:12.5px;margin:8px 0 0">Shown only where it can be justified. It weighs checked arithmetic against interpretation and simulated inputs.</p>` : '<p class="ink3" style="margin:0;font-size:13px">Not rated.</p>'}</div>`;
  }
  el.innerHTML = `<div class="ctx-h"><div class="ctx-tabs" role="tablist">${tabsFor.map(([k, l]) => `<button class="ctx-tab" role="tab" data-ct="${k}" aria-selected="${t === k}">${l}</button>`).join('')}</div><button class="ib sm" data-cx aria-label="Close panel">${icon('x', 's')}</button></div><div class="ctx-b">${body}</div>`;
  if (state.ctx.hl) $('#src' + state.ctx.hl)?.scrollIntoView({ block: 'nearest' });
}
function bindCtx() {
  $('#ctx').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ct]');
    if (t) { state.ctx.tab = t.dataset.ct; state.ctx.hl = null; renderCtx(); $(`[data-ct="${t.dataset.ct}"]`)?.focus(); }
    if (e.target.closest('[data-cx]')) closeCtx();
    if (e.target.closest('[data-rerun]') && state.ctx.drv) {
      const btn = e.target.closest('[data-rerun]');
      btn.disabled = true;
      btn.innerHTML = `<span class="skel" style="width:12px;height:12px;border-radius:50%;display:inline-block"></span>Re-running`;
      setTimeout(() => { state.ctx.check = recompute(state.ctx.drv); renderCtx(); $('#ctx [data-rerun]')?.focus(); }, 420);
    }
  });
  $('#scrimCtx').addEventListener('click', closeCtx);
  $('#scrimSide').addEventListener('click', closeDrawer);
}

export function initShell() {
  app.dataset.side = state.side;
  renderSide();
  bindSide();
  bindTop();
  bindCtx();
}
export { INSTRUMENTS };

// "+" in the phone bar: start something new.
function openPlus() {
  const I = [['add', 'addm', 'Add money'], ['send', 'send', 'Send'], ['request', 'request', 'Request']];
  openSheet({ label: 'New', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>New</h2><div class="more-g">${I.map(([k, ic, l]) => `<button class="more-i" data-new="${k}"><span class="qx-i">${icon(ic)}</span><span>${l}</span></button>`).join('')}
      <a class="more-i" href="#insights-goals" data-sh-close><span class="qx-i">${icon('target')}</span><span>Savings goal</span></a><a class="more-i" href="#ai" data-sh-close><span class="qx-i">${icon('chats')}</span><span>Chat</span></a><a class="more-i" href="#alerts" data-sh-close><span class="qx-i">${icon('bell')}</span><span>Alert</span></a></div></div>`,
    onMount(b) { b.addEventListener('click', (e) => { const n = e.target.closest('[data-new]'); if (n) openFlow(n.dataset.new); }); } }); // openFlow's sheet replaces this one
}
