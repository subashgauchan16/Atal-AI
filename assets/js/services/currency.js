// Currencies. A person chooses the currency of their own money (their account, statement, payments and
// card limits) at sign-up or in Settings. Amounts are shown in that currency as they are: nothing is
// converted, because a statement is already in its account's currency.
//
// The one place money crosses currencies is a payment whose recipient's account is in another
// currency. There the screens show both sides: what you send, and what they receive. The rate is a
// reference rate (Alpha Vantage, when it can be reached) and is labelled as such: the provider's own
// rate and fee would decide the real amount.
import { settings, setSetting } from './account.js';
import * as live from './live.js';

export const CURRENCIES = [
  { code: 'GBP', sym: '£', name: 'Pound sterling', locale: 'en-GB', min: 1, max: 5000, chips: [20, 50, 100, 250], limits: [500, 1000, 1500, 2500, 5000] },
  { code: 'NPR', sym: 'Rs ', name: 'Nepali rupee', locale: 'en-IN', min: 100, max: 800000, chips: [1000, 5000, 10000, 25000], limits: [50000, 100000, 200000, 400000, 800000] },
  { code: 'EUR', sym: '€', name: 'Euro', locale: 'en-IE', min: 1, max: 5000, chips: [20, 50, 100, 250], limits: [500, 1000, 1500, 2500, 5000] },
  { code: 'USD', sym: '$', name: 'US dollar', locale: 'en-US', min: 1, max: 5000, chips: [20, 50, 100, 250], limits: [500, 1000, 2000, 3000, 5000] },
  { code: 'INR', sym: '₹', name: 'Indian rupee', locale: 'en-IN', min: 100, max: 500000, chips: [1000, 5000, 10000, 25000], limits: [25000, 50000, 100000, 200000, 400000] },
  { code: 'AUD', sym: 'A$', name: 'Australian dollar', locale: 'en-AU', min: 1, max: 8000, chips: [20, 50, 100, 250], limits: [1000, 2000, 3000, 5000, 8000] },
  { code: 'CAD', sym: 'C$', name: 'Canadian dollar', locale: 'en-CA', min: 1, max: 8000, chips: [20, 50, 100, 250], limits: [1000, 2000, 3000, 5000, 8000] },
  { code: 'AED', sym: 'AED ', name: 'UAE dirham', locale: 'en-AE', min: 5, max: 20000, chips: [50, 100, 250, 500], limits: [2000, 4000, 6000, 10000, 20000] },
  { code: 'QAR', sym: 'QAR ', name: 'Qatari riyal', locale: 'en-QA', min: 5, max: 20000, chips: [50, 100, 250, 500], limits: [2000, 4000, 6000, 10000, 20000] },
];
const BY = Object.fromEntries(CURRENCIES.map((c) => [c.code, c]));
export const cur = (code) => BY[code] || BY.GBP;

/** The person's own currency. */
export const homeCode = () => (BY[settings.currency] ? settings.currency : 'GBP');
export const home = () => cur(homeCode());
export function setHome(code) { if (BY[code]) setSetting('currency', code); }

/** A sensible default from a home city's country, for the sign-up form. */
export const codeForCountry = (country) => ({ Nepal: 'NPR', 'United Kingdom': 'GBP' }[country] || 'GBP');

/** 1,234.56 with the currency's symbol and a proper minus sign. */
export function fmtIn(code, v, { dp = 2, sign = false } = {}) {
  const c = cur(code);
  const s = Math.abs(v).toLocaleString(c.locale, { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + c.sym + s;
}
/** In the person's own currency. */
export const fmtHome = (v, o) => fmtIn(homeCode(), v, o);

// Reference rates, fetched once per pair and kept for ten minutes.
const cache = new Map();
/** { rate, when, source } for 1 unit of `from` in `to`, or null if no reference rate can be had. */
export async function refRate(from, to) {
  if (from === to) return { rate: 1, when: '', source: 'same currency' };
  const k = from + to, hit = cache.get(k);
  if (hit && Date.now() - hit.at < 600000) return hit.v;
  try {
    const r = await live.fx(from, to);
    const v = { rate: r.rate, when: r.when, source: 'Alpha Vantage reference rate' };
    cache.set(k, { at: Date.now(), v }); return v;
  } catch { return null; }
}
