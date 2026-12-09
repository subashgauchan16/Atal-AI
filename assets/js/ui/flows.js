// Add money, Send and Request: step-by-step flows in a bottom sheet. Each step validates before moving
// on, the review step shows everything that will happen, and the last step reports the real outcome.
// With the demo provider that outcome is always "demo recorded, no money moved", and every screen says so.
import { mountOk } from './originkit.js';
import { esc, icon, toast, copyText } from '../lib/dom.js';
import { emit } from '../state.js';
import { firstName } from '../services/account.js';
import { provider, METHODS, DESTS, checkAmount, checkName, checkNote, gbpP, recAmt, activity, receiveCode, checkUkAccount } from '../services/payments.js';
import { home, homeCode, cur, fmtIn, refRate } from '../services/currency.js';
import { openSheet, closeSheet } from './sheet.js';

const TITLES = { add: 'Add money', send: 'Send', request: 'Request' };
const STEPS = { add: ['Method', 'Amount', 'Review'], send: ['Recipient', 'Amount', 'Review'], request: ['Amount', 'Review'] };

const banner = `<p class="fl-demo" role="note">${icon('info', 's')}<span><b>Demo.</b> No payment provider is connected, so no money will move. You can walk through every step.</span></p>`;
const radio = (name, list, cur) => `<div class="fl-opts" role="radiogroup" aria-label="${esc(name)}">${list.map((m) => `<button type="button" class="fl-opt" role="radio" aria-checked="${cur === m.id}" data-pick="${m.id}" ${m.planned ? 'aria-disabled="true"' : ''}>
  <span class="fl-oi">${icon(m.icon)}</span><span class="fl-ot"><b>${esc(m.name)}</b><small>${esc(m.note)}</small></span>${m.planned ? '<span class="tag">Planned</span>' : `<span class="fl-rd" aria-hidden="true"></span>`}</button>`).join('')}</div>`;
const err = (e) => `<p class="fl-err" role="alert" ${e ? '' : 'hidden'}>${e ? icon('alert', 's') + esc(e) : ''}</p>`;
const row = (k, v, cls = '') => `<div class="fl-row ${cls}"><span>${esc(k)}</span><b>${v}</b></div>`;

