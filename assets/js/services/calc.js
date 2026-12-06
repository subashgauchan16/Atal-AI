// Deterministic financial calculations. These run in the browser and are the only
// results the interface marks "Checked": the arithmetic is re-run and compared before display.
import { PORTFOLIO, CORR } from './sample-data.js';

const round2 = (v) => Math.round(v * 100) / 100;

/** Price change of a bond fund for a yield move, by modified duration (first-order). */
export const durationImpactPct = (duration, shockPP) => -duration * shockPP;

/** Impact of a parallel rate shock on each holding. */
export function rateShock(shockPP, holdings = PORTFOLIO) {
  const rows = holdings.map((h) => {
    if (h.kind === 'bond') {
      const p = durationImpactPct(h.duration, shockPP);
      return { ...h, method: 'Duration', formula: `−${h.duration} × ${fmtPP(shockPP)} = ${p.toFixed(2)}%`, pctChange: p, gbpChange: round2(h.value * p / 100), verified: true };
    }
    if (h.kind === 'cash') {
      const inc = round2(h.value * shockPP / 100);
      return { ...h, method: 'Income', formula: `£${h.value.toLocaleString('en-GB')} × ${fmtPP(shockPP)} a year`, pctChange: 0, gbpChange: 0, income: inc, verified: true };
    }
    const p = h.rateSens * shockPP;
    return { ...h, method: 'Estimate', formula: `${h.rateSens}% per 1pp × ${shockPP} (assumed)`, pctChange: p, gbpChange: round2(h.value * p / 100), verified: false };
  });
  const total = holdings.reduce((s, h) => s + h.value, 0);
  const checked = round2(rows.filter((r) => r.verified).reduce((s, r) => s + r.gbpChange, 0));
  const estimated = round2(rows.filter((r) => !r.verified).reduce((s, r) => s + r.gbpChange, 0));
  const income = round2(rows.reduce((s, r) => s + (r.income || 0), 0));
  return { rows, total, checked, estimated, net: round2(checked + estimated), netPct: ((checked + estimated) / total) * 100, income };
}

const fmtPP = (pp) => `${pp >= 0 ? '+' : '−'}${Math.abs(pp)}pp`;

/** Future value with monthly compounding. */
export const futureValue = (principal, annualRatePct, years) => principal * (1 + annualRatePct / 100 / 12) ** (12 * years);

/** Compare saving a lump sum in a cash ISA vs overpaying a mortgage (interest saved, simplified). */
export function isaVsMortgage({ amount = 5000, isaRate = 4.1, mortgageRate = 4.6, years = 5 } = {}) {
  const isa = futureValue(amount, isaRate, years) - amount;
  const mort = futureValue(amount, mortgageRate, years) - amount;
  const series = [];
  for (let y = 0; y <= years; y++) series.push({ y, isa: futureValue(amount, isaRate, y) - amount, mort: futureValue(amount, mortgageRate, y) - amount });
  return { amount, isaRate, mortgageRate, years, isaGain: round2(isa), mortSaving: round2(mort), diff: round2(mort - isa), series };
}

/** Emergency fund range from monthly essential spending. */
export function emergencyFund({ monthly = 1850, low = 3, high = 6, saved = 5300 } = {}) {
  return { monthly, low, high, lowTarget: monthly * low, highTarget: monthly * high, saved, monthsCovered: saved / monthly };
}

/** Bond price curve for an explainer: price per £100 for a yield range, given duration. */
export function priceYieldCurve(duration = 7.8, base = 4.2) {
  const pts = [];
  for (let y = base - 2; y <= base + 2.0001; y += 0.25) pts.push({ y: round2(y), price: round2(100 * (1 - duration * (y - base) / 100 + 0.5 * (duration ** 2 + duration) * ((y - base) / 100) ** 2)) });
  return pts;
}

/** Parametric one-day value at risk at 95%, sample correlation assumptions. */
export function valueAtRisk(holdings = PORTFOLIO, z = 1.645) {
  const total = holdings.reduce((s, h) => s + h.value, 0);
  const w = holdings.map((h) => h.value / total);
  let variance = 0;
  holdings.forEach((a, i) => holdings.forEach((b, j) => {
    if (!a.vol || !b.vol) return;
    const key = [a.kind, b.kind].sort().join('|');
    const rho = i === j ? 1 : (CORR[key] ?? 0);
    variance += w[i] * w[j] * (a.vol / 100) * (b.vol / 100) * rho;
  }));
  const annualVol = Math.sqrt(variance);
  const dailyVol = annualVol / Math.sqrt(252);
  return { total, annualVol: annualVol * 100, dailyVol: dailyVol * 100, var95: round2(total * dailyVol * z) };
}

/** Combined scenario: rate shock (pp), equity move (%), GBP move (% vs basket; + = stronger pound). */
export function scenario({ rate = 0, equity = 0, fx = 0 }, holdings = PORTFOLIO) {
  const rows = holdings.map((h) => {
    let p = 0;
    const parts = [];
    if (h.kind === 'bond') { const r = durationImpactPct(h.duration, rate); p += r; parts.push({ k: 'Rates', v: r }); }
    if (h.kind === 'equity') {
      parts.push({ k: 'Equities', v: equity }); p += equity;
      const r = h.rateSens * rate; parts.push({ k: 'Rates', v: r }); p += r;
      const f = -fx * h.fxShare; parts.push({ k: 'Currency', v: f }); p += f;
    }
    return { ...h, pctChange: p, gbpChange: round2(h.value * p / 100), parts };
  });
  const total = holdings.reduce((s, h) => s + h.value, 0);
  const change = round2(rows.reduce((s, r) => s + r.gbpChange, 0));
  return { rows, total, change, changePct: (change / total) * 100 };
}

/** Independent re-check used by the "verified" badge: recompute and compare to the cent. */
export function verifySum(lines, expected) {
  const sum = round2(lines.reduce((s, v) => s + v, 0));
  return Math.abs(sum - expected) < 0.005;
}
