// Quick ask: an always-there orb (bottom right on desktop, centre of the tab bar on phones) that
// opens a small chat panel. Ctrl/⌘ I toggles it from anywhere. The orb is pure CSS: three coloured
// lobes turning under a blur, faster while it listens or works. Answers come from services/quick.js.
import { esc, icon, store, toast } from '../lib/dom.js';
import { answer, SUGGEST } from '../services/quick.js';
import { startResearch } from '../services/research.js';
import { loadSample } from '../views/cashflow.js';
import { firstName } from '../services/account.js';
import { getFlow, goals } from '../views/cashflow.js';
import { state } from '../state.js';
import { session } from '../services/market.js';
import { avatarHTML, setAvatarState } from './avatars.js';
import { mandalaSVG } from './mandala.js';

/* Quick ask button.
   From Uiverse.io by Smit-Prajapati - https://uiverse.io/Smit-Prajapati/chatty-pug-36
   MIT License, Copyright (c) Smit-Prajapati (Smit Prajapati)
   Adapted: classes scoped as qb-*, divs as spans so it is valid inside a button, size set by --k
   (1 = the original 110 px), and the original's Twitter bird replaced with our own sparkle glyph. */
const SPARK = '<path d="M256 24c14 108 46 172 96 200 32 18 72 26 136 32-64 6-104 14-136 32-50 28-82 92-96 200-14-108-46-172-96-200-32-18-72-26-136-32 64-6 104-14 136-32 50-28 82-92 96-200z"/><path d="M412 60c4 30 13 48 27 56 9 5 20 7 38 9-18 2-29 4-38 9-14 8-23 26-27 56-4-30-13-48-27-56-9-5-20-7-38-9 18-2 29-4 38-9 14-8 23-26 27-56z" opacity=".75"/>';
const qbInner = `<span class="qb-bc"><span class="qb-main"><span class="qb-inner"><span class="qb-back"></span><span class="qb-front"><svg class="qb-svg" viewBox="0 0 512 512" aria-hidden="true">${SPARK}</svg></span></span><span class="qb-glass"><span class="qb-back"></span><span class="qb-front"></span></span></span><span class="qb-bloom qb-bloom1"></span><span class="qb-bloom qb-bloom2"></span></span>`;
export const bloomBtn = ({ k = 1, label = 'Quick ask', attrs = '', cls = '' } = {}) => `<button type="button" class="qb ${cls}" style="--k:${k}" aria-label="${esc(label)}" ${attrs}>${qbInner}</button>`;
export const bloomMark = (k = 0.3, cls = '') => `<span class="qb qb-mark ${cls}" style="--k:${k}" aria-hidden="true">${qbInner}</span>`;

// The assistant's face: the Resolute R avatar (box eyes, gold field). Old orb sizes and states map onto it.
const OS = { sm: 26, md: 34, lg: 116 }, OST = { idle: 'idle', think: 'thinking', listen: 'listening', done: 'done', write: 'writing' };
export const orb = (size = 'md', st = 'idle') => avatarHTML('resolute', { size: OS[size] || 34, state: OST[st] || 'idle' });

let panel, fab, open = false, log = [], busy = false, rec = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const MODK = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

export function card(c) {
  if (!c) return '';
  if (c.type === 'figure') return `<div class="qa-card qa-fig"><span>${esc(c.label)}</span><b class="num">${esc(c.value)}</b><small>${esc(c.sub || '')}</small></div>`;
  if (c.type === 'list') return `<div class="qa-card">${c.rows.map(([a, b]) => `<div class="qa-li"><span>${esc(a)}</span><b class="num">${esc(b)}</b></div>`).join('')}</div>`;
  if (c.type === 'bars') { const max = Math.max(...c.rows.map((r) => r[1])); return `<div class="qa-card">${c.rows.map(([l, v, s]) => `<div class="qa-bar"><span>${esc(l)}</span><i style="--w:${(v / max * 100).toFixed(1)}%"></i><b class="num">${esc(s)}</b></div>`).join('')}</div>`; }
  if (c.type === 'spark') {
    const p = c.pts, lo = Math.min(...p), hi = Math.max(...p), W = 300, H = 70;
    const d = p.map((v, i) => `${(i / (p.length - 1) * W).toFixed(1)},${(H - 4 - (v - lo) / (hi - lo || 1) * (H - 8)).toFixed(1)}`).join(' ');
    return `<div class="qa-card qa-sp"><div class="qa-li"><span>${esc(c.name)}</span><b class="num ${c.pct >= 0 ? 'up' : 'down'}">${esc(c.value)}</b></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Today's price path"><polyline points="${d}" class="${c.pct >= 0 ? 'up' : 'down'}"/></svg></div>`;
  }
  return '';
}
export const work = (w) => (w?.length ? `<details class="qa-work"><summary>How this was worked out</summary>${w.map(([l, f, r]) => `<div><span>${esc(l)}</span><code>${esc(f)}</code><b class="num">${esc(r)}</b></div>`).join('')}</details>` : '');
export const acts = (a, i) => `<div class="qa-acts">${(a || []).map((x, k) => `<button class="btn sm ${k ? '' : 'gilt'}" data-qa-act="${i}:${k}">${esc(x.label)}</button>`).join('')}</div>`;

