// User portfolio: holdings valued in GBP from the simulated feed. Kept in this browser.
import { store } from '../lib/dom.js';
import { byId, quote, series, stats } from './market.js';

export const HOLDABLE = (i) => i.kind === 'equity' || i.kind === 'crypto' || i.id === 'gc' || i.id === 'si';
export const CLASS = (i) => (i.kind === 'equity' ? 'Equities' : i.kind === 'crypto' ? 'Crypto' : 'Commodities');
export const unitLabel = (i) => (i.cur === 'GBX' ? 'pence per share' : i.kind === 'crypto' ? `${i.cur} per coin` : i.id === 'gc' || i.id === 'si' ? `${i.cur} per ounce` : `${i.cur} per unit`);
export const qtyLabel = (i) => (i.kind === 'equity' ? 'shares' : i.kind === 'crypto' ? 'coins' : 'ounces');

const EXAMPLE = [
  { id: 'h1', inst: 'azn', qty: 20, cost: 12450, added: '2025-03-14' },
  { id: 'h2', inst: 'shel', qty: 150, cost: 3520, added: '2025-06-02' },
  { id: 'h3', inst: 'hsba', qty: 400, cost: 1048, added: '2024-11-20' },
  { id: 'h4', inst: 'ulvr', qty: 60, cost: 4905, added: '2025-09-09' },
  { id: 'h5', inst: 'rr', qty: 250, cost: 812, added: '2025-01-27' },
  { id: 'h6', inst: 'btc', qty: 0.05, cost: 82400, added: '2025-04-30' },
  { id: 'h7', inst: 'gc', qty: 2, cost: 3045, added: '2025-07-15' },
];

export const book = {
  holdings: store.get('holdings', EXAMPLE),
  example: store.get('holdings', null) === null,
  useInAnswers: store.get('useFolio', false),
  save() { store.set('holdings', this.holdings); this.example = false; },
};

/** Price in instrument currency → GBP, using simulated FX. */
export function toGBP(i, px) {
  if (i.cur === 'GBX') return px / 100;
  if (i.cur === 'GBP') return px;
  if (i.cur === 'USD') return px / byId.gbpusd.price;
  if (i.cur === 'EUR') return px * byId.eurgbp.price;
  if (i.cur === 'JPY') return px / byId.gbpjpy.price;
  return px;
}

export function valuation() {
  const rows = book.holdings.filter((h) => byId[h.inst]).map((h) => {
    const i = byId[h.inst], q = quote(h.inst);
    const value = toGBP(i, q.price) * h.qty;
    const costGBP = toGBP(i, h.cost) * h.qty; // at today's FX; see note on the page
    const dayPL = (toGBP(i, q.price) - toGBP(i, i.prev)) * h.qty;
    return { ...h, i, q, value, costGBP, dayPL, totalPL: value - costGBP, totalPct: ((value - costGBP) / costGBP) * 100, vol: stats(h.inst).realisedVol, cls: CLASS(i) };
  });
  const value = rows.reduce((s, r) => s + r.value, 0);
  const cost = rows.reduce((s, r) => s + r.costGBP, 0);
  const day = rows.reduce((s, r) => s + r.dayPL, 0);
  rows.forEach((r) => { r.weight = value ? (r.value / value) * 100 : 0; });
  // One-day 95% VaR with a single assumed correlation between holdings.
  const rho = 0.5;
  let v2 = 0;
  rows.forEach((a) => rows.forEach((b) => { const sa = (a.vol / 100) / Math.sqrt(252) * a.value, sb = (b.vol / 100) / Math.sqrt(252) * b.value; v2 += sa * sb * (a === b ? 1 : rho); }));
  const var95 = 1.645 * Math.sqrt(v2);
  const classes = ['Equities', 'Crypto', 'Commodities'].map((c) => ({ c, v: rows.filter((r) => r.cls === c).reduce((s, r) => s + r.value, 0) })).filter((x) => x.v > 0);
  return { rows, value, cost, day, dayPct: value ? (day / (value - day)) * 100 : 0, total: value - cost, totalPct: cost ? ((value - cost) / cost) * 100 : 0, var95, rho, classes };
}

/** Portfolio value over a range, holding today's quantities and today's FX. */
export function history(range) {
  const rows = book.holdings.filter((h) => byId[h.inst]);
  if (!rows.length) return [];
  const all = rows.map((h) => ({ h, s: series(h.inst, range) }));
  const n = Math.min(...all.map((x) => x.s.length));
  const out = [];
  for (let k = 0; k < n; k++) {
    let v = 0;
    for (const { h, s } of all) v += toGBP(byId[h.inst], s[s.length - n + k].v) * h.qty;
    out.push({ t: all[0].s[all[0].s.length - n + k].t, v });
  }
  return out;
}
