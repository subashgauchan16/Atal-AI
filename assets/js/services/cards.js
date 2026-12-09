// Demo card state. No card has been issued and no provider is connected, so everything here is a
// simulation kept in this browser: whether the card is frozen, its monthly limit and which kinds of
// payment are switched on. Nothing is enforced, because there is nothing to enforce it on.
//
// The one thing that is real is the statement. "Everyday payments" are rows from the statement the
// person loaded (or the labelled invented one) in the categories a card usually pays for. They are
// shown as context for the limit, and are never described as payments made with this card.
import { store } from '../lib/dom.js';
import { emit, log } from '../state.js';
import { getFlow, isSpend } from '../views/cashflow.js';
import { home, homeCode, fmtHome } from './currency.js';

const DEFAULTS = { frozen: false, limit: 1500, online: true, contactless: true, atm: true };
/** Monthly limit choices in the person's own currency (a rupee account gets rupee-sized limits). */
export const limitOptions = () => home().limits || [500, 1000, 1500, 2500, 5000];
export const CONTROLS = [
  { id: 'online', label: 'Online payments', sub: 'Websites, apps and subscriptions', icon: 'globe' },
  { id: 'contactless', label: 'Contactless', sub: 'Tap to pay in shops', icon: 'nfc' },
  { id: 'atm', label: 'Cash machines', sub: 'Withdrawals at an ATM', icon: 'cash' },
];
const LABEL = { online: 'Online payments', contactless: 'Contactless', atm: 'Cash machine withdrawals' };

export function cardState() {
  const st = { ...DEFAULTS, ...store.get('card', {}) }, opts = limitOptions();
  // A limit set in another currency (or before limits followed the currency) falls back to the middle choice.
  if (st.limitCur !== homeCode() || !opts.includes(st.limit)) st.limit = opts[2];
  return st;
}

export function setCard(patch) {
  const next = { ...cardState(), ...patch, limitCur: homeCode() };
  store.set('card', next);
  if ('frozen' in patch) log({ level: 'ok', title: next.frozen ? 'Demo card frozen' : 'Demo card unfrozen', detail: 'Simulated in this browser · no card provider connected' });
  else if ('limit' in patch) log({ level: 'ok', title: 'Demo card limit changed', detail: `${fmtHome(next.limit, { dp: 0 })} a month · simulated` });
  else for (const k of Object.keys(patch)) if (LABEL[k]) log({ level: 'ok', title: `${LABEL[k]} ${next[k] ? 'on' : 'off'}`, detail: 'Demo card control · simulated' });
  emit('cards');
  return next;
}

// Categories a debit card usually pays for. Rent, bills, loans and transfers leave by other routes.
const CARD_CATS = new Set(['groceries', 'transport', 'eating', 'shopping', 'fun', 'health', 'subs', 'cash']);
const isCardStyle = (r) => isSpend(r) && CARD_CATS.has(r.cat);
const monthOf = (r) => r.date.toISOString().slice(0, 7);

/** Newest everyday payments in the statement. Empty when no statement is loaded. */
export function cardRows(n = 6) {
  const f = getFlow(); if (!f) return [];
  return f.rows.filter(isCardStyle).sort((a, b) => b.date - a.date).slice(0, n);
}

/** Everyday spending in the latest statement month, for the limit bar. Null without a statement. */
export function cardSpend() {
  const f = getFlow(); if (!f || !f.months.length) return null;
  const last = f.months.at(-1), rows = f.rows.filter((r) => isCardStyle(r) && monthOf(r) === last);
  return {
    total: -rows.reduce((a, r) => a + r.amt, 0), count: rows.length,
    atm: rows.filter((r) => r.cat === 'cash').length,
    monthName: new Date(last + '-01').toLocaleDateString('en-GB', { month: 'long' }),
  };
}