const SUG = [
  ['Where did my money go?', 'wallet', 'Your statement'],
  ['How much is left over each month?', 'coin', 'Your statement'],
  ['What do my goals need?', 'target', 'Your goals'],
  ['How is the FTSE 100 today?', 'markets', 'Simulated feed'],
];
// The brand mandala round the button: Himalaya ridge, compass in Nepali digits, Dhaka band. Drawn once.
let MD = null;
const RINGS = () => (MD ||= `<div class="qa-md" aria-hidden="true">${mandalaSVG({ size: 320, r0: 60, id: 'qam' })}</div>`);

function ctx() {
  const f = getFlow(), g = goals().length, al = state.alerts.filter((x) => !x.fired).length;
  const c = (on, ic, l) => `<span class="qa-cx ${on ? 'on' : ''}">${icon(on ? 'check' : ic, 's')}${l}</span>`;
  return `<div class="qa-ctx" aria-label="What Quick ask can read">${c(!!f, 'file', f ? 'Statement loaded' : 'No statement')}${c(g > 0, 'target', `${g} goal${g === 1 ? '' : 's'}`)}${c(al > 0, 'bell', `${al} alert${al === 1 ? '' : 's'}`)}<span class="qa-cx sim"><i></i>Markets simulated</span></div>`;
}

function body() {
  if (!log.length) {
    const part = session().part.toLowerCase().includes('morning') ? 'Good morning' : session().part.toLowerCase().includes('afternoon') ? 'Good afternoon' : 'Good evening';
    return `<div class="qa-empty">
      <div class="qa-hero ${rec ? 'live' : ''}">${RINGS()}${bloomBtn({ k: 1, label: SR ? 'Talk to Quick ask' : 'Start typing', attrs: 'data-qa-hero', cls: rec ? 'qb-live' : '' })}</div>
      ${rec ? '<div class="qa-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><p class="qa-lis">Listening… speak your question</p>' : ''}
      <p class="np-hi"><span class="deva" lang="ne">नमस्ते</span> · Namaste</p>
      <h2>${part}${firstName() ? ', ' + esc(firstName()) : ''}</h2>
      <p>Ask about your money. Answers are worked out from your own figures, here in this tab.</p>
      ${ctx()}
      <div class="qa-sugs">${SUG.map(([q, ic, src]) => `<button class="qa-sug" data-qa-sug="${esc(q)}"><span class="qa-si">${icon(ic, 's')}</span><span>${esc(q)}<small>${esc(src)}</small></span></button>`).join('')}</div>
      <p class="qa-hint">${SR ? 'Tap the button to talk · ' : ''}<span class="kbd">${MODK} I</span> opens this anywhere</p></div>`;
  }
  return log.map((m, i) => m.me ? `<div class="qa-me">${esc(m.text)}</div>`
    : `<div class="qa-ai">${orb('sm', 'idle')}<div class="qa-ans">
        <div class="qa-ah"><b>${esc(m.a.topic || 'Answer')}</b>${m.a.src ? `<span class="qa-src">${esc(m.a.src)}${m.ms != null && m.a.ev === 'computed' ? ` · ${m.ms < 1 ? '<1' : Math.round(m.ms)} ms` : ''}</span>` : ''}${m.a.ev === 'computed' ? '<span class="evk evk-computed"><i></i>Computed</span>' : m.a.ev === 'interp' ? '<span class="evk evk-interp"><i></i>Guidance</span>' : ''}</div>
        <p>${esc(m.a.text)}</p>${card(m.a.card)}${acts(m.a.actions, i)}${work(m.a.work)}</div></div>`).join('');
}
function draw() {
  if (!panel) return;
  panel.querySelector('.qa-b').innerHTML = body();
  const b = panel.querySelector('.qa-b'); b.scrollTop = log.length ? b.scrollHeight : 0;
}

