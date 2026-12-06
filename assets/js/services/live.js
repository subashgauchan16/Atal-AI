// Live data through the viewer's own claude.ai connector (Alpha Vantage), called from this page.
// Nothing here goes to an AI model: the page asks the connector and shows the answer.
// Answers in the workspace keep using the simulated feed; live data is shown only where labelled.

export const AV = 'Alpha Vantage MCP Server';
let mcpP = null;
export const mcp = () => (mcpP ||= (window.claude?.use ? window.claude.use('mcp').catch(() => null) : Promise.resolve(null)));

/** Plain-language message and fix for each connector error code. */
export function explain(err) {
  const c = err?.code || 'upstream_error';
  const m = {
    needs_reauth: ['Your Alpha Vantage connection has expired.', 'Reconnect Alpha Vantage in claude.ai Settings → Connectors.'],
    server_not_connected: ['Alpha Vantage is not connected for you.', 'Add the Alpha Vantage connector in claude.ai Settings → Connectors.'],
    selection_required: ['You have more than one Alpha Vantage connector.', 'Choose one in the prompt claude.ai shows, then try again.'],
    not_in_manifest: ['You have not allowed this page to use Alpha Vantage.', 'Use the button again and choose Allow when asked.'],
    approval_required: ['This needs your approval.', 'Use the button again and choose Allow when claude.ai asks.'],
    blocked_by_policy: ['Your organisation blocks this connector here.', 'Ask your admin to allow Alpha Vantage.'],
    server_unavailable: ['Alpha Vantage did not answer in time.', 'Wait a moment and try again.'],
    rate_limited: ['Too many requests just now.', 'Wait a few seconds and try again.'],
    tool_error: ['Alpha Vantage could not answer that.', 'Check the symbol, or your plan’s request limit.'],
    not_granted: ['Live data is not available in this view.', 'Open the app in claude.ai to use your connectors.'],
    capability_disabled: ['Live data is not available in this view.', 'Open the app in claude.ai to use your connectors.'],
  }[c] || ['Something went wrong reaching Alpha Vantage.', 'Try again in a moment.'];
  return { code: c, title: m[0], fix: m[1], detail: c === 'tool_error' ? String(err.message || '').slice(0, 160) : '' };
}

// What the last connector call this session did, for the status panels. Nothing is assumed before a call.
export const lastStatus = { state: 'unchecked', at: null, tool: null, err: null };

async function call(tool, input) {
  const m = await mcp();
  if (!m) throw { code: 'capability_disabled' };
  try {
    const r = await m.callTool(AV, tool, input, { cache: { staleTime: 60000, gcTime: 300000 } });
    Object.assign(lastStatus, { state: 'ok', at: Date.now(), tool, err: null });
    return { payload: r.payload, at: r.cache?.storedAt || Date.now() };
  } catch (e) { Object.assign(lastStatus, { state: 'error', at: Date.now(), tool, err: e }); throw e; }
}

// Alpha Vantage answers as JSON objects with numbered keys ("05. price"), or sometimes CSV text.
const pick = (o, name) => { if (!o || typeof o !== 'object') return undefined; const k = Object.keys(o).find((x) => x.replace(/^\d+[a-z]?\.\s*/, '').toLowerCase() === name.toLowerCase()); return k ? o[k] : undefined; };
const csv = (t) => { const [h, ...rows] = String(t).trim().split(/\r?\n/); const keys = h.split(','); return rows.map((r) => Object.fromEntries(r.split(',').map((v, i) => [keys[i], v]))); };
const num = (v) => { const n = parseFloat(String(v ?? '').replace('%', '')); return Number.isFinite(n) ? n : null; };
const note = (p) => (p && typeof p === 'object' && (p.Note || p.Information || p['Error Message'])) || null;

export async function quote(symbol) {
  const { payload: p, at } = await call('GLOBAL_QUOTE', { symbol, datatype: 'json' });
  if (note(p)) throw { code: 'tool_error', message: note(p) };
  const q = typeof p === 'string' ? csv(p)[0] : (pick(p, 'Global Quote') || p);
  const price = num(pick(q, 'price') ?? q?.price);
  if (price == null) throw { code: 'tool_error', message: 'No quote for that symbol.' };
  return { symbol: String(pick(q, 'symbol') ?? symbol), price, change: num(pick(q, 'change') ?? q?.change), pct: num(pick(q, 'change percent') ?? q?.changePercent), day: String(pick(q, 'latest trading day') ?? q?.latestDay ?? ''), volume: num(pick(q, 'volume') ?? q?.volume), at };
}

export async function overview(symbol) {
  const { payload: p, at } = await call('COMPANY_OVERVIEW', { symbol });
  if (note(p)) throw { code: 'tool_error', message: note(p) };
  if (!p || typeof p !== 'object' || !p.Name) throw { code: 'tool_error', message: 'No company data for that symbol.' };
  return { name: String(p.Name), sector: String(p.Sector || ''), industry: String(p.Industry || ''), exchange: String(p.Exchange || ''), currency: String(p.Currency || ''), cap: num(p.MarketCapitalization), pe: num(p.PERatio), dy: num(p.DividendYield), hi: num(p['52WeekHigh']), lo: num(p['52WeekLow']), desc: String(p.Description || '').slice(0, 420), at };
}

export async function news(symbol) {
  const { payload: p, at } = await call('NEWS_SENTIMENT', { tickers: symbol, limit: 6, sort: 'LATEST' });
  if (note(p)) throw { code: 'tool_error', message: note(p) };
  const feed = (p && Array.isArray(p.feed)) ? p.feed : [];
  return { items: feed.slice(0, 6).map((f) => ({ title: String(f.title || ''), url: String(f.url || ''), source: String(f.source || ''), when: String(f.time_published || ''), mood: String(f.overall_sentiment_label || '') })), at };
}

export async function fx(from, to) {
  const { payload: p, at } = await call('CURRENCY_EXCHANGE_RATE', { from_currency: from, to_currency: to, datatype: 'json' });
  if (note(p)) throw { code: 'tool_error', message: note(p) };
  const r = typeof p === 'string' ? csv(p)[0] : (pick(p, 'Realtime Currency Exchange Rate') || p);
  const rate = num(pick(r, 'exchange rate'));
  if (rate == null) throw { code: 'tool_error', message: 'No rate for that pair.' };
  return { pair: `${from}/${to}`, rate, when: String(pick(r, 'last refreshed') || ''), at };
}

export async function daily(symbol) {
  const { payload: p, at } = await call('TIME_SERIES_DAILY', { symbol, outputsize: 'compact', datatype: 'json' });
  if (note(p)) throw { code: 'tool_error', message: note(p) };
  let rows;
  if (typeof p === 'string') rows = csv(p).map((r) => [r.timestamp, num(r.close)]);
  else { const s = pick(p, 'Time Series (Daily)') || {}; rows = Object.entries(s).map(([d, v]) => [d, num(pick(v, 'close'))]); }
  rows = rows.filter((r) => r[1] != null).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-60);
  if (!rows.length) throw { code: 'tool_error', message: 'No daily prices for that symbol.' };
  return { rows, at };
}

export async function search(keywords) {
  const { payload: p } = await call('SYMBOL_SEARCH', { keywords, datatype: 'json' });
  const list = typeof p === 'string' ? csv(p) : (p?.bestMatches || []);
  return list.slice(0, 6).map((m) => ({ symbol: String(pick(m, 'symbol') ?? m.symbol ?? ''), name: String(pick(m, 'name') ?? m.name ?? ''), region: String(pick(m, 'region') ?? m.region ?? '') }));
}
