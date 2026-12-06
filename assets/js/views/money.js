// UK money tools (plugin). Each tool computes from your inputs and shows its working; nothing leaves
// the browser. ISA limits checked 5 December 2026: £20,000 overall for 2026/27, cash ISA limit kept
// at £20,000 after Budget 2026 reversed the planned £12,000 cut; Lifetime ISA £4,000 within it.
import { $, esc, icon, store } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';

const TOOLS = [['isa', 'ISA allowance', 'coin'], ['fund', 'Emergency fund', 'shield'], ['over', 'Overpay or save', 'swap'], ['pension', 'Pension projection', 'index']];
let root, tool = 'isa';
const v = store.get('money', { isaCash: 4000, isaSS: 6000, isaLisa: 0, essentials: 1800, months: 6, saved: 5300, perMonth: 300, amount: 5000, mortRate: 4.6, saveRate: 3.9, years: 5, pot: 18000, contrib: 250, growth: 5, fees: 0.6, yearsP: 30 });

const gbp = (n, d = 0) => (n < 0 ? '−' : '') + '£' + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const field = (k, label, unit, step = 1) => `<div class="field"><label for="m-${k}">${label}</label><div class="mt-in">${unit === '£' ? '<span>£</span>' : ''}<input class="input" id="m-${k}" data-k="${k}" type="number" inputmode="decimal" step="${step}" min="0" value="${esc(v[k])}">${unit && unit !== '£' ? `<span>${unit}</span>` : ''}</div></div>`;
const work = (rows) => `<div class="mt-work"><div class="m-h" style="padding:0 0 6px">How this was worked out</div>${rows.map(([l, f, r]) => `<div class="mt-w"><span>${esc(l)}</span><code>${esc(f)}</code><b class="num">${esc(r)}</b></div>`).join('')}</div>`;