function send(text) {
  text = text.trim(); if (!text || busy) return;
  // Answers are worked out in one synchronous pass; show them at once, with the real time taken.
  const t0 = performance.now(), a = answer(text), ms = performance.now() - t0;
  log.push({ me: true, text }, { a, ms }); draw(); setOrb('done');
}
// The header face shows what Quick ask is really doing: listening while the mic is on, a happy blink when
// an answer lands, idle otherwise.
let doneT = 0;
function setOrb(st) {
  const v = { listen: 'listening', done: 'done' }[st] || 'idle', h = panel?.querySelector('.qa-h');
  if (v === 'idle' && h?.querySelector('.rqa')?.dataset.state === 'done') return; // let the happy blink finish
  clearTimeout(doneT); setAvatarState(h, v);
  if (v === 'done') doneT = setTimeout(() => setAvatarState(panel?.querySelector('.qa-h'), rec ? 'listening' : 'idle'), 1800);
}

function onClick(e) {
  const s = e.target.closest('[data-qa-sug]'); if (s) { send(s.dataset.qaSug); return; }
  if (e.target.closest('[data-qa-x]')) { toggle(false); return; }
  if (e.target.closest('[data-qa-new]')) { log = []; draw(); return; }
  if (e.target.closest('[data-qa-mic]')) { mic(); return; }
  if (e.target.closest('[data-qa-hero]')) { if (SR) mic(); else panel.querySelector('#qaIn')?.focus(); return; }
  if (e.target.closest('[data-qa-voice]')) { store.set('voiceok', e.target.closest('[data-qa-voice]').dataset.qaVoice === 'yes'); panel.querySelector('.qa-consent')?.remove(); if (store.get('voiceok')) mic(); return; }
  const a = e.target.closest('[data-qa-act]');
  if (a) {
    const [i, k] = a.dataset.qaAct.split(':').map(Number), x = log[i].a.actions[k];
    if (x.do === 'sample') { loadSample(); const q = [...log].reverse().find((m) => m.me)?.text; toast('Invented statement loaded for this tab'); if (q) send(q); return; }
    if (x.go) { toggle(false); location.hash = x.go.slice(1); return; }
    if (x.research) { toggle(false); startResearch(x.research); }
  }
}

function mic() {
  if (!SR) return;
  if (rec) { rec.stop(); return; }
  if (!store.get('voiceok')) {
    if (panel.querySelector('.qa-consent')) return;
    panel.querySelector('.qa-f').insertAdjacentHTML('beforebegin', `<div class="qa-consent">${icon('alert', 's')}<p>Voice typing uses your browser’s speech service, which may send the audio to its maker (Google or Apple). Your typed questions stay here.</p><div><button class="btn sm gilt" data-qa-voice="yes">Use voice</button><button class="btn sm ghost" data-qa-voice="no">Not now</button></div></div>`);
    return;
  }
  rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = true;
  const inp = panel.querySelector('#qaIn');
  rec.onresult = (ev) => { inp.value = [...ev.results].map((r) => r[0].transcript).join(''); if (ev.results[ev.results.length - 1].isFinal) { const t = inp.value; inp.value = ''; send(t); } };
  rec.onend = () => { rec = null; panel?.classList.remove('listening'); setOrb('idle'); if (!log.length) draw(); };
  rec.onerror = (ev) => { if (ev.error !== 'aborted') toast(ev.error === 'not-allowed' ? 'Microphone access was blocked' : 'Voice typing stopped', 'err'); };
  panel.classList.add('listening'); setOrb('listen'); rec.start(); if (!log.length) draw();
}

export function askQuick(q) { toggle(true); send(q); }

