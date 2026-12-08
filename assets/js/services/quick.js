// Quick ask: short, checked answers to everyday money questions. Fixed rules over data already in
// this browser (your statement, goals, alerts, the simulated market feed). Each answer is one line,
// at most one figure or chart, one action and its working. Anything bigger goes to full research.
import { INSTRUMENTS, byId, quote, fmtPx, spark } from './market.js';
import { fmtHome, fmtIn } from './currency.js';
import { state } from '../state.js';
import { store, spct } from '../lib/dom.js';
import { getFlow, catName, goals, nepalPlan } from '../views/cashflow.js';

const gbp = (n, d = 0) => fmtHome(n, { dp: d }); // the person's own currency
const gbpUK = (n, d = 0) => fmtIn('GBP', n, { dp: d }); // UK rules such as the ISA allowance are in pounds
const ALIAS = { ftse: 'ukx', 'ftse 100': 'ukx', 'ftse 250': 'mcx', gold: 'gc', silver: 'si', bitcoin: 'btc', btc: 'btc', pound: 'gbpusd', sterling: 'gbpusd', gilt: 'uk10y', gilts: 'uk10y' };
const needFlow = (what) => ({
  src: 'Your statement', topic: 'Needs a statement', ev: 'none', text: `I need a bank statement to answer ${what}. Load one in Cash flow, or try the invented one.`,
  actions: [{ label: 'Try invented statement', do: 'sample' }, { label: 'Open Cash flow', go: '#cashflow' }],
});

function findInstrument(q) {
  for (const [k, id] of Object.entries(ALIAS).sort((a, b) => b[0].length - a[0].length)) if (new RegExp(`\\b${k}\\b`).test(q)) return byId[id];
  return INSTRUMENTS.find((i) => q.includes(i.name.toLowerCase()) || new RegExp(`\\b${i.sym.toLowerCase().replace(/[.^$]/g, '')}\\b`).test(q));
}

export const SUGGEST = ['Where did my money go?', 'How much is left over each month?', 'What do my goals need?', 'How is the FTSE 100 today?'];

