// Add money, Send and Request: step-by-step flows in a bottom sheet. Each step validates before moving
// on, the review step shows everything that will happen, and the last step reports the real outcome.
// With the demo provider that outcome is always "demo recorded, no money moved", and every screen says so.
import { esc, icon, toast, copyText } from '../lib/dom.js';
import { emit } from '../state.js';
import { firstName } from '../services/account.js';
import { provider, METHODS, DESTS, checkAmount, checkName, checkNote, gbpP, activity } from '../services/payments.js';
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
  const f = { kind, step: 0, method: 'bank', dest: 'uk', name: '', amount: '', ref: '', note: '', from: '', error: '', busy: false, done: null, fail: null, ...preset };
  let body;

  const head = () => {
    const steps = STEPS[kind], last = f.done || f.fail;
    return `<header class="fl-h">
      ${f.step > 0 && !last ? `<button type="button" class="ib fl-back" data-back aria-label="Back">${icon('chevl')}</button>` : '<span class="fl-back"></span>'}
      <div class="fl-ht"><h2 tabindex="-1" data-sh-focus>${esc(last ? (f.done ? 'Done' : 'Not completed') : TITLES[kind])}</h2>
        ${last ? '' : `<ol class="fl-steps" aria-label="Step ${f.step + 1} of ${steps.length}">${steps.map((s, i) => `<li class="${i < f.step ? 'done' : i === f.step ? 'now' : ''}" ${i === f.step ? 'aria-current="step"' : ''}>${esc(s)}</li>`).join('')}</ol>`}</div>
      <span class="tag sim">Demo</span></header>`;
  };

  const amountField = (label) => `<label class="fl-lbl" for="flAmt">${esc(label)}</label>
    <div class="fl-amt"><span aria-hidden="true">£</span><input id="flAmt" data-k="amount" inputmode="decimal" autocomplete="off" placeholder="0.00" value="${esc(f.amount)}" aria-describedby="flAmtH" ${f.error ? 'aria-invalid="true"' : ''}></div>
    <div class="fl-quick" role="group" aria-label="Quick amounts">${[20, 50, 100, 250].map((v) => `<button type="button" class="chip" data-amt="${v}">£${v}</button>`).join('')}</div>
    <p id="flAmtH" class="fl-help">From £1 to £5,000 in the demo.</p>`;

  const screens = {
    add: [
      () => `${banner}<p class="fl-q">How would you like to add money?</p>${radio('Funding method', METHODS, f.method)}`,
      () => `${amountField('Amount to add')}`,
      () => { const m = METHODS.find((x) => x.id === f.method), a = checkAmount(f.amount);
        return `<div class="fl-big num">${gbpP(a.pence)}</div><div class="fl-rows">${row('From', esc(m.name))}${row('To', 'Your Resolute balance <span class="tag">Planned</span>')}${row('Arrives', esc(m.eta))}${row('Fee', 'Shown by the provider when live')}</div>${banner}`; },
    ],
    send: [
      () => { const recent = [...new Set(activity().filter((r) => r.kind === 'send').map((r) => r.name))].slice(0, 4);
        return `${banner}<p class="fl-q">Who are you paying?</p>${radio('Destination', DESTS, f.dest)}
          <label class="fl-lbl" for="flName">Recipient’s name</label><input class="input fl-in" id="flName" data-k="name" autocomplete="off" maxlength="60" value="${esc(f.name)}" placeholder="As it appears on their account">
          ${recent.length ? `<div class="fl-quick" role="group" aria-label="Recent recipients">${recent.map((n) => `<button type="button" class="chip" data-name="${esc(n)}">${icon('user', 's')}${esc(n)}</button>`).join('')}</div>` : ''}
          <p class="fl-help">${icon('lock', 's')}No sort code or account number here: a licensed provider collects those in its own secure flow.</p>`; },
      () => `${amountField(`Amount to send to ${f.name}`)}<label class="fl-lbl" for="flRef">Reference <small>optional</small></label><input class="input fl-in" id="flRef" data-k="ref" maxlength="18" autocomplete="off" value="${esc(f.ref)}" placeholder="What it’s for">`,
      () => { const d = DESTS.find((x) => x.id === f.dest), a = checkAmount(f.amount);
        return `<div class="fl-big num">${gbpP(a.pence)}</div><div class="fl-rows">${row('To', esc(f.name))}${row('Account', esc(d.name))}${f.ref ? row('Reference', esc(f.ref)) : ''}${row('Fee', 'Shown by the provider when live')}${row('Arrives', 'Usually within seconds when live')}</div>
          <p class="fl-warn">${icon('shield', 's')}When live, the provider checks the name against the account before you confirm. Money sent to the wrong person is hard to get back.</p>${banner}`; },
    ],
    request: [
      () => `${banner}${amountField('Amount to request')}<label class="fl-lbl" for="flNote">What it’s for <small>optional</small></label><input class="input fl-in" id="flNote" data-k="note" maxlength="40" autocomplete="off" value="${esc(f.note)}" placeholder="Dinner, rent share…">
        <label class="fl-lbl" for="flFrom">Who from <small>optional</small></label><input class="input fl-in" id="flFrom" data-k="from" maxlength="60" autocomplete="off" value="${esc(f.from)}" placeholder="Name">`,
      () => { const a = checkAmount(f.amount);
        return `<div class="fl-big num">${gbpP(a.pence)}</div><div class="fl-rows">${row('From', f.from ? esc(f.from) : 'Anyone you share it with')}${f.note ? row('For', esc(f.note)) : ''}${row('Status after this', 'Requested, not received')}</div>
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
    const r = f.done, amt = gbpP(r.pence);
    const share = kind === 'request' ? `${firstName() || 'I'} ${firstName() ? 'is' : 'am'} asking for ${amt}${r.note ? ` for “${r.note}”` : ''}. Sent from a Resolute AI prototype: this is not a payment link.` : '';
    return `<div class="fl-out"><span class="fl-oc ok">${icon('check')}</span>
      <h3>${kind === 'add' ? 'Demo top-up recorded' : kind === 'send' ? `Demo payment to ${esc(r.name)} recorded` : 'Request created'}</h3>
      <div class="fl-big num">${amt}</div>
      <p>${kind === 'request' ? 'Status: <b>requested, not received</b>. You can cancel it from Payments.' : '<b>No money moved.</b> With a licensed provider connected, this is where the real status would appear: pending, completed or failed.'}</p>
      ${share ? `<div class="fl-share"><p>${esc(share)}</p><button class="btn sm" data-copy="${esc(share)}">${icon('copy', 's')}Copy message</button></div>` : ''}
      <p class="fl-help">Reference ${esc(r.id)} · ${new Date(r.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · demo record in this browser</p></div>
      <div class="fl-go"><button class="btn lg gilt" data-sh-close>Done</button><a class="btn lg ghost" href="#payments" data-sh-close>View in Payments</a></div>`;
  };

  const draw = (focus = true) => {
    const last = f.done || f.fail;
    body.innerHTML = `<div class="fl fl-${kind}">${head()}<div class="fl-b">${last ? outcome() : screens[kind][f.step]() + err(f.error)}</div>
      ${last ? '' : `<div class="fl-go"><button class="btn lg gilt" data-next ${f.busy ? 'disabled aria-busy="true"' : ''}>${f.busy ? '<span class="fl-spin" aria-hidden="true"></span>Recording…' : esc(actionLabel())}</button><button class="btn lg ghost" data-sh-close>Cancel</button></div>`}</div>`;
    if (focus) {
      const t = body.querySelector('[aria-invalid="true"]') || body.querySelector('.fl-b input');
      (t && !last ? t : body.querySelector('h2'))?.focus({ preventScroll: true });
    }
  };

  const validate = () => {
    const s = f.step;
    if (kind === 'add' && s === 0) { const m = METHODS.find((x) => x.id === f.method); return m?.planned ? `${m.name} is planned and not available yet.` : ''; }
    if (kind === 'send' && s === 0) { const d = DESTS.find((x) => x.id === f.dest); if (d?.planned) return `${d.name} is planned and not available yet.`; const n = checkName(f.name); if (!n.ok) return n.error; f.name = n.value; return ''; }
    if ((kind === 'add' && s === 1) || (kind === 'send' && s === 1) || (kind === 'request' && s === 0)) {
      const a = checkAmount(f.amount); if (!a.ok) return a.error;
      if (kind === 'send') { const r = checkNote(f.ref); if (!r.ok) return r.error; }
      if (kind === 'request') { const r = checkNote(f.note, 40); if (!r.ok) return r.error; if (f.from) { const n = checkName(f.from); if (!n.ok) return 'Check the name, or leave it blank.'; } }
      return '';
    }
    return '';
  };

  const submit = async () => {
    f.busy = true; draw(false);
    try {
      const pence = checkAmount(f.amount).pence;
      f.done = kind === 'add' ? await provider.fund({ method: f.method, pence })
        : kind === 'send' ? await provider.send({ dest: f.dest, name: f.name, pence, ref: f.ref.trim() })
          : await provider.request({ pence, note: f.note.trim(), from: f.from.trim() });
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
      body.addEventListener('input', (e) => { const k = e.target.dataset.k; if (k) { f[k] = e.target.value; if (f.error) { f.error = ''; const p = body.querySelector('.fl-err'); if (p) { p.hidden = true; p.innerHTML = ''; } e.target.removeAttribute('aria-invalid'); } } });
      body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); body.querySelector('[data-next]')?.click(); } });
      body.addEventListener('click', (e) => {
        const pick = e.target.closest('[data-pick]');
        if (pick) { if (pick.getAttribute('aria-disabled') === 'true') { f.error = `${pick.querySelector('b').textContent} is planned and not available yet.`; draw(false); body.querySelector(`[data-pick="${pick.dataset.pick}"]`)?.focus(); return; } f[kind === 'add' ? 'method' : 'dest'] = pick.dataset.pick; f.error = ''; draw(false); body.querySelector(`[data-pick="${pick.dataset.pick}"]`)?.focus(); return; }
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
