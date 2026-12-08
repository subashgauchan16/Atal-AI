// Payments: the three money actions, what you did with them (demo records and open requests), and the
// full transaction history from your statement. The page says up front that payments are a demo.
import { esc, icon, toast } from '../lib/dom.js';
import { emit } from '../state.js';
import { renderTop } from '../ui/shell.js';
import { openFlow } from '../ui/flows.js';
import { activity, cancelRequest, clearDemo, gbpP, recAmt, METHODS, DESTS, provider } from '../services/payments.js';
import { fmtIn } from '../services/currency.js';
import { getFlow, loadSample, catName } from './cashflow.js';
import { txRow, openTxn, sourceTag, money } from '../ui/money.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { openAsk } from '../ui/asksheet.js';

let tab = 'activity', query = '', rows = [];
const when = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const actionsHTML = (cls = '') => `<div class="pa ${cls}" role="group" aria-label="Money actions">
  <button type="button" class="pa-b" data-flow="add"><span class="pa-i">${icon('addm')}</span><span>Add money</span></button>
  <button type="button" class="pa-b" data-flow="send"><span class="pa-i">${icon('send')}</span><span>Send</span></button>
  <button type="button" class="pa-b" data-flow="request"><span class="pa-i">${icon('request')}</span><span>Request</span></button></div>`;

function actRow(r) {
  const t = r.kind === 'add' ? `Top-up from ${METHODS.find((m) => m.id === r.method)?.name.toLowerCase() || 'bank'}` : r.kind === 'send' ? `To ${r.name}` : `Request${r.from ? ` from ${r.from}` : ''}${r.note ? ` · ${r.note}` : ''}`;
  const sub = r.kind === 'send' ? [r.last4 ? `Account ••••${r.last4}` : '', r.toCcy && r.ccy && r.toCcy !== r.ccy && r.toPence ? `they receive about ${fmtIn(r.toCcy, r.toPence / 100)}` : ''].filter(Boolean).join(' · ') : '';
  const st = r.kind === 'request' ? (r.status === 'open' ? '<span class="st-pill open">Requested · not received</span>' : '<span class="st-pill">Cancelled</span>') : '<span class="st-pill demo">Demo · no money moved</span>';
  const sign = r.kind === 'send' ? '−' : r.kind === 'add' ? '+' : '';
  return `<div class="act">
    <span class="tx-ic">${icon(r.kind === 'add' ? 'addm' : r.kind === 'send' ? 'send' : 'request')}</span>
    <span class="tx-t"><b>${esc(t)}</b><small>${when(r.at)}${sub ? ` · ${esc(sub)}` : ''}</small><span class="act-st">${st}</span></span>
    <span class="act-r"><span class="tx-a ${r.kind === 'add' ? 'in' : ''} ${r.kind === 'request' ? 'muted' : ''}">${recAmt(r, sign)}</span>
      <span class="act-b">${r.kind === 'request' && r.status === 'open' ? `<button class="btn sm ghost" data-cancel="${esc(r.id)}">Cancel</button>` : ''}<button class="btn sm ghost" data-ask-demo="${esc(r.id)}" aria-label="Ask about this">${icon('chats', 's')}Ask</button></span></span></div>`;
}

function body() {
  if (tab === 'activity') {
    const a = activity();
    return a.length ? `<div class="list-c">${a.map(actRow).join('')}</div><div class="pay-foot"><button class="btn sm ghost" data-clear>${icon('trash', 's')}Clear demo records</button></div>`
      : `<div class="empty-s"><span class="empty-i">${icon('swap')}</span><b>No payments yet</b><p>Try Add money, Send or Request above. Each one is recorded here as a demo, so you can see the whole journey. No money moves.</p></div>`;
  }
  const f = getFlow();
  if (!f) return `<div class="empty-s"><span class="empty-i">${icon('file')}</span><b>No transactions</b><p>Your history comes from a bank statement you load. It stays in this tab and is gone when you close it.</p><div class="empty-a"><a class="btn sm gilt" href="#insights">Add a statement</a><button class="btn sm" data-sample>Try an invented one</button></div></div>`;
  const q = query.trim().toLowerCase();
  rows = [...f.rows].sort((a, b) => b.date - a.date).filter((r) => !q || r.desc.toLowerCase().includes(q) || catName(r.cat).toLowerCase().includes(q));
  const groups = []; for (const [i, r] of rows.entries()) { const m = r.date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); if (!groups.length || groups.at(-1).m !== m) groups.push({ m, items: [] }); groups.at(-1).items.push([i, r]); }
  return `<div class="hist-h"><label class="srch">${icon('search', 's')}<input type="search" data-q placeholder="Search transactions" aria-label="Search transactions" value="${esc(query)}"></label>${sourceTag()}</div>
    ${groups.length ? groups.map((g) => { const out = g.items.reduce((a, [, r]) => a + (r.amt < 0 ? -r.amt : 0), 0), inn = g.items.reduce((a, [, r]) => a + (r.amt > 0 ? r.amt : 0), 0);
      return `<section class="hist-g"><h3>${esc(g.m)}<small class="num">${money(inn, { dp: 0, sign: true })} in · ${money(-out, { dp: 0 })} out</small></h3><div class="list-c">${g.items.map(([i, r]) => txRow(r, i)).join('')}</div></section>`; }).join('')
      : `<div class="empty-s"><b>No matches</b><p>Nothing in the statement matches “${esc(query)}”.</p></div>`}`;
}

