// Cash flow (Money tools plugin): read a bank statement, sort income, essentials, debts and spending,
// find recurring payments, check the sums against the statement's own balance, plan savings goals, and
// plan a tuition or medical payment from Nepal. Deterministic: no model, no network. The statement is
// read in this tab's memory only and is gone when you leave the page. Guidance, not advice.
import { $, esc, icon, toast, store } from '../lib/dom.js';
import { fmtHome, home } from '../services/currency.js';
import { renderTop } from '../ui/shell.js';
import { emit } from '../state.js';
import { enabled } from '../services/plugins.js';
import * as AVL from '../services/live.js';

const TABS = [['flow', 'Spending', 'pie'], ['goals', 'Savings goals', 'target'], ['nepal', 'Pay from Nepal', 'globe']];
let root, tab = 'flow';
let data = null;          // { rows, source, name, balanceCheck }
let overrides = {};       // merchant key -> category (this session only)
let debts = {};           // merchant key -> { bal, apr } (this session only)

const gbp = (n, d = 0) => fmtHome(n, { dp: d }); // the person's own currency
const npr = (n) => 'Rs ' + Math.round(n).toLocaleString('en-IN');
const pct = (n, d = 0) => (n * 100).toFixed(d) + '%';

/* ── Categories ─────────────────────────────────────────────── */
// group: income | essential | debt | lifestyle | abroad | saving | transfer | other
const CATS = {
  salary: ['Salary and wages', 'income'], benefits: ['Benefits and grants', 'income'], incomeOther: ['Other income', 'income'], refund: ['Refunds', 'income'],
  rent: ['Rent', 'essential'], bills: ['Energy and water', 'essential'], council: ['Council tax', 'essential'], groceries: ['Groceries', 'essential'],
  transport: ['Transport', 'essential'], phone: ['Phone and internet', 'essential'], insurance: ['Insurance', 'essential'], tuition: ['Tuition and education', 'essential'],
  mortgage: ['Mortgage', 'debt'], loan: ['Loans', 'debt'], card: ['Credit card payments', 'debt'], bnpl: ['Buy now, pay later', 'debt'],
  eating: ['Eating out and takeaway', 'lifestyle'], subs: ['Subscriptions', 'lifestyle'], shopping: ['Shopping', 'lifestyle'], fun: ['Entertainment and leisure', 'lifestyle'], health: ['Health and fitness', 'lifestyle'],
  abroad: ['Money sent abroad', 'abroad'], saving: ['Savings and investments', 'saving'], transfer: ['Own-account transfers', 'transfer'], cash: ['Cash withdrawals', 'other'], other: ['Other spending', 'other'],
};
const GROUPS = { income: 'Income', essential: 'Essentials', debt: 'Debt repayments', lifestyle: 'Lifestyle', abroad: 'Sent abroad', other: 'Other', saving: 'Saved', transfer: 'Transfers (left out)' };
const RULES = [
  [/salary|payroll|wages|\bpay\b.*ltd|hmrc.*refund/i, 'salary'], [/universal credit|dwp|child benefit|student finance|\bslc\b|bursary|grant/i, 'benefits'],
  [/refund|reversal/i, 'refund'], [/interest paid|cashback/i, 'incomeOther'],
  [/\brent\b|letting|lettings|landlord|openrent/i, 'rent'], [/mortgage/i, 'mortgage'],
  [/british gas|octopus|e\.?on|edf|ovo|scottish power|thames water|severn trent|anglian water|united utilities|water|electric|\bgas\b/i, 'bills'],
  [/council tax|\bcouncil\b/i, 'council'],
  [/tesco|sainsbury|asda|morrisons|aldi|lidl|co-?op|waitrose|iceland|m&s food|ocado|spar\b|grocer/i, 'groceries'],
  [/\btfl\b|trainline|national rail|\buber\b(?!\s*eats)|bolt|stagecoach|arriva|first bus|\bbus\b|railway|shell|\bbp\b|esso|texaco|parking|\bdvla\b/i, 'transport'],
  [/\bee\b|vodafone|\bo2\b|three\.co|\bthree\b|giffgaff|lebara|bt group|\bbt\b|sky\b|virgin media|talktalk|plusnet|broadband/i, 'phone'],
  [/insurance|aviva|direct line|admiral|axa|lv=|compare the market/i, 'insurance'],
  [/university|tuition|college|school fees|\bbpp\b/i, 'tuition'],
  [/klarna|clearpay|laybuy|paypal pay in 3|zilch/i, 'bnpl'],
  [/barclaycard|amex|american express|credit card|capital one|vanquis|aqua card|mbna|tymit/i, 'card'],
  [/\bloan\b|zopa|novuna|lendable|finance ltd|hire purchase/i, 'loan'],
  [/\bwise\b|remitly|worldremit|western union|moneygram|\bime\b|prabhu|\bria\b|taptap|xe money/i, 'abroad'],
  [/\bisa\b|savings|save the change|vanguard|trading 212|freetrade|hargreaves|aj bell|chip\b|plum\b|moneybox|premium bonds|ns&i/i, 'saving'],
  [/netflix|spotify|disney|amazon prime|apple\.com|icloud|google storage|youtube|chatgpt|openai|claude|patreon|now tv|audible/i, 'subs'],
  [/deliveroo|just eat|uber eats|mcdonald|kfc|nando|greggs|pret|costa|starbucks|caffe nero|domino|pizza|restaurant|cafe|\bbar\b|\bpub\b/i, 'eating'],
  [/puregym|the gym|gym\b|boots|superdrug|pharmacy|dentist|optician/i, 'health'],
  [/cinema|odeon|vue\b|cineworld|ticketmaster|steam|playstation|xbox|nintendo/i, 'fun'],
  [/amazon|ebay|argos|primark|zara|h&m|next\b|asos|ikea|currys|john lewis|tk ?maxx|shein/i, 'shopping'],
  [/cash withdrawal|atm|\bcash\b/i, 'cash'],
  [/transfer (to|from)|to a\/c|from a\/c|own account|pot\b|vault/i, 'transfer'],
];
const keyOf = (d) => d.toUpperCase().replace(/[0-9*#]+/g, ' ').replace(/\b(CARD PAYMENT|DIRECT DEBIT|STANDING ORDER|FASTER PAYMENT|DD|SO|FPI|FPO|POS|VIS|DEB|BGC|TFR|ON \w+ \d+)\b/g, ' ').replace(/[^A-Z&' ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ') || 'UNKNOWN';
function categorise(r) {
  if (overrides[r.key]) return overrides[r.key];
  let spendMatch = false;
  for (const [re, c] of RULES) if (re.test(r.desc)) {
    const g = CATS[c][1];
    if (g === 'income' && r.amt < 0) continue;
    if (g !== 'income' && g !== 'transfer' && g !== 'saving' && r.amt > 0) { spendMatch = true; continue; }
    return c;
  }
  return r.amt > 0 ? (spendMatch ? 'refund' : 'incomeOther') : 'other';
}

/* ── Statement parsing ─────────────────────────────────────── */
function splitCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
function parseDate(s) {
  s = s.trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return new Date(Date.UTC(y, m[2] - 1, +m[1])); }
  if ((m = s.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{2,4})/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return MON[m[2].toLowerCase()] == null ? null : new Date(Date.UTC(y, MON[m[2].toLowerCase()], +m[1])); }
  return null;
}
function money(s) {
  if (s == null) return null; s = String(s).trim(); if (!s) return null;
  let neg = /^\(.*\)$/.test(s) || /^-|−/.test(s) || /\bDR\b/i.test(s);
  const n = parseFloat(s.replace(/[£,\s()−-]|CR|DR/gi, ''));
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}
function parseStatement(text) {
  const rows = splitCSV(text);
  const hi = rows.findIndex((r) => r.some((c) => /date/i.test(c)) && r.some((c) => /amount|paid|money|debit|credit|value|in|out/i.test(c)));
  if (hi < 0) throw new Error('No header row with a date and an amount column was found.');
  const h = rows[hi].map((c) => c.trim().toLowerCase());
  const col = (re, not) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
  const cDate = col(/date/), cDesc = [/desc/, /detail|narrative/, /merchant|payee|counter ?party/, /^name$|name/, /reference|memo/, /transaction/].map((re) => col(re, /date|type|amount|\bid\b/)).find((i) => i >= 0) ?? -1;
  const cAmt = col(/^amount|^value|^amount \(gbp\)/), cIn = col(/paid in|money in|^credit|^in$|credit amount/), cOut = col(/paid out|money out|^debit|^out$|debit amount/), cBal = col(/balance/);
  if (cDate < 0 || (cAmt < 0 && cIn < 0 && cOut < 0)) throw new Error('The statement needs a date column and either an amount column or paid in / paid out columns.');
  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const date = parseDate(r[cDate] || ''); if (!date) continue;
    let amt = cAmt >= 0 ? money(r[cAmt]) : (money(r[cIn]) || 0) - Math.abs(money(r[cOut]) || 0);
    if (amt == null || amt === 0) continue;
    const desc = (cDesc >= 0 ? r[cDesc] : r.filter((_, i) => ![cDate, cAmt, cIn, cOut, cBal].includes(i)).join(' ')).trim() || 'Unknown';
    out.push({ date, desc, amt, bal: cBal >= 0 ? money(r[cBal]) : null, key: keyOf(desc) });
  }
  if (!out.length) throw new Error('No transactions could be read from the file.');
  return out;
}
// The statement's own running balance tells us whether every row was read: opening + all amounts = closing.
function checkBalance(rows) {
  const withBal = rows.filter((r) => r.bal != null); if (withBal.length < 2) return null;
  const sum = rows.reduce((a, r) => a + r.amt, 0);
  const tryOrder = (first, last) => { const opening = first.bal - first.amt; return { opening, expected: opening + sum, closing: last.bal }; };
  const a = tryOrder(rows[0], rows.at(-1)), b = tryOrder(rows.at(-1), rows[0]);
  const best = Math.abs(a.expected - a.closing) <= Math.abs(b.expected - b.closing) ? a : b;
  return { ...best, diff: best.closing - best.expected, ok: Math.abs(best.closing - best.expected) < 0.01 };
}