/** kind: 'add' | 'send' | 'request'. */
export function openFlow(kind, preset = {}) {
  const f = { kind, step: 0, method: 'bank', dest: 'uk', name: '', sort: '', acct: '', amount: '', ref: '', note: '', from: '', error: '', busy: false, done: null, fail: null, rate: null, ...preset };
  const ccy = homeCode();
  let body;

  const head = () => {
    const steps = STEPS[kind], last = f.done || f.fail;
    return `<header class="fl-h">
      ${f.step > 0 && !last ? `<button type="button" class="ib fl-back" data-back aria-label="Back">${icon('chevl')}</button>` : '<span class="fl-back"></span>'}
      <div class="fl-ht"><h2 tabindex="-1" data-sh-focus>${esc(last ? (f.done ? 'Done' : 'Not completed') : TITLES[kind])}</h2>
        ${last ? '' : `<ol class="fl-steps" aria-label="Step ${f.step + 1} of ${steps.length}">${steps.map((s, i) => `<li class="${i < f.step ? 'done' : i === f.step ? 'now' : ''}" ${i === f.step ? 'aria-current="step"' : ''}>${esc(s)}</li>`).join('')}</ol>`}</div>
      <span class="tag sim">Demo</span></header>`;
  };

  const c = home();
  const amountField = (label) => `<label class="fl-lbl" for="flAmt">${esc(label)}</label>
    <div class="fl-amt"><span aria-hidden="true">${esc(c.sym.trim())}</span><input id="flAmt" data-k="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(f.amount)}" aria-describedby="flAmtH" ${f.error ? 'aria-invalid="true"' : ''}></div>
    <div class="fl-quick" role="group" aria-label="Quick amounts">${c.chips.map((v) => `<button type="button" class="chip" data-amt="${v}">${esc(fmtIn(ccy, v, { dp: 0 }))}</button>`).join('')}</div>
    <p id="flAmtH" class="fl-help">In ${esc(c.name)} (${ccy}), your account’s currency. From ${esc(fmtIn(ccy, c.min, { dp: 0 }))} to ${esc(fmtIn(ccy, c.max, { dp: 0 }))} in the demo.</p>`;

  // What the recipient receives. Same currency: the same amount. Another currency: a reference rate,
  // clearly labelled, because the provider's own rate and fee would set the real amount.
  const toCcy = () => receiveCode(f.dest);
  const receiveLine = () => {
    const a = checkAmount(f.amount, ccy), to = toCcy();
    if (to === ccy) return `<div class="fl-recv"><span>They receive</span><b class="num">${a.ok ? esc(fmtIn(to, a.pounds)) : '—'}</b><small>Same currency (${to}), no conversion</small></div>`;
    if (!f.rate) return `<div class="fl-recv"><span>They receive</span><b class="num">${esc(cur(to).name)} (${to})</b><small>Looking up a reference rate…</small></div>`;
    if (f.rate.none) return `<div class="fl-recv"><span>They receive</span><b class="num">${esc(cur(to).name)} (${to})</b><small>No reference rate right now: the provider would show the exact amount and fee before you confirm.</small></div>`;
    return `<div class="fl-recv"><span>They receive about</span><b class="num">${a.ok ? esc(fmtIn(to, a.pounds * f.rate.rate)) : '—'}</b><small>At 1 ${ccy} = ${f.rate.rate.toFixed(4)} ${to}, a reference rate. The provider’s rate and fee would set the exact amount.</small></div>`;
  };
  const loadRate = async () => {
    const to = toCcy(); if (to === ccy) { f.rate = null; return; }
    const r = await refRate(ccy, to); f.rate = r || { none: true };
    const el = body?.querySelector('[data-recv]'); if (el) el.innerHTML = receiveLine();
  };
  const masked = () => (f.dest === 'uk' ? (() => { const u = checkUkAccount(f.sort, f.acct); return u.ok ? `Sort code ${u.sort} · account ••••${u.last4}` : ''; })() : '');

  const screens = {
    add: [
      () => `${banner}<p class="fl-q">How would you like to add money?</p>${radio('Funding method', METHODS, f.method)}`,
      () => `${amountField('Amount to add')}`,
      () => { const m = METHODS.find((x) => x.id === f.method), a = checkAmount(f.amount, ccy);
        return `<div class="fl-big num">${gbpP(a.pence, '', ccy)}</div><div class="fl-rows">${row('From', esc(m.name))}${row('To', 'Your Resolute balance <span class="tag">Planned</span>')}${row('Arrives', esc(m.eta))}${row('Fee', 'Shown by the provider when live')}</div>${banner}`; },
    ],
    send: [
      () => { const recent = [...new Set(activity().filter((r) => r.kind === 'send').map((r) => r.name))].slice(0, 4);
        return `${banner}<p class="fl-q">Who are you paying?</p>${radio('Destination', DESTS, f.dest)}
          <label class="fl-lbl" for="flName">Recipient’s name</label><input class="input fl-in" id="flName" data-k="name" autocomplete="off" maxlength="60" value="${esc(f.name)}" placeholder="As it appears on their account">
          ${recent.length ? `<div class="fl-quick" role="group" aria-label="Recent recipients">${recent.map((n) => `<button type="button" class="chip" data-name="${esc(n)}">${icon('user', 's')}${esc(n)}</button>`).join('')}</div>` : ''}
          ${f.dest === 'uk' ? `<div class="fl-acct"><div><label class="fl-lbl" for="flSort">Sort code</label><input class="input fl-in num" id="flSort" data-k="sort" inputmode="numeric" autocomplete="off" maxlength="8" value="${esc(f.sort)}" placeholder="12-34-56"></div>
            <div><label class="fl-lbl" for="flAcct">Account number</label><input class="input fl-in num" id="flAcct" data-k="acct" inputmode="numeric" autocomplete="off" maxlength="8" value="${esc(f.acct)}" placeholder="8 digits"></div></div>
            <p class="fl-help">${icon('lock', 's')}Demo: checked for format only. Only the last four digits of the account number are kept, in this browser. When live, the provider checks the name against the account before you pay.</p>` : ''}`; },
      () => `${amountField(`Amount to send to ${f.name}`)}<div data-recv>${receiveLine()}</div><label class="fl-lbl" for="flRef">Reference <small>optional</small></label><input class="input fl-in" id="flRef" data-k="ref" maxlength="18" autocomplete="off" value="${esc(f.ref)}" placeholder="What it’s for">`,
      () => { const d = DESTS.find((x) => x.id === f.dest), a = checkAmount(f.amount, ccy), to = toCcy();
        const recv = to === ccy ? esc(fmtIn(to, a.pounds)) : f.rate && !f.rate.none ? `about ${esc(fmtIn(to, a.pounds * f.rate.rate))}` : `in ${to}, at the provider’s rate`;
        return `<div class="fl-big num">${gbpP(a.pence, '', ccy)}</div><div class="fl-rows">${row('You send', `${esc(gbpP(a.pence, '', ccy))} <small>${ccy}</small>`)}${row('They receive', `${recv} <small>${to}</small>`, 'fl-row-hi')}${to !== ccy && f.rate && !f.rate.none ? row('Rate', `1 ${ccy} = ${f.rate.rate.toFixed(4)} ${to} <small>reference</small>`) : ''}${row('To', esc(f.name))}${row('Account', esc(d.name) + (masked() ? `<br><small class="num">${esc(masked())}</small>` : ''))}${f.ref ? row('Reference', esc(f.ref)) : ''}${to !== ccy && f.rate && !f.rate.none ? row('Fee', '0% <span class="tag">Proposed</span>') : row('Fee', 'Shown by the provider when live')}${row('Arrives', 'Usually within seconds when live')}</div>${to !== ccy && f.rate && !f.rate.none && a.ok ? costBreakdown(a.pounds, f.rate.rate, ccy, to) : ''}
          <p class="fl-warn">${icon('shield', 's')}When live, the provider checks the name against the account before you confirm. Money sent to the wrong person is hard to get back.</p>${banner}`; },
    ],
    request: [
      () => `${banner}${amountField('Amount to request')}<label class="fl-lbl" for="flNote">What it’s for <small>optional</small></label><input class="input fl-in" id="flNote" data-k="note" maxlength="40" autocomplete="off" value="${esc(f.note)}" placeholder="Dinner, rent share…">
        <label class="fl-lbl" for="flFrom">Who from <small>optional</small></label><input class="input fl-in" id="flFrom" data-k="from" maxlength="60" autocomplete="off" value="${esc(f.from)}" placeholder="Name">`,
      () => { const a = checkAmount(f.amount, ccy);
        return `<div class="fl-big num">${gbpP(a.pence, '', ccy)}</div><div class="fl-rows">${row('From', f.from ? esc(f.from) : 'Anyone you share it with')}${f.note ? row('For', esc(f.note)) : ''}${row('Status after this', 'Requested, not received')}</div>
          <p class="fl-warn">${icon('info', 's')}A request is a record and a message you can share. It is not money received, and in this prototype it is not a payment link.</p>`; },
    ],
  };

  const actionLabel = () => {
    const last = STEPS[kind].length - 1;
    if (f.step < last) return 'Continue';
    return { add: 'Confirm demo top-up', send: 'Confirm demo payment', request: 'Create request' }[kind];
  };

  const outcome = () => {
    if (f.fail) return `<div class="fl-out fail"><span class="fl-oc">${icon('alert')}</span><h3>Not completed</h3><p>${esc(f.fail)}</p><p class="fl-help">Nothing was recorded and no money moved.</p></div>
      <div class="fl-go"><button class="btn lg" data-retry>Try again</button><button class="btn lg ghost" data-sh-close>Close</button></div>`;
    const r = f.done, amt = recAmt(r);
    const share = kind === 'request' ? `${firstName() || 'I'} ${firstName() ? 'is' : 'am'} asking for ${amt}${r.note ? ` for “${r.note}”` : ''}. Sent from a Resolute AI prototype: this is not a payment link.` : '';
    return `<div class="fl-out"><span class="fl-oc ok">${icon('check')}</span>
      <h3>${kind === 'add' ? 'Demo top-up recorded' : kind === 'send' ? `Demo payment to ${esc(r.name)} recorded` : 'Request created'}</h3>
      <div class="fl-big num">${amt}</div>${kind === 'send' && r.toCcy && r.toCcy !== r.ccy ? (r.toPence == null ? `<p class="fl-help">They would receive ${esc(cur(r.toCcy).name)} (${r.toCcy}) at the provider’s rate.</p>` : `<p class="fl-help">They would receive about ${esc(fmtIn(r.toCcy, r.toPence / 100))} (${r.toCcy}) at the reference rate.</p>`) : ''}
      <p>${kind === 'request' ? 'Status: <b>requested, not received</b>. You can cancel it from Payments.' : '<b>No money moved.</b> With a licensed provider connected, this is where the real status would appear: pending, completed or failed.'}</p>
      ${share ? `<div class="fl-share"><p>${esc(share)}</p><button class="btn sm" data-copy="${esc(share)}">${icon('copy', 's')}Copy message</button></div>` : ''}
      ${share ? `<div class="fl-qr" data-qr hidden><div class="fl-qr-c" data-qr-c></div><p>Scan to read the request message. It is text only, not a payment link: nothing can be paid from it.</p></div>` : ''}
      <p class="fl-help">Reference ${esc(r.id)} · ${new Date(r.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · demo record in this browser</p></div>
      <div class="fl-go"><button class="btn lg gilt" data-sh-close>Done</button><a class="btn lg ghost" href="#payments" data-sh-close>View in Payments</a></div>`;
  };

  const draw = (focus = true) => {
    const last = f.done || f.fail;
    body.innerHTML = `<div class="fl fl-${kind}">${head()}<div class="fl-b">${last ? outcome() : screens[kind][f.step]() + err(f.error)}</div>
      ${last ? '' : `<div class="fl-go"><button class="btn lg gilt" data-next ${f.busy ? 'disabled aria-busy="true"' : ''}>${f.busy ? '<span class="fl-spin" aria-hidden="true"></span>Recording…' : esc(actionLabel())}</button><button class="btn lg ghost" data-sh-close>Cancel</button></div>`}</div>`;
    if (f.done && kind === 'request') showQR(body, f.done);
    if (focus) {
      const t = body.querySelector('[aria-invalid="true"]') || body.querySelector('.fl-b input');
      (t && !last ? t : body.querySelector('h2'))?.focus({ preventScroll: true });
    }
  };

  const validate = () => {
    const s = f.step;
    if (kind === 'add' && s === 0) { const m = METHODS.find((x) => x.id === f.method); return m?.planned ? `${m.name} is planned and not available yet.` : ''; }
    if (kind === 'send' && s === 0) { const d = DESTS.find((x) => x.id === f.dest); if (d?.planned) return `${d.name} is planned and not available yet.`; const n = checkName(f.name); if (!n.ok) return n.error; f.name = n.value; if (d.acct === 'uk') { const u = checkUkAccount(f.sort, f.acct); if (!u.ok) return u.error; } loadRate(); return ''; }
    if ((kind === 'add' && s === 1) || (kind === 'send' && s === 1) || (kind === 'request' && s === 0)) {
      const a = checkAmount(f.amount, ccy); if (!a.ok) return a.error;
      if (kind === 'send') { const r = checkNote(f.ref); if (!r.ok) return r.error; }
      if (kind === 'request') { const r = checkNote(f.note, 40); if (!r.ok) return r.error; if (f.from) { const n = checkName(f.from); if (!n.ok) return 'Check the name, or leave it blank.'; } }
      return '';
    }
    return '';
  };

  const submit = async () => {
    f.busy = true; draw(false);
    try {
      const pence = checkAmount(f.amount, ccy).pence, to = toCcy(), rate = to === ccy ? 1 : f.rate && !f.rate.none ? f.rate.rate : null;
      const u = f.dest === 'uk' ? checkUkAccount(f.sort, f.acct) : {};
      f.done = kind === 'add' ? await provider.fund({ method: f.method, pence, ccy })
        : kind === 'send' ? await provider.send({ dest: f.dest, name: f.name, pence, ref: f.ref.trim(), ccy, toCcy: to, toPence: rate ? Math.round(pence * rate) : null, rate, sort: u.sort, last4: u.last4 })
          : await provider.request({ pence, note: f.note.trim(), from: f.from.trim(), ccy });
      emit('payments');
    } catch (e) { f.fail = e.message || 'Something went wrong.'; }
    f.busy = false; draw();
  };

  openSheet({
    label: TITLES[kind], cls: 'shs-fl',
    html: '<div data-flow></div>',
    onMount(b) {
      body = b.querySelector('[data-flow]');
      draw(false);
      body.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k === 'amount') { const el = body.querySelector('[data-recv]'); f.amount = e.target.value; if (el) el.innerHTML = receiveLine(); } if (k) { f[k] = e.target.value; if (f.error) { f.error = ''; const p = body.querySelector('.fl-err'); if (p) { p.hidden = true; p.innerHTML = ''; } e.target.removeAttribute('aria-invalid'); } } });
      body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); body.querySelector('[data-next]')?.click(); } });
      body.addEventListener('click', (e) => {
        const pick = e.target.closest('[data-pick]');
        if (pick) { if (pick.getAttribute('aria-disabled') === 'true') { f.error = `${pick.querySelector('b').textContent} is planned and not available yet.`; draw(false); body.querySelector(`[data-pick="${pick.dataset.pick}"]`)?.focus(); return; } f[kind === 'add' ? 'method' : 'dest'] = pick.dataset.pick; f.rate = null; f.error = ''; draw(false); body.querySelector(`[data-pick="${pick.dataset.pick}"]`)?.focus(); return; }
        const amt = e.target.closest('[data-amt]'); if (amt) { f.amount = amt.dataset.amt; f.error = ''; draw(false); body.querySelector('#flAmt')?.focus(); return; }
        const nm = e.target.closest('[data-name]'); if (nm) { f.name = nm.dataset.name; f.error = ''; draw(false); return; }
        const cp = e.target.closest('[data-copy]'); if (cp) { copyText(cp.dataset.copy); return; }
        if (e.target.closest('[data-back]')) { f.step--; f.error = ''; draw(); return; }
        if (e.target.closest('[data-retry]')) { f.fail = null; f.step = STEPS[kind].length - 1; draw(); return; }
        if (e.target.closest('[data-next]')) {
          if (f.busy) return;
          const v = validate(); if (v) { f.error = v; draw(); return; }
          if (f.step < STEPS[kind].length - 1) { f.step++; draw(); return; }
          submit();
        }
      });
    },
    onClose() { if (f.done) toast(kind === 'request' ? 'Request saved in Payments' : 'Demo recorded in Payments'); },
  });
}

