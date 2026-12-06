// Simulated market data. Instruments are real benchmarks and companies, but every price,
// change and series here is generated in the browser from a fixed seed. Nothing is live.
// Replace `quote()`/`series()` with a market-data adapter (BYOK vendor) to go live.

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { const u = Math.max(r(), 1e-9), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// kind: index | equity | fx | crypto | future | yield
const U = [
  // UK & Europe indices
  ['ukx', 'FTSE 100', 'UKX', 'index', 'FTSE', 'GBP', 10874.2, 2, 13, 'LSE'],
  ['mcx', 'FTSE 250', 'MCX', 'index', 'FTSE', 'GBP', 24185.6, 2, 15, 'LSE'],
  ['sx5e', 'Euro Stoxx 50', 'SX5E', 'index', 'STOXX', 'EUR', 6184.3, 2, 16, 'XETRA'],
  ['dax', 'DAX', 'DAX', 'index', 'XETRA', 'EUR', 25012.4, 2, 17, 'XETRA'],
  ['cac', 'CAC 40', 'PX1', 'index', 'Euronext', 'EUR', 8292.7, 2, 16, 'XETRA'],
  // US & Asia indices
  ['spx', 'S&P 500', 'SPX', 'index', 'S&P DJI', 'USD', 7386.9, 2, 15, 'NYSE'],
  ['ndx', 'Nasdaq Composite', 'IXIC', 'index', 'Nasdaq', 'USD', 24712.5, 2, 20, 'NYSE'],
  ['dji', 'Dow Jones Industrial Average', 'DJI', 'index', 'S&P DJI', 'USD', 51184.0, 2, 13, 'NYSE'],
  ['rut', 'Russell 2000', 'RUT', 'index', 'FTSE Russell', 'USD', 2768.4, 2, 22, 'NYSE'],
  ['n225', 'Nikkei 225', 'N225', 'index', 'Nikkei', 'JPY', 60884.1, 2, 19, 'TSE'],
  ['hsi', 'Hang Seng', 'HSI', 'index', 'HSI', 'HKD', 26412.8, 2, 22, 'TSE'],
  ['asx', 'S&P/ASX 200', 'XJO', 'index', 'ASX', 'AUD', 8836.0, 2, 13, 'TSE'],
  // UK equities (GBX)
  ['azn', 'AstraZeneca', 'AZN.L', 'equity', 'LSE', 'GBX', 14286, 0, 22, 'LSE', 'Health care'],
  ['shel', 'Shell', 'SHEL.L', 'equity', 'LSE', 'GBX', 3794.5, 1, 24, 'LSE', 'Energy'],
  ['hsba', 'HSBC Holdings', 'HSBA.L', 'equity', 'LSE', 'GBX', 1286.4, 1, 23, 'LSE', 'Financials'],
  ['ulvr', 'Unilever', 'ULVR.L', 'equity', 'LSE', 'GBX', 4718, 0, 17, 'LSE', 'Consumer staples'],
  ['bp', 'BP', 'BP.L', 'equity', 'LSE', 'GBX', 448.6, 1, 28, 'LSE', 'Energy'],
  ['rr', 'Rolls-Royce', 'RR.L', 'equity', 'LSE', 'GBX', 1174.5, 1, 32, 'LSE', 'Industrials'],
  ['rio', 'Rio Tinto', 'RIO.L', 'equity', 'LSE', 'GBX', 5462, 0, 27, 'LSE', 'Materials'],
  ['gsk', 'GSK', 'GSK.L', 'equity', 'LSE', 'GBX', 1652.5, 1, 21, 'LSE', 'Health care'],
  ['barc', 'Barclays', 'BARC.L', 'equity', 'LSE', 'GBX', 409.85, 2, 30, 'LSE', 'Financials'],
  ['lloy', 'Lloyds Banking Group', 'LLOY.L', 'equity', 'LSE', 'GBX', 97.42, 2, 27, 'LSE', 'Financials'],
  // FX
  ['gbpusd', 'GBP/USD', 'GBPUSD', 'fx', 'FX', 'USD', 1.3018, 4, 7, 'FX'],
  ['eurgbp', 'EUR/GBP', 'EURGBP', 'fx', 'FX', 'GBP', 0.8612, 4, 5, 'FX'],
  ['eurusd', 'EUR/USD', 'EURUSD', 'fx', 'FX', 'USD', 1.1211, 4, 7, 'FX'],
  ['usdjpy', 'USD/JPY', 'USDJPY', 'fx', 'FX', 'JPY', 152.36, 2, 9, 'FX'],
  ['gbpjpy', 'GBP/JPY', 'GBPJPY', 'fx', 'FX', 'JPY', 198.34, 2, 10, 'FX'],
  ['gbpchf', 'GBP/CHF', 'GBPCHF', 'fx', 'FX', 'CHF', 1.0812, 4, 7, 'FX'],
  // Crypto
  ['btc', 'Bitcoin', 'BTC-USD', 'crypto', 'Crypto', 'USD', 104250, 0, 52, 'CRYPTO'],
  ['eth', 'Ether', 'ETH-USD', 'crypto', 'Crypto', 'USD', 3884.2, 1, 66, 'CRYPTO'],
  ['sol', 'Solana', 'SOL-USD', 'crypto', 'Crypto', 'USD', 214.36, 2, 80, 'CRYPTO'],
  ['xrp', 'XRP', 'XRP-USD', 'crypto', 'Crypto', 'USD', 2.418, 3, 75, 'CRYPTO'],
  // Commodities (front-month futures)
  ['cl', 'WTI crude oil', 'CL=F', 'future', 'NYMEX', 'USD', 86.94, 2, 32, 'CME', 'Energy'],
  ['bz', 'Brent crude oil', 'BZ=F', 'future', 'ICE', 'USD', 92.61, 2, 30, 'CME', 'Energy'],
  ['ng', 'Natural gas', 'NG=F', 'future', 'NYMEX', 'USD', 3.512, 3, 55, 'CME', 'Energy'],
  ['rb', 'RBOB gasoline', 'RB=F', 'future', 'NYMEX', 'USD', 2.566, 3, 34, 'CME', 'Energy'],
  ['gc', 'Gold', 'GC=F', 'future', 'COMEX', 'USD', 3658.4, 1, 16, 'CME', 'Metals'],
  ['si', 'Silver', 'SI=F', 'future', 'COMEX', 'USD', 44.18, 2, 28, 'CME', 'Metals'],
  ['hg', 'Copper', 'HG=F', 'future', 'COMEX', 'USD', 5.642, 3, 24, 'CME', 'Metals'],
  ['pl', 'Platinum', 'PL=F', 'future', 'NYMEX', 'USD', 1218.6, 1, 26, 'CME', 'Metals'],
  ['zw', 'Wheat', 'ZW=F', 'future', 'CBOT', 'USD', 548.25, 2, 27, 'CME', 'Agriculture'],
  ['zc', 'Corn', 'ZC=F', 'future', 'CBOT', 'USD', 431.5, 2, 22, 'CME', 'Agriculture'],
  ['kc', 'Coffee', 'KC=F', 'future', 'ICE', 'USD', 318.4, 1, 38, 'CME', 'Agriculture'],
  // Government bond yields (%), changes in basis points
  ['uk2y', 'UK 2-year gilt', 'GB2Y', 'yield', 'Gilts', '%', 3.918, 3, 18, 'LSE', 'United Kingdom'],
  ['uk10y', 'UK 10-year gilt', 'GB10Y', 'yield', 'Gilts', '%', 4.382, 3, 14, 'LSE', 'United Kingdom'],
  ['uk30y', 'UK 30-year gilt', 'GB30Y', 'yield', 'Gilts', '%', 5.104, 3, 12, 'LSE', 'United Kingdom'],
  ['us2y', 'US 2-year Treasury', 'US2Y', 'yield', 'Treasuries', '%', 3.712, 3, 19, 'NYSE', 'United States'],
  ['us10y', 'US 10-year Treasury', 'US10Y', 'yield', 'Treasuries', '%', 4.214, 3, 15, 'NYSE', 'United States'],
  ['de10y', 'German 10-year Bund', 'DE10Y', 'yield', 'Bunds', '%', 2.641, 3, 16, 'XETRA', 'Germany'],
];

export const INSTRUMENTS = U.map(([id, name, sym, kind, src, cur, price, dp, vol, venue, group]) => {
  const r = rng(hash(id + ':day'));
  const dailySd = vol / 100 / Math.sqrt(252);
  const chgPct = gauss(r) * dailySd * 100 * 0.9 + (id === 'ukx' ? 0.42 : 0);
  return { id, name, sym, kind, src, cur, price, dp, vol, venue, group: group || '', prev: price / (1 + chgPct / 100), open: 0, volume: Math.round((0.4 + r()) * (kind === 'equity' ? 9e6 : kind === 'future' ? 2.2e5 : 3e8)) };
});
export const byId = Object.fromEntries(INSTRUMENTS.map((i) => [i.id, i]));
export const AS_OF = new Date();

export function quote(id) {
  const i = byId[id];
  const change = i.price - i.prev;
  return { ...i, change, pct: (change / i.prev) * 100, bp: i.kind === 'yield' ? change * 100 : null };
}

export const TABS = [
  { id: 'uk', label: 'UK markets', icon: 'globe', cards: ['ukx', 'mcx', 'gbpusd', 'sx5e'], venue: 'LSE', ask: 'UK markets',
    tables: [['FTSE 100 leaders', ['azn', 'shel', 'hsba', 'ulvr', 'rio', 'gsk', 'rr', 'bp', 'barc', 'lloy']]] },
  { id: 'indices', label: 'Indices', icon: 'index', cards: ['spx', 'ndx', 'sx5e', 'n225'], venue: 'NYSE', ask: 'global indices',
    tables: [['Americas', ['spx', 'dji', 'ndx', 'rut']], ['Europe', ['ukx', 'dax', 'cac', 'sx5e']], ['Asia-Pacific', ['n225', 'hsi', 'asx']]] },
  { id: 'crypto', label: 'Crypto', icon: 'coin', cards: ['btc', 'eth', 'sol', 'xrp'], venue: 'CRYPTO', ask: 'crypto',
    tables: [['Largest assets', ['btc', 'eth', 'sol', 'xrp']]] },
  { id: 'commodities', label: 'Commodities', icon: 'drop', cards: ['cl', 'gc', 'hg', 'ng'], venue: 'CME', ask: 'commodities',
    tables: [['Energy', ['cl', 'bz', 'ng', 'rb']], ['Metals', ['gc', 'si', 'hg', 'pl']], ['Agriculture', ['zw', 'zc', 'kc']]] },
  { id: 'bonds', label: 'Bonds', icon: 'bank', cards: ['uk2y', 'uk10y', 'us10y', 'de10y'], venue: 'LSE', ask: 'bonds and yields',
    tables: [['United Kingdom', ['uk2y', 'uk10y', 'uk30y']], ['United States', ['us2y', 'us10y']], ['Euro area', ['de10y']]] },
  { id: 'forex', label: 'Forex', icon: 'swap', cards: ['gbpusd', 'eurgbp', 'eurusd', 'gbpjpy'], venue: 'FX', ask: 'currencies',
    tables: [['Sterling', ['gbpusd', 'eurgbp', 'gbpjpy', 'gbpchf']], ['Majors', ['eurusd', 'usdjpy']]] },
];

// ---------- Series ----------
const RANGES = ['1D', '5D', '1M', '6M', 'YTD', '1Y', '5Y'];
export { RANGES };
const memo = new Map();

function businessDaysBack(n, end = new Date()) {
  const out = [];
  const d = new Date(end); d.setHours(16, 30, 0, 0);
  while (out.length < n) { const wd = d.getDay(); if (wd !== 0 && wd !== 6) out.push(new Date(d)); d.setDate(d.getDate() - 1); }
  return out.reverse();
}

function bridge(r, n, start, end, sd) {
  const w = [0];
  for (let k = 1; k < n; k++) w.push(w[k - 1] + gauss(r) * sd);
  const target = Math.log(end / start);
  return w.map((x, k) => start * Math.exp(x - (k / (n - 1)) * (w[n - 1] - target)));
}

function daily(id) {
  const key = id + ':daily';
  if (memo.has(key)) return memo.get(key);
  const i = byId[id];
  const r = rng(hash(id + ':y'));
  const n = 262;
  const sd = i.vol / 100 / Math.sqrt(252);
  const drift = (r() - 0.42) * i.vol / 100 * 1.4; // one-year return
  const start = i.prev / Math.exp(drift);
  const vals = bridge(r, n, start, i.prev, sd);
  const dates = businessDaysBack(n + 1).slice(0, n);
  const pts = dates.map((t, k) => ({ t, v: vals[k] }));
  memo.set(key, pts);
  return pts;
}

function intraday(id) {
  const i = byId[id];
  const key = id + ':1d';
  if (memo.has(key)) return memo.get(key);
  const r = rng(hash(id + ':i'));
  const n = 98;
  const sd = i.vol / 100 / Math.sqrt(252 * n) * 1.15;
  const vals = bridge(r, n, i.prev, i.price, sd);
  const open = new Date(); open.setHours(8, 0, 0, 0);
  const now = new Date();
  const span = Math.max(30, Math.min(510, (now - open) / 60e3));
  const pts = vals.map((v, k) => ({ t: new Date(open.getTime() + (k / (n - 1)) * span * 60e3), v }));
  i.open = vals[1];
  memo.set(key, pts);
  return pts;
}

export function series(id, range = '1D') {
  if (range === '1D') return intraday(id);
  const d = daily(id);
  const withToday = [...d, { t: new Date(), v: byId[id].price }];
  if (range === '5D') return withToday.slice(-6);
  if (range === '1M') return withToday.slice(-23);
  if (range === '6M') return withToday.slice(-128);
  if (range === '1Y') return withToday;
  if (range === 'YTD') { const y = new Date(new Date().getFullYear(), 0, 1); return withToday.filter((p) => p.t >= y); }
  // 5Y weekly, bridged to the 1-year-ago level
  const key = id + ':5y';
  if (!memo.has(key)) {
    const i = byId[id];
    const r = rng(hash(id + ':5y'));
    const sd = i.vol / 100 / Math.sqrt(52);
    const startY = d[0].v;
    const begin = startY / Math.exp((r() - 0.35) * i.vol / 100 * 2.6);
    const head = bridge(r, 209, begin, startY, sd);
    const t0 = d[0].t.getTime();
    const pts = head.map((v, k) => ({ t: new Date(t0 - (208 - k) * 7 * 864e5), v }));
    const weekly = d.filter((_, k) => k % 5 === 0).slice(1);
    memo.set(key, [...pts, ...weekly, { t: new Date(), v: byId[id].price }]);
  }
  return memo.get(key);
}

export function spark(id) { return intraday(id).map((p) => p.v); }

export function stats(id) {
  const q = quote(id);
  const d1 = intraday(id).map((p) => p.v);
  const y = daily(id).map((p) => p.v);
  const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const perf = (n) => { const base = y[Math.max(0, y.length - n)]; return ((q.price - base) / base) * 100; };
  const ytdBase = series(id, 'YTD')[0].v;
  return {
    q, dayLo: Math.min(...d1), dayHi: Math.max(...d1), open: d1[1],
    wkLo: Math.min(...y, q.price), wkHi: Math.max(...y, q.price),
    ma50: avg(y.slice(-50)), ma200: avg(y.slice(-200)),
    perf: { '1W': perf(5), '1M': perf(22), '3M': perf(63), '6M': perf(126), 'YTD': ((q.price - ytdBase) / ytdBase) * 100, '1Y': perf(y.length) },
    realisedVol: (() => { const r = []; for (let k = y.length - 21; k < y.length; k++) r.push(Math.log(y[k] / y[k - 1])); const m = avg(r); return Math.sqrt(avg(r.map((x) => (x - m) ** 2)) * 252) * 100; })(),
  };
}

// ---------- Live simulation ----------
const tickers = new Set();
export function onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); }
const live = rng(hash('tick'));
setInterval(() => {
  if (document.hidden) return;
  const moved = [];
  for (const i of INSTRUMENTS) {
    if (status(i.venue).state !== 'open' || live() > 0.35) continue;
    const sd = i.vol / 100 / Math.sqrt(252 * 400);
    i.price = i.price * Math.exp(gauss(live) * sd);
    const s = memo.get(i.id + ':1d');
    if (s) s[s.length - 1] = { t: new Date(), v: i.price };
    moved.push(i.id);
  }
  if (moved.length) tickers.forEach((fn) => fn(moved));
}, 2600);

