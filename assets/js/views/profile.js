// Profile: who you are, your plan, your model, and every setting grouped the way a banking app groups
// them. Nothing here invents account numbers: payments are a labelled future step.
import { esc, icon, fmt } from '../lib/dom.js';
import { stamps, privileges } from '../services/rewards.js';
import { aiPlan } from '../services/aiplan.js';
import { home } from '../services/currency.js';
import { state } from '../state.js';
import { renderTop, afterPick } from '../ui/shell.js';
import { session, isGuest, displayName, initials, settings } from '../services/account.js';
import { edition } from '../ui/trust.js';
import { summary, PLAN } from '../services/usage.js';
import { rqById, rqLabel } from '../services/sample-data.js';
import { avatarHTML } from '../ui/avatars.js';
import { openModelPicker } from '../ui/picker.js';
import { mandalaSVG } from '../ui/mandala.js';
import { getFlow, goals } from './cashflow.js';
import { hidden, setHidden } from '../ui/money.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { toast } from '../lib/dom.js';

const row = (href, ic, t, sub = '', right = '', extra = '') => `<a class="pf-r" href="${href}" ${extra}><span class="pf-ic">${icon(ic)}</span><span class="pf-t"><b>${esc(t)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}<span class="pf-ch">${icon('chevr', 's')}</span></a>`;
const btnRow = (act, ic, t, sub = '', right = '') => `<button type="button" class="pf-r" data-pf="${act}"><span class="pf-ic">${icon(ic)}</span><span class="pf-t"><b>${esc(t)}</b>${sub ? `<small>${sub}</small>` : ''}</span>${right}<span class="pf-ch">${icon('chevr', 's')}</span></button>`;
const group = (title, rows) => `<section class="pf-g" aria-label="${esc(title)}"><h2>${esc(title)}</h2><div class="pf-l">${rows}</div></section>`;

export function mount(host) {
  renderTop({ left: '<b>You</b>', finance: true });
  const draw = () => { host.innerHTML = html(); };
  draw();
  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pf]');
    if (!b) return;
    const k = b.dataset.pf;
    if (k === 'model') openModelPicker({ onPick: () => { afterPick(); draw(); } });
    if (k === 'signout') confirmOut();

    if (k === 'signin') window.dispatchEvent(new CustomEvent('rq:signin', { detail: 'signup' }));
  });
  host.addEventListener('change', (e) => { if (e.target.matches('[data-pfhide]')) { setHidden(e.target.checked); toast(e.target.checked ? 'Balance hidden on Home' : 'Balance shown on Home'); } });
  return {};
}