// The request's message as a QR code that builds itself out of its button (Originkit's QR Code
// Assemble, used as delivered). It encodes the same plain sentence as "Copy message", which says it
// is a prototype and not a payment link, so a phone that scans it shows words and offers no payment.
function showQR(body, r) {
  const wrap = body.querySelector('[data-qr]'), c = body.querySelector('[data-qr-c]'); if (!wrap || !c) return;
  const text = body.querySelector('[data-copy]')?.dataset.copy; if (!text) return;
  mountOk('qr', c, {
    text, variant: 'fan', theme: 'light', background: '#F6EEDC', color: '#17130B', size: 380, speed: 50, spread: 50,
    showButton: true, loop: false, tint: true, style: { minWidth: 0, minHeight: 0 },
    advanced: { buttonFill: '#17130B', buttonBorder: '#3A3326', glyphColor: '#E6D2A4', trailColor: '#B4A585', particleColor: '#8C7B58' },
  }).then((h) => { if (h) wrap.hidden = false; });
}

// What sending abroad costs, made visible. Resolute's proposed promise is no transfer fee and no
// markup on the reference rate; the bars show what the same transfer would deliver if a fee were
// hidden in the rate. The 2% and 4% rows are worked examples, not quotes from any named provider.
function costBreakdown(amount, rate, from, to) {
  const fair = amount * rate;
  const lines = [
    { k: 'Resolute (proposed)', m: 0, hi: true },
    { k: 'Example: 2% markup in the rate', m: 0.02 },
    { k: 'Example: 4% markup in the rate', m: 0.04 },
  ];
  const bar = (l) => {
    const got = fair * (1 - l.m), lost = fair - got;
    return `<li class="fx-l${l.hi ? ' hi' : ''}"><div class="fx-t"><span>${esc(l.k)}</span><b class="num">${esc(fmtIn(to, got))}</b></div>
      <div class="fx-b" aria-hidden="true"><i style="width:${((1 - l.m - 0.85) / 0.15 * 100).toFixed(1)}%"></i></div>
      <small>${l.m ? `${esc(fmtIn(to, lost))} less arrives (about ${esc(fmtIn(from, amount * l.m, { dp: 0 }))} of yours)` : 'No fee, no markup: the reference rate as it is'}</small></li>`;
  };
  return `<section class="fx-cost" aria-labelledby="fxH"><h4 id="fxH">What this transfer costs</h4>
    <div class="fl-rows">${row('Transfer fee', `${esc(fmtIn(from, 0))} <small>0%</small>`)}${row('Rate markup', '0% <small>reference rate</small>')}${row('Total you pay', esc(fmtIn(from, amount)))}</div>
    <ul class="fx-ls">${lines.map(bar).join('')}</ul>
    <p class="fl-help">Illustrative: 0% is a proposed Resolute promise, not a live price. The markup rows are worked examples showing how a fee hidden in an exchange rate reduces what arrives; the bars start at 85% so the gap is visible. A licensed provider would confirm the exact rate and fee before you pay.</p></section>`;
}