/* ── Invented sample statement (three months) ──────────────── */
function sample() {
  const L = ['Date,Description,Paid out,Paid in,Balance'], tx = [];
  const add = (d, desc, amt) => tx.push([d, desc, amt]);
  ['2026-09', '2026-10', '2026-11'].forEach((m, k) => {
    add(`${m}-01`, 'STANDING ORDER OPENRENT LANDLORD', -725); add(`${m}-01`, 'DIRECT DEBIT COUNCIL TAX', -96); add(`${m}-02`, 'DIRECT DEBIT OCTOPUS ENERGY', -58);
    add(`${m}-03`, 'DIRECT DEBIT EE LIMITED', -22); add(`${m}-04`, 'CARD PAYMENT SPOTIFY', -11.99); add(`${m}-05`, 'CARD PAYMENT NETFLIX.COM', -5.99);
    add(`${m}-06`, 'DIRECT DEBIT BARCLAYCARD', -[85, 85, 120][k]); add(`${m}-08`, 'KLARNA PAYMENT', -[34.5, 34.5, 0][k]); add(`${m}-10`, 'PUREGYM LTD', -21.99);
    add(`${m}-12`, 'FASTER PAYMENT WISE NEPAL', -[150, 200, 150][k]); add(`${m}-14`, 'TRANSFER TO ISA SAVINGS', -[100, 100, 50][k]);
    add(`${m}-15`, 'EXAMPLE EMPLOYER LTD PAYROLL', [1460, 1515, 1388][k]); add(`${m}-28`, 'EXAMPLE EMPLOYER LTD PAYROLL', [1402, 1460, 1490][k]);
    [5, 11, 18, 25].forEach((d, i) => add(`${m}-${String(d).padStart(2, '0')}`, ['TESCO STORES', 'ALDI', 'SAINSBURYS', 'LIDL GB'][i], -[41.2, 33.8, 52.1, 29.4][i] - k * 2.3));
    [7, 21].forEach((d) => add(`${m}-${String(d).padStart(2, '0')}`, 'TFL TRAVEL CH', -[38.4, 41.6, 36.8][k]));
    add(`${m}-09`, 'DELIVEROO', -[23.5, 31.2, 18.9][k]); add(`${m}-19`, 'NANDOS', -[26, 0, 31.5][k]); add(`${m}-23`, 'AMAZON.CO.UK', -[19.99, 64.5, 112][k]); add(`${m}-26`, 'CASH WITHDRAWAL ATM', -[40, 20, 60][k]);
  });
  tx.sort((a, b) => a[0].localeCompare(b[0]));
  let bal = 1240.55;
  for (const [d, desc, amt] of tx) { if (!amt) continue; bal = Math.round((bal + amt) * 100) / 100; const [y, mo, da] = d.split('-'); L.push(`${da}/${mo}/${y},"${desc}",${amt < 0 ? (-amt).toFixed(2) : ''},${amt > 0 ? amt.toFixed(2) : ''},${bal.toFixed(2)}`); }
  return L.join('\n');
}

