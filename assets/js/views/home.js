// Home: your money first, in a banking app's shape. A full-width header with the balance large and
// centred, an Accounts pill and four round quick actions; then panels sized to their content:
// reminders, the AI brief, recent transactions, spending and goals. Every figure comes from the
// statement you loaded (or the labelled invented one); payments are demos and say so.
import { esc, icon, store } from '../lib/dom.js';
import { state } from '../state.js';
import { renderTop } from '../ui/shell.js';
import { getFlow, loadSample, flowSource, flowIsSample, catName } from './cashflow.js';
import { avatarHTML } from '../ui/avatars.js';
import { mandalaSVG } from '../ui/mandala.js';
import { openFlow } from '../ui/flows.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { openAsk } from '../ui/asksheet.js';
import { openNotifications } from '../ui/notify.js';
import { openRequests, gbpP } from '../services/payments.js';
import { ENGINE } from '../services/ai-service.js';
import { reducedMotion } from '../ui/spring.js';
import { money, hidden, setHidden, sourceTag, recent, txRow, openTxn, spending, spendBar, goals, goalCard, countUp } from '../ui/money.js';
import { cardHTML } from '../ui/cardart.js';
import { homeCode, home } from '../services/currency.js';
import { goWithCard } from '../ui/cardnav.js';
import { cardState } from '../services/cards.js';
import { designById, chosen } from '../services/rewards.js';

let MD = null, txs = [];
const short = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const ord = (n) => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const titled = (k) => k.charAt(0) + k.slice(1).toLowerCase();

function headerHTML() {
  const f = getFlow(), s = flowSource(), hide = hidden();
  MD ||= mandalaSVG({ size: 520, r0: 96, id: 'hx' });
  const bal = f?.lastBal;
  return `<div class="hx-md" aria-hidden="true">${MD}</div>
    <span class="hx-acct">${s ? (flowIsSample() ? 'Invented statement' : 'Your statement') : 'No account connected'} · ${homeCode()}${bal != null ? `<button class="hx-eye" data-hide aria-pressed="${hide}" aria-label="${hide ? 'Show balance' : 'Hide balance'}">${icon(hide ? 'eyeoff' : 'eye', 's')}</button>` : ''}</span>
    <b class="hx-bal num" ${bal != null ? 'data-bal' : ''}>${bal == null ? `${esc(home().sym.trim())} —` : hide ? '<span class="mask">••••••</span>' : esc(money(bal))}</b>
    <span class="hx-sub">${f ? (bal != null ? `Closing balance on ${short(f.rows.at(-1).date)} ${f.rows.at(-1).date.getFullYear()}` : 'This statement has no balance column') : 'Load a statement to see your balance here'}</span>
    <button class="hx-pill" data-accts aria-haspopup="dialog">${icon('bank', 's')}Accounts${icon('chev', 's')}</button>
    <div class="qx" role="group" aria-label="Quick actions">
      ${[['add', 'addm', 'Add money'], ['move', 'swap', 'Move'], ['insights', 'pie', 'Insights'], ['more', 'grid', 'More']].map(([k, ic, l]) => `<button class="qx-b" data-qx="${k}"><span class="qx-i">${icon(ic)}</span><span>${l}</span></button>`).join('')}
    </div>`;
}

function reminders() {
  const f = getFlow(), out = [];
  if (f) {
    for (const r of f.recurring.slice(0, 6)) {
      const last = f.rows.filter((x) => x.key === r.key).at(-1);
      out.push({ ic: 'refresh', t: titled(r.key), s: `Regular · usually around the ${ord(last.date.getDate())}`, v: money(r.perMonth), day: last.date.getDate() });
    }
    const today = new Date().getDate(); out.sort((a, b) => ((a.day - today + 31) % 31) - ((b.day - today + 31) % 31)); out.splice(3);
  }
  for (const r of openRequests().slice(0, 2)) out.push({ ic: 'request', t: `Request for ${gbpP(r.pence)}${r.from ? ` from ${r.from}` : ''}`, s: 'Open · not received (demo)', go: '#payments' });
  for (const g of goals().filter((g) => g.by && g.saved < g.target).slice(0, 1)) out.push({ ic: 'target', t: g.name, s: `${money(g.target - (g.saved || 0), { dp: 0 })} to go by ${new Date(g.by).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })}`, go: '#insights-goals' });
  return out;
}
function remHTML() {
  const r = reminders();
  return `<div class="sec-h"><h2 id="rmH">Reminders</h2><button class="sec-a" data-notif>Notifications ${icon('chevr', 's')}</button></div>
    ${r.length ? `<div class="rm-l">${r.map((x) => `<${x.go ? `a href="${x.go}"` : 'div'} class="rm"><span class="rm-i">${icon(x.ic, 's')}</span><span class="rm-t"><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.v ? `<b class="num rm-v">${esc(x.v)}</b>` : ''}</${x.go ? 'a' : 'div'}>`).join('')}</div>`
      : '<p class="pn-empty">Nothing coming up. Regular payments found in your statement show here.</p>'}`;
}