// ---------- Venue status (London time, approximate) ----------
const VENUES = {
  LSE: { name: 'LSE', open: [8, 0], close: [16, 30], days: [1, 2, 3, 4, 5] },
  XETRA: { name: 'Xetra', open: [8, 0], close: [16, 30], days: [1, 2, 3, 4, 5] },
  NYSE: { name: 'NYSE', open: [14, 30], close: [21, 0], days: [1, 2, 3, 4, 5] },
  TSE: { name: 'Tokyo', open: [0, 0], close: [6, 0], days: [1, 2, 3, 4, 5] },
  CME: { name: 'CME Globex', open: [23, 0], close: [22, 0], days: [0, 1, 2, 3, 4, 5], wrap: true },
  FX: { name: 'FX', open: [0, 0], close: [24, 0], days: [1, 2, 3, 4, 5] },
  CRYPTO: { name: 'Crypto', open: [0, 0], close: [24, 0], days: [0, 1, 2, 3, 4, 5, 6] },
};
export function status(venue, now = new Date()) {
  const v = VENUES[venue] || VENUES.LSE;
  const m = now.getHours() * 60 + now.getMinutes();
  const o = v.open[0] * 60 + v.open[1], c = v.close[0] * 60 + v.close[1];
  const day = now.getDay();
  let open;
  if (v.wrap) open = (day >= 1 && day <= 4) ? !(m >= c && m < o) : day === 5 ? m < c : day === 0 ? m >= o : false;
  else open = v.days.includes(day) && m >= o && m < c;
  return { name: v.name, state: open ? 'open' : 'closed' };
}

