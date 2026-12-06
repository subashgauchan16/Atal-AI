// Forecasts of how much a price may move, never which way.
//
// Resolute Quant has not validated any model that calls direction: its direction models failed their
// tests. The one that passed forecasts volatility (HAR 5-day volatility). So a forecast here is an
// expected range: "FTSE 100 over the next 5 trading days, ±1.8%". It resolves when the horizon ends and
// is scored one way only: did the move come in inside the range or not.
//
// The real record is empty: no model is connected to this app yet. The sample history below is invented
// from the simulated price paths, for the prototype, and the page shows it only behind a labelled toggle.
import { byId, series, quote } from './market.js';

function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const MODEL = { id: 'har-vol', name: 'Volatility model', detail: 'HAR 5-day volatility. Passed its development tests in Resolute Quant (development only, not used for trading); not yet connected to this app.' };
const POOL = ['ukx', 'azn', 'shel', 'gc', 'gbpusd', 'spx', 'hsba', 'cl', 'rr', 'ulvr', 'dax', 'bp', 'hg', 'n225'];
/** Expected range as ± percent: one standard deviation of the move over `days` trading days. */
export const band = (inst, days) => (byId[inst].vol / Math.sqrt(252)) * Math.sqrt(days);

function sampleHistory() {
  const r = rng(20261204), out = [];
  for (let k = 0; k < 24; k++) {
    const inst = POOL[k % POOL.length], daily = series(inst, '1Y'), n = daily.length;
    const days = [5, 5, 10, 20][Math.floor(r() * 4)];
    const madeIdx = n - 30 - Math.floor(r() * 180);
    const from = daily[madeIdx].v, end = daily[madeIdx + days];
    const b = band(inst, days), move = (end.v / from - 1) * 100;
    out.push({ id: 'fs' + k, inst, days, band: b, from, made: daily[madeIdx].t, due: end.t, resolved: end.t, move, status: Math.abs(move) <= b ? 'inside' : 'outside', sample: true });
  }
  return out.sort((a, b) => b.made - a.made);
}
function sampleOpen() {
  const mk = (inst, days, ago) => { const d = series(inst, '1M'), at = d[Math.max(0, d.length - 1 - ago)]; return { id: 'fo' + inst, inst, days, band: band(inst, days), from: at.v, made: new Date(Date.now() - ago * 864e5), due: new Date(Date.now() + (days * 7 / 5 - ago) * 864e5), status: 'open', sample: true }; };
  return [mk('ukx', 5, 1), mk('gc', 10, 3), mk('gbpusd', 5, 2), mk('azn', 20, 6)];
}

export const tracker = { real: [], sample: [...sampleOpen(), ...sampleHistory()] };

/** Counts only. No hit rate, accuracy score or calibration is shown for any record. */
export function counts(list) {
  const resolved = list.filter((f) => f.status !== 'open').length;
  return { made: list.length, resolved, open: list.length - resolved };
}
/** Settle open forecasts whose horizon has ended, against the latest prices. */
export function resolveDue(list) {
  const now = new Date();
  for (const f of list) {
    if (f.status !== 'open' || now < f.due) continue;
    const move = (quote(f.inst).price / f.from - 1) * 100;
    Object.assign(f, { move, resolved: now, status: Math.abs(move) <= f.band ? 'inside' : 'outside' });
  }
}