/* ── Analysis ──────────────────────────────────────────────── */
function analyse() {
  const rows = data.rows.map((r) => ({ ...r, cat: categorise(r) }));
  const months = [...new Set(rows.map((r) => r.date.toISOString().slice(0, 7)))].sort();
  const n = months.length;
  const by = {}; for (const g of Object.keys(GROUPS)) by[g] = 0;
  const byCat = {}, byMonth = Object.fromEntries(months.map((m) => [m, { inc: 0, out: 0 }]));
  for (const r of rows) {
    const g = CATS[r.cat][1], m = r.date.toISOString().slice(0, 7);
    by[g] += r.amt;
    if (g !== 'transfer' && g !== 'saving') { byCat[r.cat] = (byCat[r.cat] || 0) + r.amt; if (g === 'income') byMonth[m].inc += r.amt; else byMonth[m].out -= r.amt; }
  }
  const income = by.income / n, spend = -(by.essential + by.debt + by.lifestyle + by.abroad + by.other) / n;
  const essentials = -by.essential / n, debt = -by.debt / n, saved = -by.saving / n;
  // Recurring: same merchant in at least two different months, amounts within 20% of their average.
  const groups = {};
  for (const r of rows) if (r.amt < 0 && CATS[r.cat][1] !== 'transfer') (groups[r.key] ||= []).push(r);
  const RECUR = new Set(['rent', 'bills', 'council', 'phone', 'insurance', 'tuition', 'mortgage', 'loan', 'card', 'bnpl', 'subs', 'health', 'abroad', 'saving']);
  const recurring = Object.entries(groups).map(([k, list]) => {
    const ms = new Set(list.map((r) => r.date.toISOString().slice(0, 7)));
    const perMonth = -list.reduce((a, r) => a + r.amt, 0) / n, avg = list.reduce((a, r) => a - r.amt, 0) / list.length;
    const steady = list.every((r) => Math.abs(-r.amt - avg) <= avg * 0.2);
    return { key: k, cat: list[0].cat, months: ms.size, perMonth, count: list.length, steady };
  }).filter((x) => RECUR.has(x.cat) && x.months >= 2 && x.steady && x.count <= x.months * 2).sort((a, b) => b.perMonth - a.perMonth);
  const debtsFound = Object.entries(groups).filter(([, l]) => CATS[l[0].cat][1] === 'debt').map(([k, l]) => ({ key: k, cat: l[0].cat, perMonth: -l.reduce((a, r) => a + r.amt, 0) / n }));
  const lastBal = data.balanceCheck ? data.balanceCheck.closing : null;
  // Month-on-month change per spending category: the last month in the statement against the one before.
  const change = {};
  if (n >= 2) {
    const [pm, lm] = months.slice(-2), sumIn = (m, c) => -rows.filter((r) => r.cat === c && r.date.toISOString().slice(0, 7) === m).reduce((x, r) => x + r.amt, 0);
    for (const c of Object.keys(byCat)) if (!['income', 'transfer', 'saving'].includes(CATS[c][1])) { const a1 = sumIn(pm, c), a2 = sumIn(lm, c); if (a1 > 0) change[c] = { prev: a1, last: a2, pct: (a2 - a1) / a1, pm, lm }; }
  }
  return { rows, months, n, change, income, spend, net: income - spend, essentials, debt, saved, rate: income ? (income - spend) / income : 0, dti: income ? debt / income : 0, byCat, byMonth, recurring, debtsFound, lastBal, buffer: lastBal != null && essentials ? lastBal / essentials : null };
}
// Months to clear a balance at a fixed monthly payment: n = −ln(1 − rB/P) ÷ ln(1 + r).
function payoff(bal, apr, pay) {
  const r = apr / 100 / 12;
  if (pay <= 0 || bal <= 0) return null;
  if (r === 0) return { months: Math.ceil(bal / pay), interest: 0 };
  if (pay <= r * bal) return { never: true, minPay: r * bal };
  const m = -Math.log(1 - (r * bal) / pay) / Math.log(1 + r);
  return { months: Math.ceil(m), interest: Math.max(0, pay * m - bal) };
}