export function session(now = new Date()) {
  const h = now.getHours();
  const s = status('LSE', now);
  const part = h < 5 ? 'Late session' : h < 8 ? 'Pre-market' : h < 12 ? 'Morning session' : h < 16.5 ? 'Afternoon session' : h < 21 ? 'Evening' : 'Late session';
  return { part, lse: s.state };
}

/** Search instruments by name or symbol. */
export function find(q, limit = 7) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return INSTRUMENTS.map((i) => {
    const sym = i.sym.toLowerCase(), nm = i.name.toLowerCase();
    const score = sym === s ? 0 : sym.startsWith(s) ? 1 : nm.startsWith(s) ? 2 : nm.includes(s) ? 3 : sym.includes(s) ? 4 : 9;
    return { i, score };
  }).filter((x) => x.score < 9).sort((a, b) => a.score - b.score).slice(0, limit).map((x) => x.i);
}

export function fmtPx(i, v = i.price) {
  if (i.kind === 'yield') return v.toFixed(3) + '%';
  return new Intl.NumberFormat('en-GB', { minimumFractionDigits: i.dp, maximumFractionDigits: i.dp }).format(v);
}
export function fmtChg(i, c) {
  if (i.kind === 'yield') return (c > 0 ? '+' : c < 0 ? '−' : '') + Math.abs(c * 100).toFixed(1) + 'bp';
  return (c > 0 ? '+' : c < 0 ? '−' : '') + new Intl.NumberFormat('en-GB', { minimumFractionDigits: i.dp, maximumFractionDigits: i.dp }).format(Math.abs(c));
}
export const curLabel = (i) => (i.kind === 'yield' ? 'Yield' : i.cur === 'GBX' ? 'GBp' : i.cur);
export const initials = (i) => (i.kind === 'fx' ? i.sym.slice(0, 3) : i.kind === 'yield' ? i.sym.replace(/Y$/, '') : i.sym.replace(/[^A-Z0-9]/g, '').slice(0, 4));