function html() {
  const s = session() || {}, guest = isGuest(), name = displayName() || 'Guest', ed = edition();
  const handle = guest ? 'Not signed in' : (s.email ? '@' + s.email.split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '') : '');
  const u = summary(), m = rqById(state.composer.model), f = getFlow(), g = goals().length;
  const since = s.at ? new Date(s.at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '';
  return `<div class="home pf">
    <header class="pf-hd">
      <div class="pf-md" aria-hidden="true">${mandalaSVG({ size: 420, r0: 60, id: 'pfm' })}</div>
      <div class="pf-av" aria-hidden="true"><span>${esc(guest ? '·' : initials())}</span></div>
      <h1 class="pf-name">${esc(name)}</h1>
      ${handle ? `<p class="pf-handle">${esc(handle)}</p>` : ''}
      <div class="pf-chips"><span class="pf-chip gold">${icon('globe', 's')}Passport · ${stamps().length} stamp${stamps().length === 1 ? '' : 's'}</span><span class="pf-chip">${icon(ed.icon, 's')}${esc(ed.name)}</span>${since ? `<span class="pf-chip">Since ${esc(since)}</span>` : ''}</div>
      ${guest ? `<button class="btn gilt" data-pf="signin">${icon('user', 's')}Create an account</button>` : `<a class="btn ghost sm" href="#settings-account">${icon('edit', 's')}Edit details</a>`}
      <span class="dhaka pf-dk" aria-hidden="true"></span>
    </header>

    <div class="pf-tiles">
      <button type="button" class="pf-tile" data-pf="model">${avatarHTML(m.id, { size: 44 })}<span><small>Your model</small><b>${esc(rqLabel(m))}</b><em>Preview · tap to change</em></span></button>
      <a class="pf-tile" href="#plans"><span class="pf-ti">${icon('coin')}</span><span><small>${esc(PLAN.name)} · credits <span class="tag sim">Example</span></small><b class="num">${fmt(u.left, 0)} left</b><em>of ${fmt(u.allowance, 0)} · renews on the 1st</em></span></a>
    </div>

    ${group('Money', row('#insights', 'pie', 'Statement and insights', f ? 'A statement is loaded in this tab' : 'No statement loaded') +
      row('#insights-goals', 'target', 'Savings goals', `${g} goal${g === 1 ? '' : 's'}`) +
      row('#payments', 'swap', 'Payments', 'Demo: no money moves') +
      row('#insights-nepal', 'globe', 'Pay from Nepal planner', 'Fees, limits and paperwork, worked out') +
      row('#passport', 'globe', 'Resolute Passport', `${stamps().length} stamp${stamps().length === 1 ? '' : 's'} · ${privileges().length} place${privileges().length === 1 ? '' : 's'} with privileges · private`) +
      `<div class="pf-r pf-soon" aria-disabled="true"><span class="pf-ic">${icon('send')}</span><span class="pf-t"><b>Account and transfers</b><small>Planned: a UK account and Nepal–UK transfers, through a licensed partner. Not available in this build.</small></span><span class="tag">Planned</span></div>`)}

    ${group('Assistant', btnRow('model', 'models', 'Model', esc(rqLabel(m)) + ' · preview', '') +
      row('#plans', 'star', 'AI plan', `${esc(PLAN.name)} · ${aiPlan().id === 'plus' ? 'advanced reasoning on' : 'see AI Plus'}`) +
      row('#settings-assistant', 'sliders', 'Answer style', 'Length, effort and memory') +
      row('#library', 'library', 'Chats', `${state.convs.length} in this session`) +
      row('#connectors', 'db', 'Connected data', 'Market data and apps'))}

    ${group('Security and privacy', row('#settings-security', 'lock', 'Security', settings.twoStep ? 'Two-step sign-in on' : 'Two-step sign-in off') +
      row('#settings-privacy', 'shield', 'Data and privacy', `Chats kept ${esc(settings.retention)} days · export or delete`) +
      row('#trust', 'eye', 'Trust centre', 'How each edition is designed to handle your data (prototype)'))}

    ${group('Preferences', `<div class="pf-r pf-sw"><span class="pf-ic">${icon(hidden() ? 'eyeoff' : 'eye')}</span><span class="pf-t"><b id="pfHide">Hide balance on Home</b><small>Shows dots until you tap the eye</small></span><label class="switch"><span class="sr">Hide balance on Home</span><input type="checkbox" data-pfhide ${hidden() ? 'checked' : ''}><span class="tr"></span></label></div>` +
      row('#settings-appearance', 'coin', 'Currency and region', `${home().name} (${home().code}) · change in Settings`))}

    ${group('App', row('#settings-appearance', 'wand', 'Appearance and accessibility', 'Reduced motion, intro and crest') +
      row('#settings-notifications', 'bell', 'Notifications', settings.notifyAlerts ? 'Alerts on' : 'Alerts off') +
      row('#plugins', 'grid', 'Plugins', 'Including नेपाली (Nepali) labels') +
      row('#settings-about', 'info', 'Help and about', 'What is real in this build'))}

    ${group('Explore', row('#markets', 'markets', 'Markets', 'Simulated prices') + row('#forecasts', 'target', 'Forecasts', 'Track calls against outcomes') + row('#agents', 'agents', 'Agents', 'Research assistants') + row('#models', 'models', 'RQ models', 'The model family and what each is for'))}

    ${guest ? '' : `<button type="button" class="pf-out" data-pf="signout">${icon('out', 's')}Sign out</button>`}
    <p class="pf-foot">Resolute AI preview · answers come from scripted research over simulated data · not financial advice</p>
  </div>`;
}

function confirmOut() {
  openSheet({ label: 'Sign out', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Sign out?</h2><p>Your settings stay in this browser. A statement loaded in this tab is cleared when the page reloads.</p><div class="fl-go"><button class="btn lg danger" data-yes>Sign out</button><button class="btn lg ghost" data-sh-close>Stay signed in</button></div></div>`,
    onMount(b) { b.querySelector('[data-yes]').addEventListener('click', () => { closeSheet(true); window.dispatchEvent(new Event('rq:signout')); }); } });
}
