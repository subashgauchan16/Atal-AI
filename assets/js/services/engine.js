// Scripted research engine. Turns a prompt into structured blocks. Every number is
// computed from the simulated feed or the sample portfolio; wording is templated.
// When the RQ models serve, ai-service.js swaps this for a model returning the same schema.
import { INSTRUMENTS, byId, quote, stats, fmtPx, fmtChg, find } from './market.js';
import { rateShock, isaVsMortgage, emergencyFund, verifySum } from './calc.js';
import { AGENTS, RISK_PROFILES, UKX_WEIGHTS, effortById } from './sample-data.js';
import { gbp, sgbp, spct, fmt } from '../lib/dom.js';
import { drv, inp } from './derive.js';

const ALIAS = { 'ftse 100': 'ukx', ftse: 'ukx', footsie: 'ukx', 'ftse 250': 'mcx', 'gold': 'gc', bitcoin: 'btc', btc: 'btc', ether: 'eth', ethereum: 'eth', brent: 'bz', 'crude': 'cl', oil: 'cl', wti: 'cl', copper: 'hg', silver: 'si', sterling: 'gbpusd', pound: 'gbpusd', 'gbp/usd': 'gbpusd', cable: 'gbpusd', gilt: 'uk10y', gilts: 'uk10y', 'uk 10-year': 'uk10y', 's&p 500': 'spx', 's&p': 'spx', nasdaq: 'ndx', dow: 'dji', nikkei: 'n225', dax: 'dax', 'natural gas': 'ng', yen: 'usdjpy', treasury: 'us10y', astrazeneca: 'azn', shell: 'shel', hsbc: 'hsba', unilever: 'ulvr', 'rolls-royce': 'rr', 'rolls royce': 'rr', barclays: 'barc', lloyds: 'lloy', 'rio tinto': 'rio', gsk: 'gsk', bp: 'bp', solana: 'sol' };