/** Sample headlines for the news rail: written for this prototype, not real reporting. */
export const NEWS = {
  uk: [['Miners lead the FTSE 100 as copper extends its run', 'ukx', 38], ['Gilt yields edge lower ahead of next week’s inflation print', 'uk10y', 95], ['Sterling steady against the dollar in thin morning trade', 'gbpusd', 160], ['Housebuilders mixed after mortgage approvals data', 'mcx', 260]],
  indices: [['US futures flat as investors await payrolls', 'spx', 45], ['Tokyo closes higher on exporter strength', 'n225', 320], ['European banks lift the Euro Stoxx 50', 'sx5e', 140]],
  crypto: [['Bitcoin holds above six figures as volumes thin', 'btc', 70], ['Ether outperforms on network upgrade chatter', 'eth', 210]],
  commodities: [['Oil rises despite a growing supply buffer', 'cl', 120], ['Gold eases from record territory as yields firm', 'gc', 240], ['Copper inventories fall for a third week', 'hg', 410]],
  bonds: [['Short-dated gilts rally on softer rate expectations', 'uk2y', 80], ['Bund curve steepens after supply announcement', 'de10y', 300]],
  forex: [['Yen weakens past 152 per dollar', 'usdjpy', 90], ['Euro slips against sterling after soft PMI', 'eurgbp', 190]],
};