/** Today's brief: a few lines from your statement, goals and requests. Shared with the chat. */
function brief() {
  const f = getFlow(), sp = spending(), g = goals(), req = openRequests();
  if (!f) return { src: 'Resolute', topic: 'Your daily brief', ev: 'interp', text: 'Add a statement and I’ll summarise your money here each day: what you spent, what’s coming up and how your goals are doing.', actions: [{ label: 'Try invented statement', do: 'sample' }, { label: 'Open Insights', go: '#insights' }] };
  const reg = f.recurring.reduce((a, r) => a + r.perMonth, 0), bal = f.lastBal;
  const parts = [];
  if (bal != null) parts.push(`Your statement ends with ${money(bal, { dp: 0 })}.`);
  if (sp) parts.push(`You spent ${money(sp.total, { dp: 0 })} in ${sp.monthName}${sp.change != null && !sp.partial ? `, ${Math.abs(Math.round(sp.change * 100))}% ${sp.change > 0 ? 'more' : 'less'} than ${sp.prevName}` : ''}.`);
  if (f.recurring.length) parts.push(`${f.recurring.length} regular payments come to ${money(reg, { dp: 0 })} a month.`);
  if (g.length) parts.push(`${g.length} savings goal${g.length === 1 ? '' : 's'} on the go.`);
  if (req.length) parts.push(`${req.length} request${req.length === 1 ? '' : 's'} still open.`);
  const rows = [...(bal != null ? [['Statement balance', money(bal, { dp: 0 })]] : []), ...(sp ? [[`Spent in ${sp.monthName}`, money(sp.total, { dp: 0 })]] : []), ...(sp?.change != null && !sp.partial ? [['Change on the month before', `${Math.abs(Math.round(sp.change * 100))}%`]] : []), ...(f.recurring.length ? [['Regular payments a month', money(reg, { dp: 0 })]] : [])];
  return { src: 'Your statement', topic: 'Your daily brief', ev: 'computed', text: parts.join(' '), card: { type: 'list', rows }, work: sp ? [['Spending', `${sp.monthName}, transfers and savings left out`, money(sp.total, { dp: 0 })]] : null, actions: [{ label: 'Open Insights', go: '#insights' }] };
}
function briefHTML() {
  const b = brief();
  return `<button class="pn-brief-b" data-brief aria-label="Your daily brief. Open it as a chat">
      <span class="pb-h">${avatarHTML('resolute', { size: 30 })}<span><b>Your daily brief</b><small><span class="tag sim">${esc(ENGINE.label)}</span></small></span>${icon('ur', 's pb-go')}</span>
      <span class="pb-t">${esc(b.text)}</span><span class="pb-more">Tap to ask a follow-up</span></button>`;
}

function txHTML() {
  txs = recent(5);
  return `<div class="sec-h"><h2 id="txH">Recent transactions</h2>${txs.length ? `<a class="sec-a" href="#payments-history">See all ${icon('chevr', 's')}</a>` : ''}</div>
    ${txs.length ? `<div class="list-c">${txs.map((r, i) => txRow(r, i)).join('')}</div>` : `<div class="empty-s sm"><span class="empty-i">${icon('library')}</span><b>No transactions</b><p>Transactions come from a statement you load. None are made up.</p><div class="empty-a"><a class="btn sm gilt" href="#insights">Add a statement</a><button class="btn sm" data-sample>Try an invented one</button></div></div>`}`;
}
function spHTML() {
  const sp = spending();
  if (!sp) return '';
  return `<div class="sec-h"><h2 id="spH">Spent in ${esc(sp.monthName)}${sp.partial ? ' so far' : ''}</h2><a class="sec-a" href="#insights">Insights ${icon('chevr', 's')}</a></div>
    <div class="sp-top"><b class="sp-tot num">${esc(money(sp.total, { dp: 0 }))}</b>${sp.change != null && !sp.partial ? `<span class="sp-cmp ${sp.change > 0 ? 'more' : 'less'}">${icon(sp.change > 0 ? 'upr' : 'down', 's')}${Math.abs(Math.round(sp.change * 100))}% ${sp.change > 0 ? 'more' : 'less'} than ${esc(sp.prevName)}</span>` : ''}</div>${spendBar(sp)}`;
}
function glHTML() {
  const g = goals();
  return `<div class="sec-h"><h2 id="glH">Savings goals</h2><a class="sec-a" href="#insights-goals">${g.length ? 'All' : 'Set one'} ${icon('chevr', 's')}</a></div>
    ${g.length ? `<div class="gls-l">${g.slice(0, 3).map(goalCard).join('')}</div>` : '<p class="pn-empty">Name something you’re saving for and see what it needs each month.</p>'}`;
}