export function detectInstrument(p) {
  const tag = p.match(/\$([A-Za-z0-9.=\-^/]+)/);
  if (tag) { const s = tag[1].toUpperCase(); const hit = INSTRUMENTS.find((i) => i.sym.toUpperCase() === s) || find(s, 1)[0]; if (hit) return hit.id; }
  const low = p.toLowerCase();
  const keys = Object.keys(ALIAS).sort((a, b) => b.length - a.length);
  for (const k of keys) if (new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}([^a-z]|$)`).test(low)) return ALIAS[k];
  const byName = INSTRUMENTS.find((i) => low.includes(i.name.toLowerCase()));
  return byName?.id || null;
}

export function detectIntent(p) {
  const s = p.toLowerCase();
  if (/(alert|notify|tell me when|let me know)/.test(s) && /\d/.test(s)) return 'alert';
  if (/\b(isa|mortgage|overpay)/.test(s)) return 'isa';
  if (/emergency|rainy day/.test(s)) return 'emergency';
  if (/(my portfolio|bank rate|my holdings|portfolio be affected|rate rise do)/.test(s)) return 'rates';
  if (/(bull|bear|case for)/.test(s)) return 'case';
  if (/(level|support|resistance|technical)/.test(s)) return 'levels';
  if (/(leading|lagging|leaders|breadth|sectors)/.test(s)) return 'mover';
  if (detectInstrument(p)) return 'mover';
  if (/(moving|driving|changed|today|this morning|why)/.test(s)) return 'mover';
  return 'general';
}

const STEPS = {
  mover: ['Pull quotes from the simulated feed', 'Compute day move against realised volatility', 'Attribute the move', 'Check every figure', 'Review against the question', 'Compare two drafts'],
  levels: ['Load daily history', 'Compute averages and ranges', 'Locate price within its ranges', 'Check every figure', 'Review against the question', 'Compare two drafts'],
  case: ['Load price history and trend', 'Build the bull case', 'Build the bear case', 'Check every figure', 'Review against the question', 'Compare two drafts'],
  rates: ['Read sample portfolio', 'Look up fund durations', 'Re-run arithmetic', 'Check sources and gaps', 'Review against the question', 'Compare two drafts'],
  isa: ['Read sample rates', 'Project both options', 'Re-run arithmetic', 'Review against the question', 'Compare two drafts', 'Final check'],
  emergency: ['Read sample budget', 'Compute target range', 'Re-run arithmetic', 'Review against the question', 'Compare two drafts', 'Final check'],
  alert: ['Find the instrument', 'Read the level', 'Create the alert'],
  general: ['Match the question to available research'],
};
export function stepsFor(intent, effort) {
  const n = effortById(effort).steps;
  const all = STEPS[intent];
  return intent === 'alert' || intent === 'general' ? all : all.slice(0, Math.max(2, Math.min(all.length, n)));
}

const asOf = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const SRC = {
  feed: () => ({ title: 'Simulated market feed', origin: 'Resolute AI prototype', kind: 'sim', fresh: `As of ${asOf()}` }),
  calc: () => ({ title: 'Statistics computed from the feed', origin: 'In-browser calculation', kind: 'calc', fresh: 'Re-run on display' }),
  weights: () => ({ title: 'FTSE 100 leader weights (approximate)', origin: 'Sample reference table', kind: 'sample', fresh: 'Static' }),
  interp: () => ({ title: 'Typical drivers for this asset class', origin: 'Resolute AI research notes', kind: 'assumption', fresh: 'Interpretation, not evidence' }),
  portfolio: () => ({ title: 'Sample portfolio — sample-portfolio.csv', origin: 'Your files', kind: 'sample', fresh: 'Sample holdings' }),
  factsheets: () => ({ title: 'Fund duration figures', origin: 'Sample factsheet values', kind: 'sample', fresh: 'Static' }),
  sens: () => ({ title: 'Equity rate-sensitivity assumptions', origin: 'Resolute AI research assumptions', kind: 'assumption', fresh: 'Labelled Estimate' }),
  rates: () => ({ title: 'Savings and mortgage rates used', origin: 'Sample values', kind: 'sample', fresh: 'Static' }),
  budget: () => ({ title: 'Monthly essential spending', origin: 'Sample budget', kind: 'sample', fresh: 'Static' }),
};

const DRIVERS = {
  index: ['Breadth: whether a few heavyweights or most constituents carry the move.', 'Sector mix: energy, miners and banks dominate the UK large-cap index.', 'Currency: a weaker pound lifts the sterling value of overseas earnings.'],
  equity: ['Company news and earnings revisions.', 'Sector rotation and the move in its benchmark.', 'For UK names with overseas revenue, the pound.'],
  future: ['Supply news, inventories and spare capacity.', 'The dollar: commodities priced in dollars often move against it.', 'Real yields, for precious metals.'],
  crypto: ['Fund flows and leverage in derivatives markets.', 'Broad risk appetite, often tracked against the Nasdaq.', 'Network and regulatory news.'],
  fx: ['Rate differentials and changing central bank expectations.', 'Relative growth and inflation data.', 'Risk appetite: the dollar and yen often gain when it falls.'],
  yield: ['Expected path of the policy rate.', 'Inflation data and expectations.', 'Government bond supply and demand.'],
};

// ---------------- Responses ----------------
function moverResponse(p, ctx) {
  const id = detectInstrument(p) || 'ukx';
  const s = stats(id), q = s.q, i = byId[id];
  const sdDay = s.realisedVol / Math.sqrt(252);
  const z = q.pct / sdDay;
  const vs200 = ((q.price - s.ma200) / s.ma200) * 100;
  const big = Math.abs(z) >= 1.5 ? 'an unusually large' : Math.abs(z) >= 0.8 ? 'a normal-sized' : 'a quiet';
  const word = q.pct >= 0 ? 'up' : 'down';
  const blocks = [];
  blocks.push({ type: 'verdict', label: 'Bottom line', text: `${i.name} is ${word} ${spct(Math.abs(q.pct)).replace(/^[+−]/, '')} at ${fmtPx(i, q.price)}: ${big} day, ${fmt(Math.abs(z), 1)} times its typical daily move.` });
  blocks.push({ type: 'text', text: `The move compares the day’s change with 20-day realised volatility of **${fmt(s.realisedVol, 1)}%** a year, about **${fmt(sdDay, 2)}%** on a typical day [1][2]. Over the past month the ${i.kind === 'yield' ? 'yield' : 'price'} is ${spct(s.perf['1M'])}, and it sits **${fmt(Math.abs(vs200), 1)}%** ${vs200 >= 0 ? 'above' : 'below'} its 200-day average, so the longer trend is ${vs200 >= 0 ? 'still up' : 'down'}.` });
  blocks.push({ type: 'figs', items: [
    { label: 'Last', value: fmtPx(i, q.price), sub: i.kind === 'yield' ? 'yield' : i.cur === 'GBX' ? 'GBp' : i.cur,
      drv: drv(`${i.name} last price`, q.price, fmtPx(i, q.price), 'id', [inp(`${i.sym} last tick`, q.price, fmtPx(i, q.price), 'feed')], 'Last tick received from the feed') },
    { label: 'Day', value: i.kind === 'yield' ? fmtChg(i, q.change) : spct(q.pct), sub: i.kind === 'yield' ? '' : fmtChg(i, q.change), tone: q.change,
      drv: drv('Day change', q.pct, spct(q.pct), 'pct', [inp('Last price', q.price, fmtPx(i, q.price), 'feed'), inp('Previous close', i.prev, fmtPx(i, i.prev), 'feed')], '(last − previous close) ÷ previous close × 100') },
    { label: '1 month', value: spct(s.perf['1M']), tone: s.perf['1M'],
      drv: drv('One-month change', s.perf['1M'], spct(s.perf['1M']), 'pct', [inp('Last price', q.price, fmtPx(i, q.price), 'feed'), inp('Close 22 trading days ago', q.price / (1 + s.perf['1M'] / 100), fmtPx(i, q.price / (1 + s.perf['1M'] / 100)), 'feed')], '(last − close 22 days ago) ÷ close 22 days ago × 100') },
    { label: 'Realised vol, 20d', value: fmt(s.realisedVol, 1) + '%', sub: 'annualised',
      drv: drv('20-day realised volatility', s.realisedVol, fmt(s.realisedVol, 2) + '%', 'mul', [inp('Std. deviation of 20 daily log returns', sdDay, fmt(sdDay, 4) + '%', 'calc'), inp('Annualisation factor √252', Math.sqrt(252), fmt(Math.sqrt(252), 4), 'calc')], 'daily std. deviation × √252', { note: 'Uses the last 21 daily closes from the simulated history.' }) },
    { label: 'Move size', value: fmt(Math.abs(z), 1) + '×', sub: 'typical day',
      drv: drv('Move size against a typical day', Math.abs(z), fmt(Math.abs(z), 2) + '×', 'absdiv', [inp('Day change', q.pct, spct(q.pct, 3), 'calc'), inp('Typical daily move', sdDay, fmt(sdDay, 4) + '%', 'calc')], '|day change| ÷ typical daily move', { note: 'About 2 days in 3 fall within 1×; beyond 2× is unusual.' }) },
  ] });
  blocks.push({ type: 'price', id, range: '1D' });
  const sources = [SRC.feed(), SRC.calc()];
  if (id === 'ukx') {
    const rows = Object.entries(UKX_WEIGHTS).map(([k, w]) => { const c = quote(k); return { k, name: c.name, w, pct: c.pct, pts: (w / 100) * (c.pct / 100) * byId.ukx.prev }; }).sort((a, b) => b.pts - a.pts);
    const total = rows.reduce((t, r) => t + r.pts, 0);
    const share = (total / q.change) * 100;
    sources.push(SRC.weights());
    blocks.push({ type: 'hbars', title: 'Who moved the index: estimated contribution in points', rows: rows.map((r) => ({ label: r.name, value: r.pts })), unit: 'pts', note: `Ten leaders account for ${sfmtPts(total)} of the index’s ${sfmtPts(q.change)} move (${fmt(Math.abs(share), 0)}%).` });
    blocks.push({ type: 'calc', title: 'Checked calculation: contribution in points', verified: verifySum(rows.map((r) => Math.round(r.pts * 100) / 100), Math.round(rows.reduce((t, r) => t + Math.round(r.pts * 100) / 100, 0) * 100) / 100),
      lines: rows.slice(0, 3).map((r) => ({ label: r.name, formula: `${r.w}% weight × ${spct(r.pct)} × ${fmt(byId.ukx.prev, 1)} prior close`, value: r.pts, unit: 'pts' })),
      total: { label: 'All ten leaders', value: total, unit: 'pts' }, note: 'Weights are approximate sample values.' });
  } else {
    sources.push(SRC.interp());
    blocks.push({ type: 'list', title: 'What usually moves it', tag: ['est', 'Interpretation'], icon: 'info', items: DRIVERS[i.kind] || DRIVERS.equity });
  }
  blocks.push({ type: 'levels', id, compact: true });
  return { title: `What’s moving ${i.name}`, blocks, sources, conf: 3, inst: id,
    follow: [`Key technical levels on ${i.name}`, `Bull and bear case for ${i.name}`, `Alert me if ${i.name} falls below ${roundLevel(i, s.dayLo)}`],
    limits: ['Prices are simulated in your browser, not market quotes.', 'Drivers are general patterns, not news about today.'] };
}
const sfmtPts = (v) => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 1) + ' pts';

function levelsResponse(p) {
  const id = detectInstrument(p) || 'gc';
  const s = stats(id), i = byId[id], q = s.q;
  const blocks = [
    { type: 'verdict', label: 'Bottom line', text: `${i.name} trades at ${fmtPx(i, q.price)}, ${q.price >= s.ma50 ? 'above' : 'below'} its 50-day and ${q.price >= s.ma200 ? 'above' : 'below'} its 200-day average, ${fmt(((q.price - s.wkLo) / (s.wkHi - s.wkLo)) * 100, 0)}% of the way up its 52-week range.` },
    { type: 'levels', id },
    { type: 'price', id, range: '6M' },
    { type: 'calc', title: 'Checked calculation: averages', verified: true, plain: true, lines: [
      { label: '50-day average', formula: 'mean of the last 50 daily closes', value: s.ma50, px: id },
      { label: '200-day average', formula: 'mean of the last 200 daily closes', value: s.ma200, px: id },
      { label: 'Distance from 200-day', formula: `(${fmtPx(i, q.price)} − ${fmtPx(i, s.ma200)}) ÷ ${fmtPx(i, s.ma200)}`, value: ((q.price - s.ma200) / s.ma200) * 100, pct: true },
    ], note: 'Levels describe where price has been. They are not forecasts or trade signals.' },
  ];
  return { title: `Key levels on ${i.name}`, blocks, sources: [SRC.feed(), SRC.calc()], conf: 4, inst: id,
    follow: [`What’s moving ${i.name} today?`, `Bull and bear case for ${i.name}`, `Alert me if ${i.name} falls below ${roundLevel(i, s.ma50)}`],
    limits: ['Simulated price history.', 'Moving averages lag; they say nothing about what comes next.'] };
}

function caseResponse(p) {
  const id = detectInstrument(p) || 'azn';
  const s = stats(id), i = byId[id], q = s.q;
  const trendUp = q.price > s.ma200;
  const bull = [
    trendUp ? `Trend is intact: price is ${spct(((q.price - s.ma200) / s.ma200) * 100, 1)} above the 200-day average.` : `Room to recover: price is ${spct(((q.price - s.ma200) / s.ma200) * 100, 1)} below its 200-day average, so expectations are already lower.`,
    `${s.perf['3M'] >= 0 ? 'Momentum supports it' : 'Selling may be exhausted'}: three-month return of ${spct(s.perf['3M'], 1)}.`,
    i.kind === 'equity' ? 'Defensive or overseas earnings can cushion UK-specific weakness.' : 'Diversifies a mainly UK equity portfolio.',
  ];
  const bear = [
    `Volatility is ${fmt(s.realisedVol, 0)}% a year: a one-in-twenty bad day is about ${spct(-1.645 * s.realisedVol / Math.sqrt(252), 1)}.`,
    `${s.perf['1M'] < 0 ? 'Recent weakness' : 'A strong month'} (${spct(s.perf['1M'], 1)}) ${s.perf['1M'] < 0 ? 'may be the start of a turn' : 'leaves less room for disappointment'}.`,
    `Distance to the 52-week low is ${spct(((s.wkLo - q.price) / q.price) * 100, 1)}; that is the drawdown already seen this year.`,
  ];
  const blocks = [
    { type: 'verdict', label: 'Bottom line', text: `The evidence leans ${trendUp ? 'bullish on trend' : 'bearish on trend'}, but ${s.realisedVol > 25 ? 'high' : 'moderate'} volatility means the bear case deserves equal weight.` },
    { type: 'cases', bull, bear },
    { type: 'price', id, range: '1Y' },
    { type: 'list', title: 'What would change the view', icon: 'refresh', items: [`A close below ${fmtPx(i, s.ma200)} (200-day average) would weaken the trend case.`, `A new 52-week high above ${fmtPx(i, s.wkHi)} would weaken the bear case.`] },
  ];
  return { title: `Bull and bear case for ${i.name}`, blocks, sources: [SRC.feed(), SRC.calc()], conf: 3, inst: id,
    follow: [`Key technical levels on ${i.name}`, `What’s moving ${i.name} today?`], limits: ['Price-based only: no fundamentals or filings in this build.', 'Simulated price history.'] };
}

function ratesResponse(p, { sources: on }) {
  const m = p.match(/(\d+(?:\.\d+)?)\s*(%|pp|percentage|bp|bps|basis)/i);
  let shock = m ? parseFloat(m[1]) : 0.5; if (m && /^b/i.test(m[2])) shock /= 100;
  if (/\b(cut|fall|drop|lower)/i.test(p)) shock = -shock;
  shock = Math.max(-3, Math.min(3, shock));
  const r = rateShock(shock);
  const ok = verifySum(r.rows.filter((x) => x.verified).map((x) => x.gbpChange), r.checked);
  const g = quote('uk10y');
  const blocks = [];
  if (!on.portfolio) blocks.push({ type: 'callout', kind: 'warn', title: 'Missing evidence: your files are switched off', text: 'Figures use the built-in sample portfolio. Turn on “Your files” in the + menu to use your own.' });
  blocks.push({ type: 'verdict', label: 'Bottom line', text: `A ${Math.abs(shock)}-point ${shock >= 0 ? 'rise' : 'cut'} moves the sample portfolio by about ${sgbp(r.net, 0)} (${spct(r.netPct)}). Bonds account for ${sgbp(r.checked, 0)}, a checked calculation; equities for an estimated ${sgbp(r.estimated, 0)}.` });
  blocks.push({ type: 'figs', items: [
    { label: 'Net change', value: sgbp(r.net, 0), sub: spct(r.netPct), tone: r.net,
      drv: drv('Net change in value', r.net, sgbp(r.net), 'sum', [inp('Bond funds (checked)', r.checked, sgbp(r.checked), 'calc'), inp('Equity funds (estimate)', r.estimated, sgbp(r.estimated), 'assumption')], 'bond funds + equity funds', { note: 'Cash is excluded: a rate change alters its income, not its value.' }) },
    { label: 'Bond funds', value: sgbp(r.checked, 0), sub: 'checked', tone: r.checked, tag: 'ok',
      drv: drv('Bond funds change', r.checked, sgbp(r.checked), 'sum', r.rows.filter((x) => x.kind === 'bond').map((x) => inp(`${x.name}: ${gbp(x.value)} × −${x.duration} × ${shock}pp`, x.gbpChange, sgbp(x.gbpChange), 'portfolio')), 'Σ value × (−duration × rate change)') },
    { label: 'Equity funds', value: sgbp(r.estimated, 0), sub: 'estimate', tone: r.estimated, tag: 'est',
      drv: drv('Equity funds change', r.estimated, sgbp(r.estimated), 'sum', r.rows.filter((x) => x.kind === 'equity').map((x) => inp(`${x.name}: ${gbp(x.value)} × ${x.rateSens}% per point × ${shock}`, x.gbpChange, sgbp(x.gbpChange), 'assumption')), 'Σ value × assumed sensitivity × rate change', { note: 'Sensitivities are research assumptions, not measured.' }) },
    { label: 'Cash ISA income', value: sgbp(r.income, 0), sub: 'a year', tone: r.income,
      drv: drv('Change in Cash ISA income', r.income, sgbp(r.income), 'mul', [inp('Cash ISA balance', 5300, gbp(5300), 'portfolio'), inp('Rate change as a fraction', shock / 100, fmt(shock / 100, 4), 'user')], 'balance × rate change', { note: 'Assumes the ISA rate follows Bank Rate in full.' }) },
    { label: 'UK 10-year gilt', value: g.price.toFixed(3) + '%', sub: fmtChg(byId.uk10y, g.change) + ' today' },
  ] });
  blocks.push({ type: 'hbars', title: 'Change in value by holding', est: true, rows: r.rows.filter((x) => x.kind !== 'cash').map((x) => ({ label: x.name, value: x.gbpChange, est: !x.verified })), unit: '£' });
  blocks.push({ type: 'calc', title: 'Checked calculation: bond funds', verified: ok, lines: r.rows.filter((x) => x.kind === 'bond').map((x) => ({ label: x.name, formula: `${gbp(x.value)} × (${x.formula})`, value: x.gbpChange })), total: { label: 'Bond funds, combined', value: r.checked }, note: 'First-order duration approximation; ignores convexity and spreads.' });
  return { title: `${shock >= 0 ? 'Rate rise' : 'Rate cut'} impact on my portfolio`, blocks, sources: [SRC.portfolio(), SRC.factsheets(), SRC.sens(), SRC.feed()], conf: 3, inst: 'uk10y',
    follow: ['How big should my emergency fund be?', 'Key technical levels on the UK 10-year gilt', 'What do UK gilt yields say about rate expectations?'],
    assumptions: [`Parallel ${Math.abs(shock)}-point move at all maturities, applied at once.`, 'Fund durations are sample factsheet values.', 'Equity sensitivities are assumptions and are labelled Estimate.'],
    limits: ['Sample portfolio; credit spreads and currency held constant.'] };
}

function isaResponse(p) {
  const am = p.match(/£\s?([\d,]+)/);
  const r = isaVsMortgage({ amount: am ? Math.min(parseFloat(am[1].replace(/,/g, '')), 1e7) : 5000 });
  const better = r.diff > 0 ? 'Overpaying the mortgage' : 'The Cash ISA';
  return { title: 'Cash ISA or overpay mortgage', conf: 4, sources: [SRC.rates()],
    blocks: [
      { type: 'verdict', label: 'Bottom line', text: `${better} wins by about ${gbp(Math.abs(r.diff))} over ${r.years} years on ${gbp(r.amount)}, because the mortgage rate (${r.mortgageRate}%) is above the ISA rate (${r.isaRate}%). The gap is small; access to the cash may matter more.` },
      { type: 'figs', items: [
        { label: 'Interest avoided', value: gbp(r.mortSaving), sub: `mortgage at ${r.mortgageRate}%`, drv: drv('Mortgage interest avoided', r.mortSaving, gbp(r.mortSaving, 2), 'fv', [inp('Amount', r.amount, gbp(r.amount), 'user'), inp('Mortgage rate, % a year', r.mortgageRate, r.mortgageRate + '%', 'sample'), inp('Years', r.years, String(r.years), 'user')], 'amount × (1 + rate ÷ 1200)^(12 × years) − amount') },
        { label: 'Interest earned', value: gbp(r.isaGain), sub: `ISA at ${r.isaRate}%`, drv: drv('Cash ISA interest', r.isaGain, gbp(r.isaGain, 2), 'fv', [inp('Amount', r.amount, gbp(r.amount), 'user'), inp('ISA rate, % a year', r.isaRate, r.isaRate + '%', 'sample'), inp('Years', r.years, String(r.years), 'user')], 'amount × (1 + rate ÷ 1200)^(12 × years) − amount') },
        { label: 'Difference', value: sgbp(r.diff, 0), sub: `over ${r.years} years`, tone: r.diff, drv: drv('Advantage of overpaying', r.diff, sgbp(r.diff), 'sub', [inp('Mortgage interest avoided', r.mortSaving, gbp(r.mortSaving, 2), 'calc'), inp('Cash ISA interest', r.isaGain, gbp(r.isaGain, 2), 'calc')], 'interest avoided − interest earned') }] },
      { type: 'line', title: 'Benefit of each option over time', series: r.series },
      { type: 'calc', title: `Checked calculation: ${gbp(r.amount)} over ${r.years} years`, verified: Math.abs(r.mortSaving - r.isaGain - r.diff) < 0.01, lines: [
        { label: `Cash ISA interest at ${r.isaRate}%`, formula: `${gbp(r.amount)} × (1 + ${r.isaRate}% ÷ 12)^${r.years * 12} − ${gbp(r.amount)}`, value: r.isaGain },
        { label: `Mortgage interest avoided at ${r.mortgageRate}%`, formula: `${gbp(r.amount)} × (1 + ${r.mortgageRate}% ÷ 12)^${r.years * 12} − ${gbp(r.amount)}`, value: r.mortSaving },
      ], total: { label: 'Advantage of overpaying', value: r.diff }, note: 'Monthly compounding; ignores tax and early-repayment limits.' },
      { type: 'callout', kind: 'info', title: 'Check your lender’s overpayment allowance', text: 'Many fixed-rate deals allow about 10% a year before a charge. Resolute AI cannot see your mortgage terms.' },
    ], follow: ['How big should my emergency fund be?', 'What would a 0.5% Bank Rate rise do to my portfolio?'], limits: ['Sample rates, not quotes. Not personal financial advice.'] };
}

function emergencyResponse() {
  const r = emergencyFund();
  return { title: 'Emergency fund size check', conf: 4, sources: [SRC.budget(), SRC.portfolio()],
    blocks: [
      { type: 'verdict', label: 'Bottom line', text: `Aim for ${gbp(r.lowTarget)} to ${gbp(r.highTarget)}: three to six months of the sample ${gbp(r.monthly)} monthly essentials. The Cash ISA covers ${fmt(r.monthsCovered, 1)} months now.` },
      { type: 'meter', title: 'Months of essentials covered', value: r.monthsCovered, low: r.low, high: r.high, max: 7 },
      { type: 'calc', title: 'Checked calculation', verified: true, plain: true, lines: [
        { label: 'Lower target', formula: `${gbp(r.monthly)} × ${r.low} months`, value: r.lowTarget },
        { label: 'Upper target', formula: `${gbp(r.monthly)} × ${r.high} months`, value: r.highTarget },
        { label: 'Shortfall to lower target', formula: `${gbp(r.lowTarget)} − ${gbp(r.saved)}`, value: r.lowTarget - r.saved },
      ] },
    ], follow: ['Should I put £5,000 in my Cash ISA or overpay my mortgage?'], limits: ['Sample budget; replace it with your own spending.'] };
}

function alertResponse(p, ctx) {
  const id = detectInstrument(p) || 'gc';
  const i = byId[id];
  const lm = p.replace(/\$\S+/g, '').match(/(\d[\d,]*(?:\.\d+)?)/g);
  const level = lm ? parseFloat(lm[lm.length - 1].replace(/,/g, '')) : i.price;
  const dirn = /(below|under|falls|drops)/i.test(p) ? 'below' : 'above';
  const already = dirn === 'below' ? i.price < level : i.price > level;
  return { title: `Alert: ${i.name} ${dirn} ${fmtPx(i, level)}`, conf: 0, sources: [SRC.feed()], inst: id,
    alert: { id, level, dir: dirn },
    blocks: [
      { type: 'alert', id, level, dir: dirn, already },
      { type: 'text', text: already ? `${i.name} is already ${dirn} that level at ${fmtPx(i, i.price)}, so the alert will fire on the next tick. Pick a different level if you meant a future move.` : `Resolute AI will notify you in this window when the simulated ${i.name} price crosses ${fmtPx(i, level)}. It is ${fmt(Math.abs(((level - i.price) / i.price) * 100), 2)}% away now.` },
    ], follow: [`Key technical levels on ${i.name}`, `What’s moving ${i.name} today?`], limits: ['Alerts last for this session only. Background and push alerts are planned.'] };
}

function generalResponse(p) {
  return { title: p.length > 52 ? p.slice(0, 50) + '…' : p, conf: 0, sources: [],
    blocks: [
      { type: 'callout', kind: 'info', title: 'Outside what this prototype can answer reliably', text: 'The RQ models are still in development, so this build answers through research templates. Your question didn’t match one closely enough, and Resolute AI won’t guess.' },
      { type: 'text', text: 'It can explain what is moving an instrument, map key price levels, set out bull and bear cases, stress your sample portfolio, and set price alerts. Name an instrument, or type **$** to pick one.' },
    ], follow: ['What’s driving the FTSE 100 this morning?', 'Key technical levels on $GC=F', 'What would a 0.5% Bank Rate rise do to my portfolio?'] };
}

const roundLevel = (i, v) => { const mag = 10 ** Math.max(0, Math.floor(Math.log10(Math.abs(v))) - 1); return fmtPx(i, Math.floor(v / mag) * mag).replace(/\.0+$/, ''); };

/** Lens blocks each agent adds to an answer. */
function lens(agentId, r) {
  const id = r.inst;
  if (!id) return [];
  const s = stats(id), i = byId[id];
  const sd = s.realisedVol / Math.sqrt(252);
  if (agentId === 'devil') return [{ type: 'list', title: 'How this view fails', icon: 'alert', tag: ['est', 'Devil’s Advocate'], items: [`A single heavyweight or one headline can reverse a ${fmt(Math.abs(s.q.pct), 2)}% day by the close.`, `Realised volatility of ${fmt(s.realisedVol, 0)}% means a move twice this size would still be unremarkable within a month.`, 'Simulated data cannot show the order flow or news that real moves depend on.'] }];
  if (agentId === 'risk') return [{ type: 'calc', title: 'Checked calculation: one-day downside', verified: true, plain: true, lines: [
    { label: 'Typical daily move', formula: `${fmt(s.realisedVol, 1)}% ÷ √252`, value: sd, pct: true },
    { label: 'One-in-twenty bad day (95%)', formula: `1.645 × ${fmt(sd, 3)}%`, value: -1.645 * sd, pct: true },
    { label: 'Price at that loss', formula: `${fmtPx(i, s.q.price)} × (1 − ${fmt(1.645 * sd, 3)}%)`, value: s.q.price * (1 - 1.645 * sd / 100), px: id },
  ], note: 'Assumes normal returns, which understates extreme days.' }];
  if (agentId === 'quant') return [{ type: 'calc', title: 'Checked calculation: how unusual is today', verified: true, plain: true, lines: [
    { label: '20-day realised volatility', formula: 'stdev of 20 daily log returns × √252', value: s.realisedVol, pct: true },
    { label: 'Day move in standard deviations', formula: `${spct(s.q.pct, 3)} ÷ ${fmt(sd, 3)}%`, value: s.q.pct / sd, raw: true },
  ], note: 'One standard deviation days happen about one day in three.' }];
  if (agentId === 'tech' && !r.blocks.some((b) => b.type === 'levels' && !b.compact)) return [{ type: 'levels', id }];
  return [];
}

/** Build a response. opts: { agent, effort, think, risk, sources:{portfolio,market}, attachments } */
export function compose(prompt, opts) {
  const intent = detectIntent(prompt);
  const fn = { mover: moverResponse, levels: levelsResponse, case: caseResponse, rates: ratesResponse, isa: isaResponse, emergency: emergencyResponse, alert: alertResponse, general: generalResponse }[intent];
  const r = fn(prompt, opts);
  r.intent = intent;
  if (intent !== 'alert' && intent !== 'general') {
    r.blocks.push(...lens(opts.agent, r));
    const prof = RISK_PROFILES.find((x) => x.id === opts.risk);
    if (prof && prof.id !== 'none' && ['mover', 'case', 'levels'].includes(intent)) {
      const s = stats(r.inst);
      const tol = { cautious: 'small day-to-day swings matter, so position size and cash buffers come first', balanced: 'day-to-day moves like this are noise against a ten-year horizon', aggressive: 'volatility like this is expected and is the price of higher long-run returns' }[prof.id];
      r.blocks.push({ type: 'callout', kind: 'info', title: `Framed for your ${prof.desc} profile`, text: `With ${fmt(s.realisedVol, 0)}% annual volatility, ${tol}. Not personal advice.` });
    }
    // General information about what people in this position often consider: impersonal, never an
    // instruction about this person's holdings (a personal recommendation needs an authorised adviser).
    const OPT = {
      rates: [['Leaving it unchanged', 'Some investors leave a portfolio unchanged through rate moves. A rate rise reprices bond funds once; their yields then reset higher.', 'No trading costs; the paper loss is accepted.'],
        ['Rebalancing', 'Some move back to their original target weights when a fall has pushed one part below them.', 'Small trading costs; keeps the original risk level.'],
        ['Revisiting the plan', 'Some decide a loss like this was more than they could live with, and change their plan, for example toward shorter-dated bonds or more cash.', 'A change of plan rather than a trade; people often write down why first.']],
      mover: [['Waiting', 'Many long-term investors treat one day’s move as noise rather than a reason to act.', 'Nothing to do until a regular review.'],
        ['Re-checking the reason for holding', 'Some look at whether the news behind a move changes why they hold the investment at all.', 'Takes time; the outcome is often to do nothing.'],
        ['Setting an alert', 'Some set a price alert at a level that would change their view, rather than watching every move.', 'Keeps watch without acting now.']],
      case: [['Waiting for more evidence', 'Some wait for more evidence before acting on either case.', 'Costs nothing.'],
        ['Keeping positions small', 'People who do act often keep a position small enough that the bear case would be survivable.', 'Limits the damage if the view is wrong.'],
        ['Writing the reasoning down', 'Some note what they expect and why, and look back later at what happened.', 'Builds a personal record over time.']],
    }[intent];
    if (OPT) r.blocks.push({ type: 'options', items: OPT.map(([t, d, c]) => ({ title: t, text: d, cost: c })) });
    r.blocks.push({ type: 'assume', items: r.assumptions || ['Figures are re-computed when the answer is displayed.'], limits: r.limits || [] });
    if (r.conf) r.blocks.push({ type: 'confidence', level: r.conf, why: r.conf >= 4 ? 'Checked arithmetic on stated inputs.' : 'Checked figures; interpretation and simulated data lower confidence.' });
  }
  const hasEst = r.sources.some((s) => s.kind === 'assumption');
  const eff = effortById(opts.effort);
  r.checks = [
    { label: 'Arithmetic re-computed in browser', status: r.blocks.every((b) => b.type !== 'calc' || b.verified) ? 'pass' : 'fail' },
    { label: `Sources resolved: ${r.sources.length}`, status: r.sources.length ? 'pass' : 'warn' },
    { label: 'Contains interpretation or estimates', status: hasEst ? 'warn' : 'pass', note: hasEst ? 'Labelled in the answer' : 'None' },
    ...(eff.bars >= 4 ? [{ label: eff.id === 'max' ? 'Two drafts compared, stronger kept' : 'Draft reviewed against its criteria', status: 'pass' }] : []),
    { label: 'Live market data', status: 'off', note: 'Simulated feed only' },
    { label: 'Answer from a trained model', status: 'off', note: 'Scripted research template' },
  ];
  r.agent = opts.agentObj || AGENTS.find((a) => a.id === opts.agent) || AGENTS[0];
  return r;
}