export function mount(root, arg) {
  if (arg === 'history' || arg === 'activity') tab = arg;
  renderTop({ left: '<b>Payments</b>', finance: true });
  const render = () => {
    root.innerHTML = `<div class="page pay">
      <div class="ph"><div><h1>Payments</h1><p>Add money, send and request. Your history comes from your statement.</p></div></div>
      <div class="demo-note" role="note"><span class="dn-i">${icon('info')}</span><div><b>Payments are a demo.</b> Resolute is not connected to a bank or payment provider, so nothing you do here moves money. A licensed partner would handle real payments, card details and bank details in its own secure screens. <button class="lnk" data-how>How it would work</button></div></div>
      ${actionsHTML('pa-lg')}
      <a class="np-card" href="#insights-nepal"><span class="np-i">${icon('globe')}</span><span><b>Paying from Nepal to the UK?</b><small>Work out the rupees, fees, limits and paperwork in the planner</small></span>${icon('chevr', 's')}</a>
      <div class="seg pay-tabs" role="tablist" aria-label="Payments">${[['activity', 'Activity'], ['history', 'Transaction history']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${tab === k}">${l}</button>`).join('')}</div>
      <section id="payB" aria-live="polite">${body()}</section>
    </div>`;
  };
  render();
  const redraw = () => { const b = root.querySelector('#payB'); if (b) b.innerHTML = body(); };
  root.addEventListener('click', (e) => {
    const fl = e.target.closest('[data-flow]'); if (fl) { openFlow(fl.dataset.flow); return; }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; root.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b === tb))); redraw(); return; }
    const tx = e.target.closest('[data-tx]'); if (tx) { openTxn(rows[+tx.dataset.tx]); return; }
    const ad = e.target.closest('[data-ask-demo]'); if (ad) { const r = activity().find((x) => x.id === ad.dataset.askDemo); openAsk({ ctx: { label: r.kind === 'request' ? `Request for ${recAmt(r)}` : r.kind === 'add' ? `Demo top-up of ${recAmt(r)}` : `Demo payment to ${r.name}`, icon: 'swap', demo: r, prompts: [r.kind === 'request' ? 'Why hasn’t this been paid?' : 'Why didn’t money move?', 'How would sending money from Nepal work?'] }, q: r.kind === 'request' ? 'Why hasn’t this been paid?' : 'Why didn’t money move?' }); return; }
    const c = e.target.closest('[data-cancel]'); if (c) { cancelRequest(c.dataset.cancel); toast('Request cancelled'); emit('payments'); return; }
    if (e.target.closest('[data-sample]')) { loadSample(); toast('Invented statement loaded for this tab'); redraw(); return; }
    if (e.target.closest('[data-clear]')) { confirmClear(() => { clearDemo(); emit('payments'); toast('Demo records cleared'); }); return; }
    if (e.target.closest('[data-how]')) howItWorks();
  });
  root.addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { query = e.target.value; const pos = e.target.selectionStart; redraw(); const i = root.querySelector('[data-q]'); i?.focus(); i?.setSelectionRange(pos, pos); } });
  return { update: (w) => { if (w === 'payments') redraw(); } };
}

function confirmClear(onYes) {
  openSheet({ label: 'Clear demo records', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Clear demo records?</h2><p>This removes the demo top-ups, payments and requests stored in this browser. Your statement is not affected.</p><div class="fl-go"><button class="btn lg danger" data-yes>Clear records</button><button class="btn lg ghost" data-sh-close>Keep them</button></div></div>`,
    onMount(b) { b.querySelector('[data-yes]').addEventListener('click', () => { closeSheet(); onYes(); }); } });
}
function howItWorks() {
  openSheet({ label: 'How payments would work', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>How payments would work</h2>
    <ol class="how"><li><b>A licensed partner holds the money.</b> An FCA-authorised payment or e-money institution would provide the account and move the money. Resolute would not hold funds itself.</li>
    <li><b>Details are entered in the partner’s screens.</b> Card numbers, security codes and bank logins go into the partner’s secure form or your bank’s app (open banking), never into Resolute.</li>
    <li><b>Names are checked before you pay.</b> UK payments check the recipient’s name against the account before you confirm.</li>
    <li><b>Nepal needs partners on both sides.</b> Money from Nepal needs a licensed Nepali bank or remitter as well as the UK partner.</li></ol>
    <p class="fl-help">Today: ${esc(provider.name)} · records stay in this browser · ${DESTS.length} destinations and ${METHODS.length} funding methods designed, none connected.</p>
    <div class="fl-go"><button class="btn lg" data-sh-close>Close</button></div></div>` });
}
