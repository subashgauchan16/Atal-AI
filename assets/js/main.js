// Entry point: routing on the URL hash, global shortcuts, live ticks and alerts.
import { $, toast, closeMenu, menuOpen } from './lib/dom.js';
import { state, subscribe, log, emit } from './state.js';
import { initShell, renderSide, updateSideQuotes, openPalette, openShortcuts, toggleSide, closeDrawer, closeCtx, renderCtx } from './ui/shell.js';
import { refreshBars, focusComposer } from './ui/composer.js';
import { onTick, byId, fmtPx, quote } from './services/market.js';
import { stop } from './services/research.js';
import * as home from './views/home.js';
import * as chat from './views/chat.js';
import * as markets from './views/markets.js';
import * as asset from './views/asset.js';
import * as agents from './views/agents.js';
import * as library from './views/library.js';
import * as models from './views/models.js';
import * as diagnostics from './views/diagnostics.js';
import * as risk from './views/risk.js';
import * as portfolio from './views/portfolio.js';
import * as forecasts from './views/forecasts.js';
import * as settingsView from './views/settings.js';
import * as connectors from './views/connectors.js';
import * as plugins from './views/plugins.js';
import * as trustCentre from './views/trust-centre.js';
import * as money from './views/money.js';
import * as cashflow from './views/cashflow.js';
import * as alertsView from './views/alerts.js';
import * as plans from './views/plans.js';
import * as profile from './views/profile.js';
import * as payments from './views/payments.js';
import * as ai from './views/ai.js';
import * as cards from './views/cards.js';
import * as rewards from './views/rewards.js';
import * as invest from './views/invest.js';
import * as passport from './views/passport.js';
import { initChrome } from './ui/chrome.js';
import { showOnboarding } from './views/onboarding.js';
import { initQuickAsk, syncTabbar } from './ui/quickask.js';
import { sweepOk } from './ui/originkit.js';
import { syncDock } from './ui/dock.js';
import { initSegThumbs } from './ui/segthumb.js';
import { closeSheet } from './ui/sheet.js';
import { showAuth } from './views/auth.js';
import { settings, applySettings, signedIn, signOut, isGuest } from './services/account.js';
import { resolveDue, tracker } from './services/forecasts.js';
import { mandalaSVG } from './ui/mandala.js';

const VIEWS = { home, chat, markets, asset, agents, library, models, diagnostics, risk, portfolio, forecasts, settings: settingsView, connectors, plugins, trust: trustCentre, money, cashflow, alerts: alertsView, plans, profile, payments, ai, insights: cashflow, cards, rewards, invest, passport };
const TITLES = { passport: 'Passport · Resolute AI', cards: 'Cards · Resolute AI', rewards: 'Rewards · Resolute AI', invest: 'Invest · Resolute AI', profile: 'You · Resolute AI', payments: 'Payments · Resolute AI', ai: 'Resolute AI · Assistant', insights: 'Insights · Resolute AI', home: 'Resolute AI', markets: 'Markets · Resolute AI', agents: 'Agents · Resolute AI', library: 'Chats · Resolute AI', models: 'Models · Resolute AI', diagnostics: 'Diagnostics · Resolute AI', risk: 'Risk · Resolute AI', portfolio: 'My portfolio · Resolute AI', forecasts: 'Forecasts · Resolute AI', settings: 'Settings · Resolute AI', connectors: 'Connectors · Resolute AI', plugins: 'Plugins · Resolute AI', trust: 'Trust centre · Resolute AI', money: 'Money tools · Resolute AI', cashflow: 'Cash flow · Resolute AI', alerts: 'Alerts · Resolute AI', plans: 'AI plans · Resolute AI' };
let current = null;

function parse() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('c-')) return { name: 'chat', arg: h.slice(2) };
  if (h.startsWith('asset-')) return { name: 'asset', arg: h.slice(6) };
  if (h.startsWith('markets')) return { name: 'markets', arg: h.split('-')[1] || null };
  if (VIEWS[h] && h !== 'chat' && h !== 'asset') return { name: h, arg: null };
  const [pre, ...rest] = h.split('-');
  if (rest.length && VIEWS[pre] && pre !== 'chat' && pre !== 'asset') return { name: pre, arg: rest.join('-') };
  return { name: 'home', arg: null };
}

function route() {
  try { current?.unmount?.(); } catch (e) { console.error(e); }
  closeMenu(); closeDrawer(); closeSheet(true);
  if (state.ctx.open) closeCtx();
  state.route = parse();
  const canvas = $('#canvas');
  canvas.onscroll = null;
  canvas.scrollTop = 0;
  $('#top').onclick = null;
  $('#layer').innerHTML = '';
  renderSide();
  syncTabbar(document.getElementById('tabbar'), state.route.name);
  syncDock(state.route.name);
  document.body.dataset.route = state.route.name;
  const host = document.createElement('div');
  host.className = 'view';
  canvas.replaceChildren(host);
  const v = VIEWS[state.route.name];
  try { current = v.mount(host, state.route.arg) || {}; stagger(host); sweepOk(); }
  catch (e) {
    console.error(e);
    host.innerHTML = `<div class="home"><div class="callout err" role="alert"><div><strong>This section failed to load.</strong>Reload the page. The error is in the browser console.</div></div></div>`;
    current = {};
  }
  const r = state.route;
  document.title = r.name === 'asset' ? `${byId[r.arg]?.name || 'Instrument'} · Resolute AI` : r.name === 'chat' ? `${state.convs.find((c) => c.id === r.arg)?.title || 'Research'} · Resolute AI` : TITLES[r.name];
}