export function toggle(force) {
  open = force ?? !open;
  panel.hidden = !open; panel.classList.toggle('on', open);
  fab.setAttribute('aria-expanded', String(open)); fab.closest('.qa-fab')?.classList.toggle('open', open);
  document.querySelectorAll('[data-qa-open]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  if (open) { draw(); setTimeout(() => panel.querySelector('#qaIn')?.focus(), 60); }
  else { rec?.stop(); }
}

export function initQuickAsk() {
  const fw = document.createElement('div');
  fw.className = 'qa-fab'; fw.innerHTML = `<span class="qa-fab-l">Quick ask <span class="kbd">${MODK} I</span></span>${bloomBtn({ k: 0.56, label: `Quick ask (${MODK} I)`, attrs: 'aria-expanded="false"' })}`;
  fab = fw.querySelector('.qb');
  fab.onclick = () => toggle();
  panel = document.createElement('section');
  panel.className = 'qa'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Quick ask');
  panel.innerHTML = `<header class="qa-h">${avatarHTML('resolute', { size: 30, label: 'Resolute AI' })}<div class="qa-tt"><b>Quick ask</b><small>Rules over your own figures</small></div><span class="qa-k">${MODK} I</span><button class="ib sm" data-qa-new title="New question" aria-label="Clear conversation">${icon('plus', 's')}</button><button class="ib sm" data-qa-x aria-label="Close quick ask">${icon('x', 's')}</button><span class="dhaka thin" aria-hidden="true"></span></header>
    <div class="qa-b" aria-live="polite"></div>
    <form class="qa-f"><input id="qaIn" autocomplete="off" placeholder="Ask about your money…" aria-label="Your question">${SR ? `<button type="button" class="ib qa-mic" data-qa-mic aria-label="Voice typing">${icon('mic', 's')}</button>` : ''}<button class="qa-go" aria-label="Ask">${icon('send', 's')}</button></form>
    <p class="qa-foot">Rules over your own figures. Nothing here is personal advice.</p>`;
  panel.addEventListener('click', onClick);
  panel.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); const i = panel.querySelector('#qaIn'); send(i.value); i.value = ''; });
  document.body.append(fw, panel);
  window.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') { e.preventDefault(); toggle(); return; }
    if (open && e.key === 'Escape') { e.stopImmediatePropagation(); toggle(false); fab.focus(); }
  }, true);
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-qa-open]'); if (b) { e.preventDefault(); toggle(); } });
  window.addEventListener('hashchange', () => { if (open && !panel.contains(document.activeElement)) toggle(false); });
}

// Phone tab bar: Home, Cash flow, the Ask orb, Markets, Menu.
// Phone tab bar: a floating pill. The highlight slides to the current tab; the Ask button sits in the middle.
const TABS = [['home', 'home', 'Home'], ['invest', 'markets', 'Invest'], ['payments', 'swap', 'Payments'], ['rewards', 'star', 'Rewards'], ['ai', 'ai', 'Ask']];
const TAB_OF = { insights: 'home', cashflow: 'home', money: 'home', alerts: 'home', markets: 'invest', asset: 'invest', forecasts: 'invest', cards: 'rewards', chat: 'ai', library: 'ai' };
export function tabbarHTML() {
  const t = ([h, ic, l]) => `<a href="#${h}" class="tb-i" data-tab="${h}">${ic === 'ai' ? `<span class="tb-r" aria-hidden="true">R</span>` : icon(ic)}<span>${l}</span></a>`;
  return `<nav class="tabbar" aria-label="Main"><span class="tb-ind" aria-hidden="true"></span>${TABS.map(t).join('')}</nav>`;
}
export function syncTabbar(host, route) {
  if (!host) return;
  if (!host.querySelector('.tabbar')) host.innerHTML = tabbarHTML();
  const cur = TAB_OF[route] || route, ind = host.querySelector('.tb-ind');
  let on = null;
  host.querySelectorAll('[data-tab]').forEach((a) => { const me = a.dataset.tab === cur; if (me) { a.setAttribute('aria-current', 'page'); on = a; } else a.removeAttribute('aria-current'); });
  const place = () => { if (!on || !on.offsetParent) { ind.style.opacity = '0'; return; } ind.style.opacity = '1'; ind.style.width = on.offsetWidth + 'px'; ind.style.transform = `translateX(${on.offsetLeft}px)`; };
  requestAnimationFrame(place);
  if (!host._rs) { host._rs = true; window.addEventListener('resize', () => syncTabbar(host, document.body.dataset.route)); }
}