function body() {
  if (tool === 'isa') {
    const used = v.isaCash + v.isaSS + v.isaLisa, left = 20000 - used;
    const end = new Date(Date.UTC(2027, 3, 5)), days = Math.max(0, Math.ceil((end - Date.now()) / 864e5));
    const over = used > 20000, lisaOver = v.isaLisa > 4000;
    return `<div class="mt-form">${field('isaCash', 'Paid into cash ISAs this tax year', '£', 100)}${field('isaSS', 'Paid into stocks and shares ISAs', '£', 100)}${field('isaLisa', 'Paid into a Lifetime ISA', '£', 100)}</div>
      <div class="mt-res ${over ? 'bad' : ''}"><span>Allowance left for 2026/27</span><b class="num">${gbp(Math.max(0, left))}</b><small>${days} days until the tax year ends on 5 April 2027</small></div>
      ${over ? `<div class="callout err">${icon('alert', 's')}<div><strong>Over the £20,000 allowance by ${gbp(used - 20000)}</strong>Contact your ISA provider: over-subscriptions have to be corrected.</div></div>` : ''}
      ${lisaOver ? `<div class="callout warn">${icon('alert', 's')}<div><strong>The Lifetime ISA limit is £4,000 a year</strong>It counts inside the £20,000 overall allowance.</div></div>` : ''}
      ${work([['Paid in so far', `${gbp(v.isaCash)} + ${gbp(v.isaSS)} + ${gbp(v.isaLisa)}`, gbp(used)], ['Allowance left', `£20,000 − ${gbp(used)}`, gbp(Math.max(0, left))]])}
      <p class="note-line">${icon('info', 's')}2026/27 limits: £20,000 across all ISAs, all of which may go into cash ISAs; the Lifetime ISA's £4,000 counts inside it. The planned £12,000 cash ISA limit from April 2027 was reversed in the October 2026 Budget. Checked 5 December 2026; confirm on <a href="https://www.gov.uk/individual-savings-accounts" target="_blank" rel="noopener noreferrer">GOV.UK</a>.</p>`;
  }
  if (tool === 'fund') {
    const target = v.essentials * v.months, gap = Math.max(0, target - v.saved), m = v.perMonth > 0 ? Math.ceil(gap / v.perMonth) : null;
    return `<div class="mt-form">${field('essentials', 'Essential spending a month', '£', 50)}${field('months', 'Months to cover', 'months')}${field('saved', 'Already saved', '£', 100)}${field('perMonth', 'You can add each month', '£', 25)}</div>
      <div class="mt-res"><span>Target fund</span><b class="num">${gbp(target)}</b><small>${gap ? `${gbp(gap)} to go${m ? ` · about ${m} month${m === 1 ? '' : 's'} at ${gbp(v.perMonth)} a month` : ''}` : 'Target reached'}</small></div>
      ${work([['Target', `${gbp(v.essentials)} × ${v.months} months`, gbp(target)], ['Still to save', `${gbp(target)} − ${gbp(v.saved)}`, gbp(gap)], ...(m && gap ? [['Months to get there', `${gbp(gap)} ÷ ${gbp(v.perMonth)}, rounded up`, String(m)]] : [])])}
      <p class="note-line">${icon('info', 's')}Three to six months of essentials is a common rule of thumb; people with variable income or dependants often aim higher.</p>`;
  }
  if (tool === 'over') {
    const y = v.years, saveEnd = v.amount * (1 + v.saveRate / 100) ** y, mortEnd = v.amount * (1 + v.mortRate / 100) ** y;
    const earned = saveEnd - v.amount, avoided = mortEnd - v.amount, diff = avoided - earned;
    return `<div class="mt-form">${field('amount', 'Lump sum', '£', 500)}${field('mortRate', 'Mortgage rate', '% a year', 0.05)}${field('saveRate', 'Savings rate (in an ISA, so no tax)', '% a year', 0.05)}${field('years', 'Over', 'years')}</div>
      <div class="mt-res"><span>${diff >= 0 ? 'Overpaying comes out ahead by' : 'Saving comes out ahead by'}</span><b class="num">${gbp(Math.abs(diff))}</b><small>over ${y} years, before any overpayment fees</small></div>
      ${work([['Interest avoided by overpaying', `${gbp(v.amount)} × (1 + ${v.mortRate}%)^${y} − ${gbp(v.amount)}`, gbp(avoided)], ['Interest earned by saving', `${gbp(v.amount)} × (1 + ${v.saveRate}%)^${y} − ${gbp(v.amount)}`, gbp(earned)], ['Difference', `${gbp(avoided)} − ${gbp(earned)}`, gbp(diff)]])}
      <p class="note-line">${icon('info', 's')}Assumes both rates stay fixed and compound yearly. Check your lender's overpayment allowance (often 10% a year) and keep your emergency fund first: overpaid money is hard to get back.</p>`;
  }
  const r = v.growth / 100 - v.fees / 100, n = v.yearsP;
  const fromPot = v.pot * (1 + r) ** n, fromContrib = r === 0 ? v.contrib * 12 * n : v.contrib * 12 * (((1 + r) ** n - 1) / r), total = fromPot + fromContrib;
  return `<div class="mt-form">${field('pot', 'Pension pot today', '£', 500)}${field('contrib', 'Paid in each month, all sources', '£', 25)}${field('growth', 'Assumed growth', '% a year', 0.1)}${field('fees', 'Fees', '% a year', 0.05)}${field('yearsP', 'Years to retirement', 'years')}</div>
    <div class="mt-res"><span>Projected pot, in today's money terms if growth is after inflation</span><b class="num">${gbp(total)}</b><small>after ${n} years at ${(r * 100).toFixed(2)}% a year net of fees</small></div>
    ${work([['Net growth', `${v.growth}% − ${v.fees}% fees`, `${(r * 100).toFixed(2)}%`], ['Today’s pot grown', `${gbp(v.pot)} × (1 + ${(r * 100).toFixed(2)}%)^${n}`, gbp(fromPot)], ['Contributions grown', `${gbp(v.contrib * 12)} a year, ${n} years`, gbp(fromContrib)], ['Projected pot', `${gbp(fromPot)} + ${gbp(fromContrib)}`, gbp(total)]])}
    <p class="note-line">${icon('info', 's')}A projection, not a promise: growth is an assumption and markets vary year to year. Enter growth after inflation (for example 3–4%) to read the result in today's money.</p>`;
}

function render() {
  renderTop({ ruled: true, left: '<b>Money tools</b>' });
  root.innerHTML = `<div class="page mt">
    <div class="ph"><div><h1>UK money tools</h1><p>Quick, checked sums for everyday money decisions. Everything is worked out in your browser and shown step by step. Not personal advice.</p></div></div>
    <div class="seg mt-tabs" role="tablist" aria-label="Tools">${TOOLS.map(([id, l, ic]) => `<button role="tab" data-tool="${id}" aria-selected="${tool === id}">${icon(ic, 's')}${l}</button>`).join('')}</div>
    <section class="card pad mt-card" id="mtB">${body()}</section>
  </div>`;
}

export function mount(host) {
  root = host; render();
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b) { tool = b.dataset.tool; render(); root.querySelector(`[data-tool="${tool}"]`)?.focus(); } });
  root.addEventListener('input', (e) => {
    const i = e.target.closest('[data-k]'); if (!i) return;
    const n = parseFloat(i.value); if (!Number.isFinite(n) || n < 0) return;
    v[i.dataset.k] = n; store.set('money', v);
    const id = i.id, pos = i.selectionStart;
    $('#mtB').innerHTML = body();
    const again = document.getElementById(id); again?.focus(); try { again?.setSelectionRange(pos, pos); } catch { /* number inputs */ }
  });
  return {};
}