/* ── Views ─────────────────────────────────────────────────── */
const work = (rows) => `<div class="mt-work"><div class="m-h" style="padding:0 0 6px">How this was worked out</div>${rows.map(([l, f, r]) => `<div class="mt-w"><span>${esc(l)}</span><code>${esc(f)}</code><b class="num">${esc(r)}</b></div>`).join('')}</div>`;
const label = (k) => k.charAt(0) + k.slice(1).toLowerCase();

function flowEmpty() {
  return `<div class="cf-drop" id="cfDrop">
      <span class="cn-i">${icon('file', 's')}</span>
      <div><b>Read a bank statement</b><p>Export a CSV from your banking app (most UK banks offer one under statements or transactions) and choose it here. It is read in this tab only: nothing is uploaded or saved, and it is gone when you leave the page.</p></div>
      <div class="cf-acts"><label class="btn gilt" for="cfFile">${icon('down', 's')}Choose CSV</label><input type="file" id="cfFile" accept=".csv,text/csv" class="sr"><button class="btn" data-cf="sample">Try an invented statement</button></div>
    </div>
    <p class="note-line">${icon('lock', 's')}Works out everything with fixed rules in your browser. No model reads your statement and no network call is made. Later, reading accounts directly needs open-banking permission or a regulated partner.</p>`;
}

function bars(a) {
  const ms = a.months, max = Math.max(1, ...ms.map((m) => Math.max(a.byMonth[m].inc, a.byMonth[m].out)));
  const W = 560, H = 150, bw = Math.min(46, (W - 40) / ms.length / 2.6), gap = (W - 40) / ms.length;
  return `<svg class="cf-chart" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="Money in and out by month">
    ${[0.5, 1].map((f) => `<line x1="30" x2="${W}" y1="${H - f * H * 0.92}" y2="${H - f * H * 0.92}" class="cf-grid"/><text x="0" y="${H - f * H * 0.92 + 4}" class="cf-ax">${gbp(max * f / 1000, 1)}k</text>`).join('')}
    ${ms.map((m, i) => { const x = 40 + i * gap, hi = a.byMonth[m].inc / max * H * 0.92, ho = a.byMonth[m].out / max * H * 0.92;
      return `<rect x="${x}" y="${H - hi}" width="${bw}" height="${hi}" class="cf-in"><title>${m} in ${gbp(a.byMonth[m].inc)}</title></rect><rect x="${x + bw + 4}" y="${H - ho}" width="${bw}" height="${ho}" class="cf-out"><title>${m} out ${gbp(a.byMonth[m].out)}</title></rect><text x="${x + bw}" y="${H + 16}" text-anchor="middle" class="cf-ax">${new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })}</text>`; }).join('')}
  </svg><div class="cf-leg"><span><i class="cf-in"></i>Money in</span><span><i class="cf-out"></i>Money out (excluding savings and transfers)</span></div>`;
}

