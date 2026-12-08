// Payments boundary.
//
// Resolute has no payment provider, bank integration or e-money licence yet, so no money can move.
// Every payment operation goes through `provider`, which here is the demo provider: it validates the
// request, records the outcome in a demo ledger kept in this browser, and marks every record as a demo.
//
// A licensed provider (an FCA-authorised payment or e-money institution) would implement the same three
// calls server-side: fund(), send(), request(). Card numbers, security codes and bank logins would be
// collected only in the provider's own hosted fields or its open-banking consent screen, never by this
// page, and never stored here. Recipient bank details likewise belong to the provider's flow.
import { store } from '../lib/dom.js';
import { cur, homeCode, fmtIn } from './currency.js';


/** Funding methods the app could offer. None is connected in this build. */
export const METHODS = [
  { id: 'bank', name: 'Bank transfer from your UK bank', note: 'Open banking: you approve it in your own bank’s app', icon: 'bank', eta: 'Usually instant' },
  { id: 'card', name: 'Debit card', note: 'Card details entered in the provider’s secure form, not here', icon: 'card', eta: 'Instant' },
  { id: 'nepal', name: 'From a bank in Nepal', note: 'Needs a licensed partner on both sides; see the Pay from Nepal planner', icon: 'globe', eta: 'Planned', planned: true },
];

/** Destinations a payment could go to. Details would be collected by the provider when live. */
export const DESTS = [
  { id: 'uk', name: 'UK bank account', note: 'Sort code and account number · they receive pounds (GBP)', icon: 'bank', receives: 'GBP', acct: 'uk' },
  { id: 'contact', name: 'Resolute user', note: 'By name or phone, once accounts exist · same currency as yours', icon: 'user' },
  { id: 'nepal', name: 'Bank or wallet in Nepal', note: 'Planned with licensed partners · they would receive rupees (NPR)', icon: 'globe', planned: true, receives: 'NPR' },
];
/** The currency the recipient's account holds. */
export const receiveCode = (dest) => DESTS.find((d) => d.id === dest)?.receives || homeCode();

/** UK account details, checked for format only. Only the last four digits of the account are kept. */
export function checkUkAccount(sortRaw, acctRaw) {
  const sort = String(sortRaw ?? '').replace(/[\s-]/g, ''), acct = String(acctRaw ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(sort)) return { ok: false, error: 'Enter the 6-digit sort code, like 12-34-56.' };
  if (!/^\d{8}$/.test(acct)) return { ok: false, error: 'Enter the 8-digit account number.' };
  return { ok: true, sort: `${sort.slice(0, 2)}-${sort.slice(2, 4)}-${sort.slice(4)}`, last4: acct.slice(-4) };
}

/** Parse and check an amount typed by a person. Returns pence to avoid float drift. */
export function checkAmount(raw, code = homeCode()) {
  const c = cur(code), t = String(raw ?? '').replace(/[^\d.]/g, '');
  if (!t) return { ok: false, error: 'Enter an amount.' };
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return { ok: false, error: 'Use numbers only, with up to two decimal places.' };
  const pence = Math.round(parseFloat(t) * 100);
  if (pence < c.min * 100) return { ok: false, error: `The smallest amount is ${fmtIn(code, c.min)}.` };
  if (pence > c.max * 100) return { ok: false, error: `The demo limit is ${fmtIn(code, c.max, { dp: 0 })} per payment.` };
  return { ok: true, pence, pounds: pence / 100 };
}
export function checkName(raw) {
  const t = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (t.length < 2) return { ok: false, error: 'Enter the recipient’s name.' };
  if (t.length > 60) return { ok: false, error: 'Keep the name under 60 characters.' };
  if (/\d{6,}/.test(t)) return { ok: false, error: 'Put the account number in its own box, not in the name.' };
  return { ok: true, value: t };
}
export function checkNote(raw, max = 18) {
  const t = String(raw ?? '').trim();
  if (t.length > max) return { ok: false, error: `Keep it to ${max} characters, as banks do for references.` };
  if (/\d{8,}/.test(t)) return { ok: false, error: 'Leave out long numbers such as card or account numbers.' };
  return { ok: true, value: t };
}

// ── Demo provider ───────────────────────────────────────────────────────
const KEY = 'demopay';
const ledger = () => store.get(KEY, []);
const save = (l) => store.set(KEY, l.slice(0, 60));
const id = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const demo = {
  id: 'demo', name: 'Demo provider', live: false,
  async fund({ method, pence, ccy = homeCode() }) {
    const m = METHODS.find((x) => x.id === method);
    if (!m) throw new Error('Choose how to add money.');
    if (m.planned) throw new Error(`${m.name} is planned and not available yet.`);
    const rec = { id: id('add'), kind: 'add', method, pence, ccy, at: Date.now(), status: 'demo', demo: true };
    save([rec, ...ledger()]); return rec;
  },
  async send({ dest, name, pence, ref, ccy = homeCode(), toCcy, toPence, rate, sort, last4 }) {
    const d = DESTS.find((x) => x.id === dest);
    if (!d) throw new Error('Choose where the money goes.');
    if (d.planned) throw new Error(`${d.name} is planned and not available yet.`);
    const rec = { id: id('snd'), kind: 'send', dest, name, pence, ref, ccy, toCcy: toCcy || ccy, toPence: (toCcy || ccy) === ccy ? pence : toPence ?? null, rate: (toCcy || ccy) === ccy ? 1 : rate ?? null, sort, last4, at: Date.now(), status: 'demo', demo: true };
    save([rec, ...ledger()]); return rec;
  },
  async request({ pence, note, from, ccy = homeCode() }) {
    const rec = { id: id('req'), kind: 'request', pence, note, from, ccy, at: Date.now(), status: 'open', demo: true };
    save([rec, ...ledger()]); return rec;
  },
};

/** The active provider. Swap for a server-backed one when a licensed partner is in place. */
export const provider = demo;
export const activity = () => ledger();
export const openRequests = () => ledger().filter((r) => r.kind === 'request' && r.status === 'open');
export function cancelRequest(rid) { save(ledger().map((r) => (r.id === rid ? { ...r, status: 'cancelled' } : r))); }
export function clearDemo() { store.set(KEY, []); }
/** An amount in minor units, in a record's own currency (older records are pounds). */
export const gbpP = (pence, sign = '', code = homeCode()) => sign + fmtIn(code, pence / 100);
export const recAmt = (r, sign = '') => gbpP(r.pence, sign, r.ccy || 'GBP');