export function answer(raw) {
  const q = raw.toLowerCase().trim();
  const flow = getFlow();

  if (/\b(should i|recommend|best (stock|fund|investment)|what to (buy|invest)|invest in)\b/.test(q)) return {
    src: 'Guidance', topic: 'Investment question', ev: 'interp', text: 'I can show the numbers behind a decision, but Resolute AI doesn’t make personal investment recommendations. Full research lays out the evidence and the risks.',
    actions: [{ label: 'Research it', research: raw }],
  };

  if (/\b(debt|debts|loan|credit card|klarna|owe|repay)/.test(q)) {
    if (!flow) return needFlow('about your debts');
    const total = flow.debtsFound.reduce((s, d) => s + d.perMonth, 0);
    return {
      src: 'Your statement', topic: 'Debts', ev: 'computed', text: flow.debtsFound.length ? `You repay about ${gbp(total)} a month across ${flow.debtsFound.length} debt${flow.debtsFound.length === 1 ? '' : 's'}, ${Math.round(flow.dti * 100)}% of your income.` : 'No loan, card or buy-now-pay-later repayments were found in your statement.',
      card: flow.debtsFound.length ? { type: 'list', rows: flow.debtsFound.map((d) => [d.key.charAt(0) + d.key.slice(1).toLowerCase(), gbp(d.perMonth, 2)]) } : null,
      actions: [{ label: 'See payoff times', go: '#cashflow' }],
      work: [['Debt-to-income', `${gbp(flow.debt)} ÷ ${gbp(flow.income)}`, `${Math.round(flow.dti * 100)}%`]],
    };
  }

  if (/\b(subscription|subscriptions|regular payments?|direct debits?)\b/.test(q)) {
    if (!flow) return needFlow('about regular payments');
    const subs = flow.recurring.filter((r) => r.cat === 'subs'), all = flow.recurring.reduce((s, r) => s + r.perMonth, 0);
    return {
      src: 'Your statement', topic: 'Regular payments', ev: 'computed', text: `${flow.recurring.length} regular payments come to ${gbp(all)} a month${subs.length ? `, including ${gbp(subs.reduce((s, r) => s + r.perMonth, 0), 2)} of subscriptions` : ''}.`,
      card: { type: 'list', rows: flow.recurring.slice(0, 5).map((r) => [r.key.charAt(0) + r.key.slice(1).toLowerCase(), gbp(r.perMonth, 2)]) },
      actions: [{ label: 'Open Cash flow', go: '#cashflow' }],
      work: [['Regular', 'same payee in 2+ months, amounts within 20%', String(flow.recurring.length)]],
    };
  }

  if (/\b(left over|leftover|surplus|save each|saving rate|savings rate|how much (can|do) i save|net)\b/.test(q)) {
    if (!flow) return needFlow('what is left over');
    return {
      src: 'Your statement', topic: 'Left over', ev: 'computed', text: flow.net >= 0 ? `About ${gbp(flow.net)} is left over each month, ${Math.round(flow.rate * 100)}% of what comes in.` : `You spend about ${gbp(-flow.net)} more than comes in each month.`,
      card: { type: 'figure', value: gbp(flow.net), label: 'Left over a month', sub: `${gbp(flow.income)} in · ${gbp(flow.spend)} out` },
      actions: [{ label: 'Set a savings goal', go: '#cashflow-goals' }],
      work: [['Left over', `${gbp(flow.income)} − ${gbp(flow.spend)}`, gbp(flow.net)]],
    };
  }

  if (/\b(spend|spent|spending|where.*money|money go|budget|expenses?|cash ?flow|largest changes?|biggest changes?)\b/.test(q)) {
    if (!flow) return needFlow('about your spending');
    const cats = Object.entries(flow.byCat).filter(([c, v]) => v < 0 && !['saving', 'transfer'].includes(c)).map(([c, v]) => [c, -v / flow.n]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const up = Object.entries(flow.change).filter(([k, c]) => !['cash', 'other'].includes(k) && c.pct >= 0.1 && c.last >= 20).sort((a, b) => b[1].pct - a[1].pct)[0];
    return {
      src: 'Your statement', topic: 'Spending', ev: 'computed', text: `You spend about ${gbp(flow.spend)} a month. ${catName(cats[0][0])} is the biggest share${up ? `, and ${catName(up[0]).toLowerCase()} rose ${Math.round(up[1].pct * 100)}% last month` : ''}.`,
      card: { type: 'bars', rows: cats.map(([c, v]) => [catName(c), v, gbp(v)]) },
      actions: [{ label: 'Full report', go: '#cashflow' }],
      work: [['Spending a month', `all spending ÷ ${flow.n} months`, gbp(flow.spend)], ...(up ? [[catName(up[0]), `${gbp(up[1].last)} vs ${gbp(up[1].prev)}`, spct(up[1].pct * 100, 0)]] : [])],
    };
  }

  if (/\bgoals?\b/.test(q)) {
    const g = goals();
    if (!g.length) return { src: 'Your goals', topic: 'Savings goals', ev: 'none', text: 'You haven’t set a savings goal yet.', actions: [{ label: 'Add a goal', go: '#cashflow-goals' }] };
    const rows = g.map((x) => { const m = Math.max(1, Math.ceil((new Date(x.by) - Date.now()) / (864e5 * 30.44))); return [x.name, Math.max(0, x.target - x.saved) / m, m]; });
    const total = rows.reduce((s, r) => s + r[1], 0);
    return {
      src: 'Your goals', topic: 'Savings goals', ev: 'computed', text: `Your ${g.length} goal${g.length === 1 ? ' needs' : 's need'} ${gbp(total)} a month${g.length === 1 ? '' : ' together'}${flow ? `; your statement leaves ${gbp(flow.net)}` : ''}.`,
      card: { type: 'list', rows: rows.map(([n, v, m]) => [n, `${gbp(v)} × ${m} mo`]) },
      actions: [{ label: 'Open goals', go: '#cashflow-goals' }],
      work: rows.map(([n, v, m]) => [n, `still to save ÷ ${m} months`, gbp(v)]),
    };
  }

  if (/\bisa\b/.test(q)) {
    const v = store.get('money', { isaCash: 4000, isaSS: 6000, isaLisa: 0 }), used = v.isaCash + v.isaSS + v.isaLisa;
    return {
      src: 'ISA tracker', topic: 'ISA allowance', ev: 'computed', text: `You have ${gbpUK(Math.max(0, 20000 - used))} of your £20,000 ISA allowance left for 2026/27, which ends on 5 April 2027.`,
      card: { type: 'figure', value: gbpUK(Math.max(0, 20000 - used)), label: 'ISA allowance left', sub: `${gbpUK(used)} paid in` },
      actions: [{ label: 'Update amounts', go: '#money' }],
      work: [['Left', `£20,000 − ${gbpUK(used)}`, gbpUK(Math.max(0, 20000 - used))]],
    };
  }

  if (/\b(nepal|rupee|rupees|npr|tuition|noc)\b/.test(q)) {
    const p = nepalPlan(), rate = parseFloat(p.rate);
    if (!(rate > 0)) return { src: 'Pay from Nepal', topic: 'Tuition payment', ev: 'none', text: 'Enter your bank’s rupee rate in Pay from Nepal and I can work out the rupees needed, tax and fee included.', actions: [{ label: 'Open Pay from Nepal', go: '#cashflow-nepal' }] };
    const base = p.gbp * rate, tax = base * (parseFloat(p.tax) || 0) / 100, fee = parseFloat(p.fee) || 0, total = base + tax + fee;
    return {
      src: 'Pay from Nepal', topic: 'Tuition payment', ev: 'computed', text: `Paying £${p.gbp.toLocaleString('en-GB')} at Rs ${rate} needs about Rs ${Math.round(total).toLocaleString('en-IN')} at the bank, including ${p.tax}% tax and the fee.`,
      card: { type: 'figure', value: 'Rs ' + Math.round(total).toLocaleString('en-IN'), label: 'Rupees needed', sub: `${((total / base - 1) * 100).toFixed(1)}% on top of the conversion` },
      actions: [{ label: 'See checklist', go: '#cashflow-nepal' }],
      work: [['Converted', `£${p.gbp} × ${rate}`, 'Rs ' + Math.round(base).toLocaleString('en-IN')], ['Tax + fee', `${p.tax}% + Rs ${fee}`, 'Rs ' + Math.round(tax + fee).toLocaleString('en-IN')]],
    };
  }

  if (/\balerts?\b/.test(q)) {
    const live = state.alerts.filter((a) => !a.fired);
    return {
      src: 'Your alerts', topic: 'Alerts', ev: 'computed', text: live.length ? `${live.length} alert${live.length === 1 ? ' is' : 's are'} watching. The closest is ${byId[live[0].inst].name} ${live[0].dir} ${fmtPx(byId[live[0].inst], live[0].level)}.` : 'No alerts are watching right now.',
      actions: [{ label: live.length ? 'Open alerts' : 'Set an alert', go: '#alerts' }],
    };
  }

  const inst = findInstrument(q);
  if (inst) {
    const qt = quote(inst.id);
    return {
      src: 'Simulated feed', topic: 'Market', ev: 'computed', text: `${inst.name} is ${fmtPx(inst, qt.price)}, ${qt.pct >= 0 ? 'up' : 'down'} ${spct(Math.abs(qt.pct)).replace('+', '')} today. Simulated feed.`,
      card: { type: 'spark', name: inst.name, value: fmtPx(inst, qt.price), pct: qt.pct, pts: spark(inst.id) },
      actions: [{ label: 'Open chart', go: '#asset-' + inst.id }, { label: 'Research it', research: `How is ${inst.name} doing and why?` }],
      work: [['Change today', `(${fmtPx(inst, qt.price)} − ${fmtPx(inst, qt.prev)}) ÷ ${fmtPx(inst, qt.prev)}`, spct(qt.pct)]],
    };
  }

  return { src: 'Research', topic: 'Needs full research', ev: 'none', text: 'That needs a full research answer, with sources and checks.', actions: [{ label: 'Open in research', research: raw }] };
}