function flowBody() {
  if (!data) return flowEmpty();
  const a = analyse(), bc = data.balanceCheck;
  const cats = Object.entries(a.byCat).filter(([c]) => CATS[c][1] !== 'income').map(([c, v]) => [c, -v / a.n]).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  const top = cats[0]?.[1] || 1;
  const merchants = Object.values(a.rows.reduce((m, r) => { (m[r.key] ||= { key: r.key, cat: r.cat, total: 0, n: 0 }); m[r.key].total += r.amt; m[r.key].n++; return m; }, {})).sort((x, y) => Math.abs(y.total) - Math.abs(x.total)).slice(0, 14);
  return `<div class="cf-src"><span>${icon('file', 's')}<b>${esc(data.name)}</b> · ${a.rows.length} transactions · ${a.n} month${a.n === 1 ? '' : 's'} (${esc(a.months[0])} to ${esc(a.months.at(-1))})</span>
      ${data.source === 'sample' ? '<span class="tag">Invented example</span>' : '<span class="tag ok">Your statement · this tab only</span>'}
      <button class="btn ghost sm" data-cf="clear">${icon('trash', 's')}Clear</button></div>
    ${bc ? `<div class="callout ${bc.ok ? 'info' : 'warn'}">${icon(bc.ok ? 'check' : 'alert', 's')}<div><strong>${bc.ok ? 'Every row accounted for' : `Balance check is off by ${gbp(bc.diff, 2)}`}</strong>${bc.ok ? `Opening ${gbp(bc.opening, 2)} plus all ${a.rows.length} transactions equals the statement's closing balance of ${gbp(bc.closing, 2)}.` : 'Some rows may not have been read, or the export is partial. Totals below may be incomplete.'}</div></div>` : `<div class="callout">${icon('info', 's')}<div><strong>No balance column</strong>The totals can't be checked against the statement's own balance.</div></div>`}
    <div class="adm-k cf-k">
      <div><span class="lbl">Money in a month</span><b class="num">${gbp(a.income)}</b><small class="ink4">average</small></div>
      <div><span class="lbl">Money out a month</span><b class="num">${gbp(a.spend)}</b><small class="ink4">excluding savings</small></div>
      <div><span class="lbl">Left over a month</span><b class="num ${a.net < 0 ? 'down' : 'up'}">${gbp(a.net)}</b><small class="ink4">${pct(a.rate)} of income</small></div>
      <div><span class="lbl">Debt repayments</span><b class="num">${gbp(a.debt)}</b><small class="ink4">${pct(a.dti)} of income</small></div>
      <div><span class="lbl">Essentials a month</span><b class="num">${gbp(a.essentials)}</b><small class="ink4">rent, bills, food, travel</small></div>
      <div><span class="lbl">Balance covers</span><b class="num">${a.buffer != null ? a.buffer.toFixed(1) + ' months' : '—'}</b><small class="ink4">of essentials</small></div>
    </div>
    <div class="cf-two">
      <section><div class="m-h">In and out by month</div>${bars(a)}</section>
      <section><div class="m-h">Where it goes, a month</div><div class="adm-bars">${cats.slice(0, 9).map(([c, v]) => `<div class="adm-r cf-r"><span>${esc(CATS[c][0])}</span><div class="pl-bar adm-bar"><i style="width:${v / top * 100}%" class="g-${CATS[c][1]}"></i></div><span class="num ink3">${gbp(v)}${a.change[c] && Math.abs(a.change[c].pct) >= 0.05 ? `<small class="cf-chg ${a.change[c].pct > 0 ? 'down' : 'up'}">${a.change[c].pct > 0 ? '▲' : '▼'} ${Math.round(Math.abs(a.change[c].pct) * 100)}%</small>` : ''}</span></div>`).join('')}</div>${a.n >= 2 ? `<p class="note-line">${icon('info', 's')}Arrows compare ${esc(a.months.at(-1))} with ${esc(a.months.at(-2))}; ▲ means more was spent.</p>` : ''}</section>
    </div>
    <section class="cf-sec"><div class="m-h">Debts and what clearing them takes</div>
      ${a.debtsFound.length ? `<p class="st-p">Repayments found in the statement. Add the balance and interest rate from each statement to see how long the current payment takes.</p>
      <div class="scrollx"><table class="tbl cf-tbl"><thead><tr><th>Payment</th><th>Type</th><th>A month</th><th>Balance owed</th><th>APR %</th><th>At this payment</th></tr></thead><tbody>${a.debtsFound.map((d) => { const s = debts[d.key] || {}, p = s.bal ? payoff(s.bal, s.apr || 0, d.perMonth) : null;
        return `<tr><td><b>${esc(label(d.key))}</b></td><td>${esc(CATS[d.cat][0])}</td><td class="num">${gbp(d.perMonth, 2)}</td><td><input class="input sm" type="number" min="0" step="10" inputmode="decimal" data-debt="${esc(d.key)}" data-f="bal" value="${s.bal ?? ''}" placeholder="${esc(home().sym.trim())}" aria-label="Balance owed on ${esc(label(d.key))}"></td><td><input class="input sm" type="number" min="0" step="0.1" inputmode="decimal" data-debt="${esc(d.key)}" data-f="apr" value="${s.apr ?? ''}" placeholder="%" aria-label="APR on ${esc(label(d.key))}"></td>
          <td>${!p ? '<span class="ink4">Add the balance</span>' : p.never ? `<span class="down">Never clears: interest is ${gbp(p.minPay, 2)} a month</span>` : `<b>${p.months} months</b> <small class="ink4">${gbp(p.interest)} interest</small>`}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="note-line">${icon('info', 's')}Months = −ln(1 − r × balance ÷ payment) ÷ ln(1 + r), with r = APR ÷ 12. Assumes the rate and payment stay the same and nothing new is borrowed.</p>` : '<p class="st-p">No loan, card or buy-now-pay-later repayments found. If one was missed, set its category below.</p>'}
    </section>
    <section class="cf-sec"><div class="m-h">Regular payments</div>
      ${a.recurring.length ? `<div class="cf-rec">${a.recurring.slice(0, 12).map((r) => `<div><span>${esc(label(r.key))}<small class="ink4">${esc(CATS[r.cat][0])} · ${r.months} of ${a.n} months</small></span><b class="num">${gbp(r.perMonth, 2)}</b></div>`).join('')}</div>
      <p class="note-line">${icon('info', 's')}Regular means paid in at least two different months at about the same amount (within 20%). Subscriptions together: ${gbp(a.recurring.filter((r) => r.cat === 'subs').reduce((s, r) => s + r.perMonth, 0), 2)} a month.</p>` : '<p class="st-p">None found. Regular payments need at least two months of statement.</p>'}
    </section>
    <section class="cf-sec"><div class="m-h">Check the sorting</div><p class="st-p">The biggest payees and how they were sorted. Change any category and every figure above updates.</p>
      <div class="scrollx"><table class="tbl cf-tbl"><thead><tr><th>Payee</th><th>Times</th><th>Total</th><th>Category</th></tr></thead><tbody>${merchants.map((m) => `<tr><td>${esc(label(m.key))}</td><td class="num">${m.n}</td><td class="num ${m.total > 0 ? 'up' : ''}">${gbp(m.total, 2)}</td><td><select class="select sm" data-cat="${esc(m.key)}" aria-label="Category for ${esc(label(m.key))}">${Object.entries(CATS).map(([k, [l]]) => `<option value="${k}" ${k === m.cat ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>
    </section>
    ${work([
      ['Money in a month', `income rows ÷ ${a.n} months`, gbp(a.income)],
      ['Money out a month', `essentials + debts + lifestyle + sent abroad + other, ÷ ${a.n}`, gbp(a.spend)],
      ['Left over', `${gbp(a.income)} − ${gbp(a.spend)}`, gbp(a.net)],
      ['Debt-to-income', `${gbp(a.debt)} ÷ ${gbp(a.income)}`, pct(a.dti)],
      ...(a.buffer != null ? [['Balance covers', `${gbp(a.lastBal)} ÷ ${gbp(a.essentials)}`, a.buffer.toFixed(1) + ' months']] : []),
      ['Saved a month (not counted as spending)', `transfers to savings ÷ ${a.n}`, gbp(a.saved)],
    ])}
    <p class="note-line">${icon('info', 's')}Guidance from your own figures, not advice. Own-account transfers are left out so money isn't counted twice.</p>`;
}

function goalsBody() {
  const goals = store.get('cfgoals', []), a = data ? analyse() : null;
  const spare = a ? Math.max(0, a.net) : store.get('cfspare', 300);
  const rows = goals.map((g) => {
    const by = new Date(g.by), months = Math.max(1, Math.ceil((by - Date.now()) / (864e5 * 30.44))), need = Math.max(0, g.target - g.saved), perMonth = need / months;
    return { ...g, months, need, perMonth };
  });
  const total = rows.reduce((s, g) => s + g.perMonth, 0);
  return `<p class="st-p">Cash goals with a date: a deposit, fees, a trip home, a buffer. Saved on this device only.</p>
    <form class="mt-form cf-gf" id="cfGoal" novalidate>
      <div class="field"><label for="gName">Goal</label><input class="input" id="gName" maxlength="40" placeholder="e.g. Tuition, January" required></div>
      <div class="field"><label for="gT">Target</label><div class="mt-in"><span>${esc(home().sym.trim())}</span><input class="input" id="gT" type="number" min="1" step="50" inputmode="decimal" required></div></div>
      <div class="field"><label for="gS">Saved so far</label><div class="mt-in"><span>${esc(home().sym.trim())}</span><input class="input" id="gS" type="number" min="0" step="50" inputmode="decimal" value="0"></div></div>
      <div class="field"><label for="gBy">By</label><input class="input" id="gBy" type="date" required min="${new Date(Date.now() + 864e5).toISOString().slice(0, 10)}"></div>
      <button class="btn gilt" type="submit">${icon('plus', 's')}Add goal</button>
    </form>
    ${rows.length ? `<div class="cf-goals">${rows.map((g) => `<div class="cf-goal"><div><b>${esc(g.name)}</b><small class="ink4">${gbp(g.saved)} of ${gbp(g.target)} · by ${new Date(g.by).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small><div class="pl-bar"><i style="width:${Math.min(100, g.saved / g.target * 100)}%"></i></div></div><div class="cf-gn"><b class="num">${gbp(g.perMonth)}</b><small class="ink4">a month for ${g.months} month${g.months === 1 ? '' : 's'}</small></div><button class="ib sm" data-goal-del="${g.id}" aria-label="Remove ${esc(g.name)}">${icon('trash', 's')}</button></div>`).join('')}</div>
      <div class="mt-res ${total > spare ? 'bad' : ''}"><span>All goals together need</span><b class="num">${gbp(total)} a month</b><small>${a ? `Your statement leaves ${gbp(a.net)} a month` : `You said you can set aside ${gbp(spare)} a month`}: ${total > spare ? `short by ${gbp(total - spare)}. Move a date later, lower a target, or find the gap in Cash flow.` : `${gbp(spare - total)} to spare.`}</small></div>
      ${a ? '' : `<div class="field" style="max-width:260px;margin-top:10px"><label for="cfSpare">You can set aside each month</label><div class="mt-in"><span>${esc(home().sym.trim())}</span><input class="input" id="cfSpare" type="number" min="0" step="25" value="${spare}"></div></div>`}
      ${work(rows.map((g) => [g.name, `(${gbp(g.target)} − ${gbp(g.saved)}) ÷ ${g.months} months`, gbp(g.perMonth)]))}`
      : '<p class="st-p ink4" style="margin-top:14px">No goals yet.</p>'}
    <p class="note-line">${icon('info', 's')}Cash goals only. Whether to invest towards a goal depends on your circumstances; Resolute AI doesn't make personal investment recommendations.</p>`;
}

const NP = store.get('cfnp', { purpose: 'tuition', gbp: 6000, rate: '', fee: '', tax: 3, checks: {} });
const NP_CHECKS = {
  tuition: ['No Objection Certificate (NOC) from the Ministry of Education, Science and Technology', 'Unconditional offer or CAS from the university', 'Tuition invoice with the university’s bank details', 'Passport copy', 'Your bank’s foreign-exchange application form'],
  medical: ['Hospital’s cost estimate or invoice', 'Passport copy', 'Doctor’s or hospital’s letter', 'Your bank’s foreign-exchange application form', 'Any other document your bank asks for'],
};
function nepalBody() {
  const p = NP, rate = parseFloat(p.rate), fee = parseFloat(p.fee) || 0, tax = parseFloat(p.tax) || 0;
  const base = rate > 0 ? p.gbp * rate : null, taxAmt = base != null ? base * tax / 100 : null, total = base != null ? base + taxAmt + fee : null;
  const other = p.purpose === 'other';
  return `<p class="st-p">Plan a payment from Nepal to the UK through a Nepali bank: what you need, and what it costs in rupees before you go to the bank.</p>
    <div class="seg mt-tabs" role="radiogroup" aria-label="Purpose">${[['tuition', 'UK tuition'], ['medical', 'Medical treatment'], ['other', 'Something else']].map(([k, l]) => `<button role="radio" data-np="${k}" aria-checked="${p.purpose === k}" aria-selected="${p.purpose === k}">${l}</button>`).join('')}</div>
    ${other ? `<div class="callout warn">${icon('alert', 's')}<div><strong>Banks in Nepal send money abroad only for listed purposes</strong>Study, medical treatment and travel are among them. A general transfer to a person in the UK usually isn't. Ask your bank which purpose your payment fits before planning it.</div></div>` : `
    <div class="mt-form">
      <div class="field"><label for="npG">Amount to pay in the UK</label><div class="mt-in"><span>£</span><input class="input" id="npG" data-npk="gbp" type="number" min="1" step="100" inputmode="decimal" value="${p.gbp}"></div></div>
      <div class="field"><label for="npR">Your bank's rate today (Rs per £)</label><div class="cf-rate"><input class="input" id="npR" data-npk="rate" type="number" min="1" step="0.01" inputmode="decimal" value="${esc(String(p.rate))}" placeholder="from your bank">${enabled('live') ? `<button type="button" class="btn sm" data-cf="rate" title="Reference rate from your Alpha Vantage connector">${icon('swap', 's')}Reference</button>` : ''}</div></div>
      <div class="field"><label for="npF">Bank's fee (Rs)</label><input class="input" id="npF" data-npk="fee" type="number" min="0" step="50" inputmode="decimal" value="${esc(String(p.fee))}" placeholder="from your bank's fee list"></div>
      <div class="field"><label for="npT">${p.purpose === 'tuition' ? 'Education tax' : 'Any tax your bank adds'} (%)</label><input class="input" id="npT" data-npk="tax" type="number" min="0" step="0.5" inputmode="decimal" value="${p.tax}"></div>
    </div>
    <div class="mt-res"><span>Rupees needed at the bank</span><b class="num">${total != null ? npr(total) : 'Enter your bank’s rate'}</b><small>${total != null ? `${pct((total - base) / base, 1)} on top of the converted amount` : 'The rate decides almost everything, so use the one your bank quotes on the day.'}</small></div>
    ${total != null ? work([['Converted amount', `£${p.gbp.toLocaleString('en-GB')} × Rs ${rate}`, npr(base)], [p.purpose === 'tuition' ? 'Education tax' : 'Tax', `${npr(base)} × ${tax}%`, npr(taxAmt)], ['Bank fee', 'as entered', npr(fee)], ['Total', 'converted + tax + fee', npr(total)]]) : ''}
    ${p.purpose === 'medical' ? `<p class="note-line">${icon('info', 's')}Nepal Rastra Bank's 2026 circular allows Nepali citizens up to US$30,000 a year for treatment abroad and medicines. Check the current limit with your bank.</p>` : `<p class="note-line">${icon('info', 's')}NMB Bank's Flywire page lists a 3% education tax on tuition payments (checked December 2026). Confirm the current rate with your bank.</p>`}
    <section class="cf-sec"><div class="m-h">Checklist</div><ol class="tc-steps">${NP_CHECKS[p.purpose].map((c, i) => `<li><label><input type="checkbox" data-npc="${p.purpose}-${i}" ${p.checks[`${p.purpose}-${i}`] ? 'checked' : ''}><span>${esc(c)}</span></label></li>`).join('')}</ol>
      ${p.purpose === 'tuition' ? `<p class="note-line">${icon('info', 's')}Apply for the NOC as soon as the offer is unconditional: processing has been slow at busy times. The NOC covers the college named on it; changing college means a new one.</p>` : ''}</section>`}
    <div class="cf-send"><button class="btn" disabled aria-describedby="cfSendWhy">${icon('swap', 's')}Send through a licensed partner</button><p id="cfSendWhy" class="ink4">Not available. Moving money needs a licensed Nepali bank and a UK firm with FCA payment permissions working together. Resolute AI plans the payment; it does not move money.</p></div>
    <p class="cf-srcs">Sources: <a class="au-link" href="https://noc.moest.gov.np/" target="_blank" rel="noopener">MoEST NOC portal</a> · <a class="au-link" href="https://nmb.com.np/services/flywire" target="_blank" rel="noopener">NMB Bank, Flywire payments</a> · <a class="au-link" href="https://english.onlinekhabar.com/nrb-foreign-exchange-limits-medical-treatment.html" target="_blank" rel="noopener">Onlinekhabar on NRB's medical limit</a>. Rules change; your bank has the final word.</p>`;
}

function draw() { if (!root?.isConnected) return; const b = $('#cfB'); if (b) b.innerHTML = tab === 'flow' ? flowBody() : tab === 'goals' ? goalsBody() : nepalBody(); root.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === tab))); }
function render() {
  renderTop({ ruled: true, left: '<b>Insights</b>', finance: true });
  root.innerHTML = `<div class="page mt cf">
    <div class="ph"><div><h1>Insights</h1><p>See where your money goes, what your debts cost, and what your goals need. Fixed rules, shown working, nothing sent anywhere. Guidance, not advice.</p></div></div>
    <div class="seg mt-tabs" role="tablist" aria-label="Insights">${TABS.map(([id, l, ic]) => `<button role="tab" data-tab="${id}" aria-selected="${tab === id}">${icon(ic, 's')}${l}</button>`).join('')}</div>
    <section class="card pad mt-card" id="cfB"></section>
  </div>`;
  draw();
}

function load(text, name, source) {
  try {
    let rows = parseStatement(text);
    if (rows[0].date > rows.at(-1).date) rows.reverse(); // newest-first exports
    const balanceCheck = checkBalance(rows); // in the file's own order, before sorting
    rows = rows.sort((a, b) => a.date - b.date);
    data = { rows, name, source, balanceCheck }; overrides = {}; debts = {};
    draw();
    emit('flow'); // Home, Payments and Quick ask redraw from the new statement
  } catch (e) { toast(e.message, 'err'); }
}

export function mount(host, arg) {
  if (TABS.some(([id]) => id === arg)) tab = arg;
  root = host; render();
  const onClick = async (e) => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; draw(); return; }
    const c = e.target.closest('[data-cf]');
    if (c?.dataset.cf === 'sample') load(sample(), 'Invented statement, Sep to Nov 2026', 'sample');
    if (c?.dataset.cf === 'clear') { data = null; overrides = {}; debts = {}; draw(); toast('Statement cleared from this tab'); }
    if (c?.dataset.cf === 'rate') {
      c.disabled = true;
      try { const r = await AVL.fx('GBP', 'NPR'); toast(`Reference rate Rs ${r.rate.toFixed(2)} per £ (Alpha Vantage). Your bank's rate will differ.`); NP.rate = +r.rate.toFixed(2); store.set('cfnp', NP); draw(); }
      catch (err) { const x = AVL.explain(err); toast(x.title, 'err'); c.disabled = false; }
    }
    const np = e.target.closest('[data-np]'); if (np) { NP.purpose = np.dataset.np; NP.tax = NP.purpose === 'tuition' ? 3 : 0; store.set('cfnp', NP); draw(); }
    const gd = e.target.closest('[data-goal-del]'); if (gd) { store.set('cfgoals', store.get('cfgoals', []).filter((g) => g.id !== gd.dataset.goalDel)); draw(); }
  };
  const onChange = (e) => {
    const el = e.target;
    if (el.id === 'cfFile' && el.files[0]) { const f = el.files[0]; if (f.size > 5e6) { toast('That file is over 5 MB; export a shorter date range', 'err'); return; } f.text().then((t) => load(t, f.name, 'file')); }
    if (el.dataset.cat) { overrides[el.dataset.cat] = el.value; draw(); }
    if (el.dataset.debt) { (debts[el.dataset.debt] ||= {})[el.dataset.f] = el.value === '' ? undefined : parseFloat(el.value); draw(); }
    if (el.dataset.npk) { NP[el.dataset.npk] = el.dataset.npk === 'gbp' ? Math.max(0, parseFloat(el.value) || 0) : el.value; store.set('cfnp', NP); draw(); }
    if (el.dataset.npc) { NP.checks[el.dataset.npc] = el.checked; store.set('cfnp', NP); }
    if (el.id === 'cfSpare') { store.set('cfspare', Math.max(0, parseFloat(el.value) || 0)); draw(); }
  };
  const onSubmit = (e) => {
    if (e.target.id !== 'cfGoal') return; e.preventDefault();
    const name = $('#gName').value.trim(), target = parseFloat($('#gT').value), saved = parseFloat($('#gS').value) || 0, by = $('#gBy').value;
    if (!name || !(target > 0) || !by) { toast('Add a name, a target and a date', 'err'); return; }
    if (new Date(by) <= new Date()) { toast('Pick a date in the future', 'err'); return; }
    store.set('cfgoals', [...store.get('cfgoals', []), { id: 'g' + Date.now().toString(36), name, target, saved, by }]); draw();
  };
  root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('submit', onSubmit);
  return { unmount() { root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); root.removeEventListener('submit', onSubmit); } };
}