/** The card in use, small. Tapping it carries the same card across to the card screen. */
function cardPanelHTML() {
  const d = designById(chosen()), st = cardState();
  return `<button class="pn-card-b" data-card aria-label="Your card: ${esc(d.name)} design, ${st.frozen ? 'frozen' : 'active'}. Demonstration card. Open card controls">
      ${cardHTML(d, { label: false, lite: true, frozen: st.frozen })}
      <span class="pc-t"><small>Your card</small><b>${esc(d.name)}</b><span class="pc-s">${st.frozen ? `<span class="tag ice">${icon('snow', 's')}Frozen</span>` : '<span class="tag ok">Active</span>'}<span class="tag sim">Demo</span></span></span>${icon('chevr', 's')}</button>`;
}

export function mount(root) {
  renderTop({ left: '<b>Home</b>', finance: true });
  const render = () => {
    const sp = spending();
    root.innerHTML = `<div class="home hxp">
      <header class="hx" id="hx">${headerHTML()}</header>
      ${state.notice ? `<div class="notice slim fin-note" role="note"><span class="ni">${icon('flask', 's')}</span><p><b>Prototype.</b> Balances and transactions come only from a statement you load. Payments are demos: no money moves.</p><button class="ib sm" data-dismiss aria-label="Dismiss">${icon('x', 's')}</button></div>` : ''}
      <div class="hx-cols">
        <div class="hx-main">
          <section class="pn pn-rem" aria-labelledby="rmH">${remHTML()}</section>
          <section class="pn pn-brief" aria-label="Your daily brief">${briefHTML()}</section>
          <section class="pn pn-tx" aria-labelledby="txH">${txHTML()}</section>
        </div>
        <aside class="hx-side">
          <section class="pn pn-card" aria-label="Your card">${cardPanelHTML()}</section>
          ${sp ? `<section class="pn pn-sp" aria-labelledby="spH">${spHTML()}</section>` : ''}
          <section class="pn pn-gl" aria-labelledby="glH">${glHTML()}</section>
        </aside>
      </div>
    </div>`;
    const f = getFlow();
    if (f?.lastBal != null && !hidden()) countUp(root.querySelector('[data-bal]'), 'bal', f.lastBal, (v) => money(v));
    else if (!f) countUp(null, 'bal', 0);
    requestAnimationFrame(() => root.querySelectorAll('.gl-bar, .sp-bar').forEach((b) => b.classList.add('on')));
  };
  render();
  root.addEventListener('click', (e) => {
    const q = e.target.closest('[data-qx]'); if (q) { quick(q.dataset.qx); return; }
    if (e.target.closest('[data-sample]')) { loadSample(); return; }
    if (e.target.closest('[data-hide]')) { setHidden(!hidden()); render(); return; }
    if (e.target.closest('[data-accts]')) { accounts(); return; }
    if (e.target.closest('[data-notif]')) { openNotifications(); return; }
    const tx = e.target.closest('[data-tx]'); if (tx) { openTxn(txs[+tx.dataset.tx]); return; }
    const br = e.target.closest('[data-brief]'); if (br) { openBrief(br); return; }
    const cd = e.target.closest('[data-card]'); if (cd) { goWithCard('#cards', cd.querySelector('.vc'), '.cm-stage .vc'); return; }
    if (e.target.closest('[data-dismiss]')) { state.notice = false; store.set('notice', false); e.target.closest('.notice').remove(); }
  });
  return { update: (w) => { if (w === 'flow' || w === 'payments' || w === 'cards' || w === 'all') render(); } };
}

// The brief card grows into the chat: a shared-element transition where the browser supports it.
function openBrief(el) {
  const b = brief();
  if (!document.startViewTransition || reducedMotion()) { openAsk({ brief: b, ctx: { label: 'Your daily brief', icon: 'today', prompts: ['Where did my money go?', 'What are my regular payments?', 'What do my goals need?'] } }); return; }
  el.style.viewTransitionName = 'ai-brief';
  const vt = document.startViewTransition(() => {
    el.style.viewTransitionName = '';
    openAsk({ brief: b, transition: true, ctx: { label: 'Your daily brief', icon: 'today', prompts: ['Where did my money go?', 'What are my regular payments?', 'What do my goals need?'] } });
    const t = document.querySelector('[data-brief-target]'); if (t) t.style.viewTransitionName = 'ai-brief';
  });
  vt.finished.finally(() => { const t = document.querySelector('[data-brief-target]'); if (t) t.style.viewTransitionName = ''; });
}