subscribe((what) => {
  if (what === 'all') { route(); return; }
  if (what === 'diag') { current?.update?.('diag'); return; }
  if (what === 'composer') { refreshBars(); current?.update?.('composer'); return; }
  renderSide();
  if (what === 'streaming') refreshBars();
  current?.update?.(what);
  if (state.ctx.open) renderCtx();
});

onTick((ids) => {
  updateSideQuotes(ids);
  resolveDue(tracker.real); // the real record is empty until a tested model is connected
  for (const a of state.alerts) {
    if (a.fired || !ids.includes(a.inst)) continue;
    const p = quote(a.inst).price;
    if ((a.dir === 'below' && p < a.level) || (a.dir === 'above' && p > a.level)) {
      a.fired = new Date();
      const i = byId[a.inst];
      if (settings.notifyAlerts) toast(`Alert: ${i.name} ${a.dir === 'below' ? 'fell below' : 'rose above'} ${fmtPx(i, a.level)} (now ${fmtPx(i, p)})`);
      log({ level: 'ok', title: 'Alert fired', detail: `${i.name} ${a.dir} ${fmtPx(i, a.level)}` });
    }
  }
});

const typing = (el) => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if ($('#layer').children.length && e.key !== 'Escape') return;
  const k = e.key.toLowerCase();
  if (mod && k === 'k') { e.preventDefault(); openPalette(); return; }
  if (mod && e.shiftKey && k === 'f') { e.preventDefault(); location.hash = 'markets'; return; }
  if (mod && k === 'j') { e.preventDefault(); location.hash = 'ai'; setTimeout(focusComposer, 60); return; }
  if (mod && k === 'b') { e.preventDefault(); toggleSide(); return; }
  if (e.key === 'Escape') {
    if ($('#layer').children.length) { $('#layer').innerHTML = ''; return; }
    if (menuOpen()) { closeMenu(); return; }
    if (stop()) return;
    if (state.ctx.open) { closeCtx(); return; }
    if (state.drawer) { closeDrawer(); return; }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.dvl')) { e.preventDefault(); e.target.click(); return; }
  if (typing(e.target) || mod || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); if (!focusComposer()) { location.hash = 'ai'; setTimeout(focusComposer, 60); } return; }
  if (e.key === '?') { e.preventDefault(); openShortcuts(); }
});

applySettings();
initShell();
initQuickAsk();
initSegThumbs();
initChrome();
{ const tb = document.createElement('div'); tb.id = 'tabbar'; document.body.appendChild(tb); tb.addEventListener('click', (e) => { if (e.target.closest('[data-tb-menu]')) toggleSide(); }); }
window.addEventListener('hashchange', route);
route();
const afterAuth = () => { emit('all'); if (!isGuest() && !settings.onboarded) showOnboarding(); };
if (!signedIn()) showAuth(afterAuth); else if (!isGuest() && !settings.onboarded) showOnboarding();
intro();
window.addEventListener('rq:setup', () => showOnboarding());

window.addEventListener('rq:signout', () => {
  signOut();
  location.hash = 'home';
  showAuth(afterAuth);
  toast('Signed out');
});
window.addEventListener('rq:signin', (e) => showAuth(afterAuth, e.detail === 'signup' ? 'signup' : 'signin'));

// Brand intro: the mandala assembles round the emblem once per browser session, then gets out of the way.
function intro() {
  const el = $('#boot');
  if (!el) return;
  let seen = false;
  try { seen = sessionStorage.getItem('rqai2:intro') === '1'; sessionStorage.setItem('rqai2:intro', '1'); } catch { /* storage unavailable */ }
  if (seen || !settings.intro) { el.remove(); return; }
  const quiet = settings.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelector('.boot-in').insertAdjacentHTML('afterbegin', mandalaSVG({ size: 720, r0: 82, id: 'bt' }));
  el.classList.add('play');
  let gone = false;
  const done = () => {
    if (gone) return; gone = true;
    el.classList.add('out');
    setTimeout(() => el.remove(), 420);
    document.removeEventListener('keydown', done, true);
  };
  setTimeout(done, quiet ? 350 : 1900);
  el.addEventListener('click', done);
  document.addEventListener('keydown', done, true);
}
log({ level: 'ok', title: 'Session started', detail: 'Interface loaded · simulated feed ticking · scripted answers' });

// Motion: the first screenful of a new page arrives in a short, staggered sequence (opacity and
// transform only, so nothing shifts). Re-renders inside a page are not animated. Reduced motion skips it.
function stagger(host) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion')) return;
  const box = host.querySelector('.home.pm, .page, .home') || host;
  [...box.children].slice(0, 9).forEach((el, i) => { el.classList.add('stg'); el.style.setProperty('--i', i); el.addEventListener('animationend', () => el.classList.remove('stg'), { once: true }); });
}