/* ── Shared with Home and Quick ask ─────────────────────────── */
export const getFlow = () => (data ? analyse() : null);
export const flowIsSample = () => data?.source === 'sample';
export const flowSource = () => (data ? { name: data.name, source: data.source, check: data.balanceCheck } : null);
const CAT_ICON = { salary: 'arrin', benefits: 'arrin', incomeOther: 'arrin', refund: 'arrin', rent: 'home', bills: 'zap', council: 'bank', groceries: 'cart', transport: 'bus', phone: 'phone', insurance: 'umbrella', tuition: 'grad',
  mortgage: 'home', loan: 'bank', card: 'card', bnpl: 'card', eating: 'fork', subs: 'refresh', shopping: 'bag', fun: 'ticket', health: 'heart', abroad: 'globe', saving: 'target', transfer: 'swap', cash: 'cash', other: 'dot' };
export const catIcon = (c) => CAT_ICON[c] || 'dot';
/** Rows that count as spending: everything going out except own-account transfers and savings. */
export const isSpend = (r) => r.amt < 0 && !['transfer', 'saving', 'income'].includes(CATS[r.cat]?.[1]);
export const catName = (c) => CATS[c]?.[0] || c;
export const catGroup = (c) => CATS[c]?.[1];
export function loadSample() { load(sample(), 'Invented statement, Sep to Nov 2026', 'sample'); }
export const goals = () => store.get('cfgoals', []);
export const nepalPlan = () => NP;