function quick(k) {
  if (k === 'add') { openFlow('add'); return; }
  if (k === 'move') {
    openSheet({ label: 'Move money', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Move</h2><div class="mv-l">
      <button class="mv" data-mv="send"><span class="mv-i">${icon('send')}</span><span><b>Send</b><small>To someone in the UK</small></span>${icon('chevr', 's')}</button>
      <button class="mv" data-mv="request"><span class="mv-i">${icon('request')}</span><span><b>Request</b><small>Ask someone to pay you</small></span>${icon('chevr', 's')}</button>
      <a class="mv" href="#insights-goals" data-sh-close><span class="mv-i">${icon('target')}</span><span><b>Set money aside for a goal</b><small>Update what you’ve saved; it’s your own record</small></span>${icon('chevr', 's')}</a>
      <a class="mv" href="#insights-nepal" data-sh-close><span class="mv-i">${icon('globe')}</span><span><b>From Nepal to the UK</b><small>Plan the fees, limits and paperwork</small></span>${icon('chevr', 's')}</a></div>
      <p class="fl-help">${icon('info', 's')}Payments are demos: no money moves.</p></div>`,
      onMount(b) { b.addEventListener('click', (e) => { const m = e.target.closest('[data-mv]'); if (m) { closeSheet(true); openFlow(m.dataset.mv); } }); } });
    return;
  }
  if (k === 'insights') {
    const sp = spending();
    openSheet({ label: 'Insights', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Insights</h2>
      ${sp ? `<div class="sp-top"><div><span class="lbl">Spent in ${esc(sp.monthName)}</span><b class="sp-tot num">${esc(money(sp.total, { dp: 0 }))}</b></div>${sp.change != null && !sp.partial ? `<span class="sp-cmp ${sp.change > 0 ? 'more' : 'less'}">${Math.abs(Math.round(sp.change * 100))}% ${sp.change > 0 ? 'more' : 'less'} than ${esc(sp.prevName)}</span>` : ''}</div>${spendBar(sp)}<p class="fl-help">${sourceTag()}</p>`
        : '<p>Load a statement to see where your money goes, what your debts cost and what your goals need.</p>'}
      <div class="fl-go"><a class="btn lg gilt" href="#insights" data-sh-close>Open Insights</a><button class="btn lg ghost" data-ask-sp>${icon('chats', 's')}Ask about my spending</button></div></div>`,
      onMount(b) { requestAnimationFrame(() => b.querySelector('.sp-bar')?.classList.add('on')); b.querySelector('[data-ask-sp]').addEventListener('click', () => { closeSheet(true); openAsk({ q: 'Where did my money go?' }); }); } });
    return;
  }
  const D = [['#payments', 'swap', 'Payments'], ['#cards', 'card', 'Cards'], ['#rewards', 'star', 'Rewards'], ['#invest', 'markets', 'Invest'], ['#insights', 'pie', 'Insights'], ['#insights-nepal', 'globe', 'From Nepal'],
    ['#money', 'calc', 'Calculators'], ['#alerts', 'bell', 'Alerts'], ['#ai', 'chats', 'Resolute AI'], ['#forecasts', 'target', 'Forecasts'], ['#agents', 'agents', 'Agents'], ['#models', 'models', 'Models'], ['#trust', 'shield', 'Trust centre'], ['#profile', 'user', 'Profile']];
  openSheet({ label: 'More', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>More</h2><div class="more-g">${D.map(([h, ic, l]) => `<a class="more-i" href="${h}" data-sh-close><span class="qx-i">${icon(ic)}</span><span>${l}</span></a>`).join('')}</div></div>` });
}

function accounts() {
  const f = getFlow(), s = flowSource(), g = goals(), set = g.reduce((a, x) => a + (x.saved || 0), 0);
  openSheet({ label: 'Accounts', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Accounts</h2><div class="mv-l">
    <a class="mv" href="#insights" data-sh-close><span class="mv-i">${icon('file')}</span><span><b>${s ? esc(s.name) : 'Statement account'}</b><small>${s ? (flowIsSample() ? 'Invented example · read from a file' : 'Read from a statement file · this tab only') : 'No statement loaded'}</small></span><b class="num">${f?.lastBal != null ? esc(money(f.lastBal, { dp: 0 })) : '—'}</b></a>
    <div class="mv"><span class="mv-i">${icon('bank')}</span><span><b>Resolute account</b><small>Planned with a licensed partner</small></span><span class="tag">Planned</span></div>
    <a class="mv" href="#insights-goals" data-sh-close><span class="mv-i">${icon('target')}</span><span><b>Savings goals</b><small>${g.length} goal${g.length === 1 ? '' : 's'} · your own record of money set aside</small></span><b class="num">${esc(money(set, { dp: 0 }))}</b></a></div>
    <p class="fl-help">${icon('info', 's')}No bank is connected. Open banking is planned.</p></div>` });
}
