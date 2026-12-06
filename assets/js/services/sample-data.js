// Registry data for the prototype: agents, effort levels, risk profiles, models,
// data sources and a sample portfolio. Model gate results restate Resolute Quant's record;
// everything else is invented for demonstration.

export const PORTFOLIO = [
  { id: 'geq', name: 'Global Equity Index Fund', cls: 'Equities', value: 18400, kind: 'equity', rateSens: -3.0, vol: 15, fxShare: 0.6 },
  { id: 'tech', name: 'Tech Growth Fund', cls: 'Equities', value: 4000, kind: 'equity', rateSens: -6.0, vol: 24, fxShare: 0.8 },
  { id: 'gilt', name: 'UK Gilts 7–10 yr Fund', cls: 'Bonds', value: 9200, kind: 'bond', duration: 7.8, vol: 7, fxShare: 0 },
  { id: 'corp', name: 'Sterling Corporate Bond Fund', cls: 'Bonds', value: 6100, kind: 'bond', duration: 5.2, vol: 6, fxShare: 0 },
  { id: 'cash', name: 'Cash ISA (variable rate)', cls: 'Cash', value: 5300, kind: 'cash', vol: 0, fxShare: 0 },
];
export const CORR = { 'equity|equity': 0.85, 'bond|equity': 0.1, 'bond|bond': 0.8 };

export const AGENT_COLOURS = ['#e7cf9c', '#d9d6cc', '#e8a3a3', '#94b8e6', '#9fcfa9', '#c3b2ea', '#e6b878', '#86cfc6', '#cfc19a', '#e2a0c8'];

export const AGENTS = [
  { id: 'rq', name: 'Resolute AI', short: 'RA', colour: 0, effort: 'medium', desc: 'The all-round analyst. Chooses the lens, tools and depth each question needs.', focus: ['Equities', 'Macro and rates', 'Portfolio and risk'] },
  { id: 'analyst', name: 'Analyst', short: 'AN', colour: 1, effort: 'high', desc: 'Fundamental research and a forensic reading of financial statements.', focus: ['Equities', 'Filings and forensics'] },
  { id: 'devil', name: 'Devil’s Advocate', short: 'DA', colour: 2, effort: 'medium', desc: 'Stress-tests a thesis and shows how it fails before the market does.', focus: ['Equities', 'Macro and rates'] },
  { id: 'macro', name: 'Macro Strategist', short: 'MS', colour: 3, effort: 'medium', desc: 'Growth, inflation, rates, currencies and commodities, turned into scenarios.', focus: ['Macro and rates'] },
  { id: 'pm', name: 'Portfolio Manager', short: 'PM', colour: 4, effort: 'medium', desc: 'Allocation, diversification, rebalancing and sizing at the portfolio level.', focus: ['Portfolio and risk'] },
  { id: 'quant', name: 'Quant', short: 'QT', colour: 5, effort: 'high', desc: 'Statistics, factors and tests instead of opinions.', focus: ['Quant and backtesting'] },
  { id: 'risk', name: 'Risk Manager', short: 'RM', colour: 6, effort: 'medium', desc: 'Downside first: drawdowns, stress tests, sizing and hedges.', focus: ['Portfolio and risk'] },
  { id: 'tech', name: 'Technician', short: 'TC', colour: 7, effort: 'medium', desc: 'Trend, momentum and price levels. Describes the chart; never tells you to trade.', focus: ['Technicals and trading'] },
  { id: 'value', name: 'Value Investor', short: 'VI', colour: 8, effort: 'high', desc: 'Moats, owner earnings and intrinsic value with a margin of safety.', focus: ['Equities', 'Filings and forensics'] },
];

export const FOCUS = ['Equities', 'Filings and forensics', 'Technicals and trading', 'Macro and rates', 'Crypto', 'News and sentiment', 'Portfolio and risk', 'Quant and backtesting', 'Alternative data'];

export const EFFORT = [
  { id: 'low', label: 'Low', bars: 1, desc: 'Fast answer from what is already loaded.', time: '≈ 2 s', steps: 2 },
  { id: 'medium', label: 'Medium', bars: 2, desc: 'Balanced depth. Thinks through complex questions.', time: '≈ 4 s', steps: 3 },
  { id: 'high', label: 'High', bars: 3, desc: 'Thorough. Cross-checks every key figure.', time: '≈ 6 s', steps: 4 },
  { id: 'xhigh', label: 'Extra high', bars: 4, desc: 'Every reasoned answer is reviewed against its own criteria first.', time: '≈ 8 s', steps: 5 },
  { id: 'max', label: 'Max', bars: 4, desc: 'Research grade. Two drafts compared, the stronger one kept.', time: '≈ 10 s', steps: 6 },
];
export const effortById = (id) => EFFORT.find((e) => e.id === id) || EFFORT[1];

export const RISK_PROFILES = [
  { id: 'none', label: 'No risk profile', desc: 'Answers are not framed to a portfolio.' },
  { id: 'cautious', label: 'Cautious', desc: 'Cautious · 5-year horizon' },
  { id: 'balanced', label: 'Balanced', desc: 'Balanced · 10-year horizon' },
  { id: 'aggressive', label: 'Aggressive', desc: 'Aggressive · 15-year horizon' },
];

export const CATEGORIES = [
  { id: 'today', label: 'Today', icon: 'today', meta: 'from today’s simulated tape', qs: ['What’s driving the FTSE 100 this morning?', 'Why are gilt yields moving today?', 'Which FTSE 100 stocks are leading and lagging?', 'Is today’s move in sterling meaningful?', 'What would a 0.5% Bank Rate rise do to my portfolio?'] },
  { id: 'markets', label: 'Markets', icon: 'markets', meta: 'markets', qs: ['Key technical levels on $GC=F', 'What’s moving Bitcoin today?', 'Bull and bear case for Brent crude', 'How stretched is the S&P 500 after its run?'] },
  { id: 'research', label: 'Research', icon: 'brief', meta: 'single names', qs: ['Bull and bear case for AstraZeneca', 'What’s moving Shell today?', 'Key technical levels on Rolls-Royce', 'How volatile has Barclays been this month?'] },
  { id: 'portfolio', label: 'Portfolio', icon: 'folio', meta: 'your sample portfolio', qs: ['What would a 0.5% Bank Rate rise do to my portfolio?', 'Should I put £5,000 in my Cash ISA or overpay my mortgage?', 'How big should my emergency fund be?'] },
  { id: 'macro', label: 'Macro', icon: 'macro', meta: 'rates, FX, growth', qs: ['What do UK gilt yields say about rate expectations?', 'What’s moving GBP/USD today?', 'Key technical levels on the UK 10-year gilt'] },
  { id: 'automate', label: 'Automate', icon: 'zap', meta: 'alerts in this session', qs: ['Alert me if Gold falls below 3,600', 'Alert me if the FTSE 100 rises above 10,950', 'Alert me if Bitcoin falls below 100,000'] },
];

export const MODELS = [
  { id: 'preview', name: 'Scripted preview', family: 'Assistant', version: '0.5.0-preview', status: 'prototype', summary: 'What actually answers in this build, whichever RQ model is selected. Research templates over simulated data; every figure is computed in the browser and re-checked.', processing: 'In your browser (scripted)', tasks: ['Market questions', 'Portfolio maths', 'Explainers'], caps: { chat: 'yes', calc: 'yes', citations: 'yes', files: 'partial', live: 'no', local: 'no' }, config: { Temperature: '0.2', Context: '32k (planned)' }, eval: 'Not a trained model, so no model evaluation applies. Arithmetic is unit-tested in Diagnostics.', selectable: false },
  { id: 'gyan', name: 'RQ-Gyan', family: 'RQ model', version: '2.0', status: 'building', summary: 'General-purpose intelligence: everyday questions, explanations and summaries. Named from ज्ञान (gyan), knowledge.', processing: 'Planned: Resolute Quant or customer-controlled', tasks: ['Everyday questions', 'Explanations', 'Summaries'], caps: { chat: 'planned', calc: 'planned', citations: 'planned', files: 'planned', live: 'no', local: 'planned' }, config: { Purpose: 'General-purpose intelligence', Serving: 'Not yet' }, eval: 'Not yet evaluated. It must pass a gate before it answers here; until then the scripted preview writes its answers.', selectable: true },
  { id: 'jyoti', name: 'RQ-Jyoti', family: 'RQ model', version: '2.5', status: 'building', summary: 'Research and verification: source-checked answers where every figure is traced. Named from ज्योति (jyoti), light.', processing: 'Planned: Resolute Quant or customer-controlled', tasks: ['Source-checked research', 'Verification', 'Citations'], caps: { chat: 'planned', calc: 'planned', citations: 'planned', files: 'planned', live: 'no', local: 'planned' }, config: { Purpose: 'Research and verification', Serving: 'Not yet' }, eval: 'Not yet evaluated. It must pass a gate before it answers here; until then the scripted preview writes its answers.', selectable: true },
  { id: 'tarka', name: 'RQ-Tarka', family: 'RQ model', version: '3.0', status: 'planned', summary: 'Advanced reasoning: multi-step problems, scenarios and trade-offs. Named from तर्क (tarka), logic.', processing: 'Planned', tasks: ['Multi-step reasoning', 'Scenario analysis'], caps: { chat: 'planned', calc: 'planned', citations: 'planned', files: 'planned', live: 'no', local: 'planned' }, config: { Purpose: 'Advanced reasoning', Serving: 'Not yet' }, eval: 'Planned. Not built or evaluated yet; until it serves, the scripted preview writes its answers.', selectable: true },
  { id: 'pragya', name: 'RQ-Pragya', family: 'RQ model', version: '3.5', status: 'planned', summary: 'Complex analytical work: long portfolio and company analyses. Named from प्रज्ञा (pragya), deep insight.', processing: 'Planned', tasks: ['Portfolio analysis', 'Long-form analysis'], caps: { chat: 'planned', calc: 'planned', citations: 'planned', files: 'planned', live: 'no', local: 'planned' }, config: { Purpose: 'Complex analytical work', Serving: 'Not yet' }, eval: 'Planned. Not built or evaluated yet; until it serves, the scripted preview writes its answers.', selectable: true },
  { id: 'bodhi', name: 'RQ-Bodhi', family: 'RQ model', version: '4.0', status: 'planned', summary: 'The flagship: the largest and most knowledgeable RQ model, for the hardest questions. Named from बोधि (bodhi), awakening, the highest understanding.', processing: 'Planned', tasks: ['The hardest questions', 'Long-horizon planning'], caps: { chat: 'planned', calc: 'planned', citations: 'planned', files: 'planned', live: 'no', local: 'planned' }, config: { Purpose: 'Flagship intelligence', Serving: 'Not yet' }, eval: 'Planned. Not built or evaluated yet; until it serves, the scripted preview writes its answers.', selectable: true },
  { id: 'kronos', name: 'Kronos candlestick', family: 'Forecasting', version: 'not integrated', status: 'planned', summary: 'Open-source candlestick model planned as the RQ models’ price-forecasting component.', processing: 'Planned', tasks: ['Price path forecasts'], caps: { chat: 'no', calc: 'no', citations: 'no', files: 'no', live: 'planned', local: 'planned' }, config: { Source: 'Open source' }, eval: 'Not yet evaluated on Resolute Quant data.', selectable: false },
  { id: 'har-vol', name: 'HAR 5-day volatility', family: 'Quant model', version: 'gate v1', status: 'passed', summary: 'Heterogeneous autoregressive model of 5-day realised volatility from daily, weekly and monthly components.', processing: 'Local research environment', tasks: ['Volatility forecasting', 'Risk inputs'], caps: { chat: 'no', calc: 'yes', citations: 'no', files: 'no', live: 'no', local: 'yes' }, config: { Horizon: '5 trading days', Universe: '37 companies', Data: 'EODHD daily' }, eval: 'Passed its research gate on 37 companies. Next: re-test on about 500.', selectable: false },
  { id: 'ridge', name: 'Ridge regression', family: 'Quant model', version: 'baseline', status: 'failed', summary: 'Linear baseline every return model must beat.', processing: 'Local research environment', tasks: ['Return baseline'], caps: { chat: 'no', calc: 'yes', citations: 'no', files: 'no', live: 'no', local: 'yes' }, config: { Role: 'Baseline' }, eval: 'Did not pass its research gate.', selectable: false },
  { id: 'lgbm', name: 'LightGBM', family: 'Quant model', version: 'gate v1', status: 'failed', summary: 'Gradient-boosted trees for cross-sectional return prediction.', processing: 'Local research environment', tasks: ['Return prediction'], caps: { chat: 'no', calc: 'yes', citations: 'no', files: 'no', live: 'no', local: 'yes' }, config: { Role: 'Challenger' }, eval: 'Did not pass its research gate.', selectable: false },
  { id: 'boosted', name: 'XGBoost / CatBoost', family: 'Quant model', version: 'built', status: 'unreported', summary: 'Boosted-tree challengers built alongside LightGBM.', processing: 'Local research environment', tasks: ['Return prediction'], caps: { chat: 'no', calc: 'yes', citations: 'no', files: 'no', live: 'no', local: 'yes' }, config: { Role: 'Challenger' }, eval: 'Gate result not recorded in this build.', selectable: false },
  { id: 'nn', name: 'Feed-forward network', family: 'Quant model', version: 'built', status: 'unreported', summary: 'Small dense network challenger for return prediction.', processing: 'Local research environment', tasks: ['Return prediction'], caps: { chat: 'no', calc: 'yes', citations: 'no', files: 'no', live: 'no', local: 'yes' }, config: { Role: 'Challenger' }, eval: 'Gate result not recorded in this build.', selectable: false },
];
// The RQ family. Each step up adds 0.5 to the version and is planned as a larger model with more
// knowledge; Bodhi 4.0 is the flagship. None is serving: the scripted preview writes every answer.
export const RQ_MODELS = [
  { id: 'gyan', base: 'Qwen3.5-9B', mult: 1, tier: 1, name: 'RQ-Gyan', version: '2.0', purpose: 'General-purpose intelligence', word: 'ज्ञान', say: 'gyaan', gloss: 'knowledge',
    about: 'Knowledge for everyday questions. Explains a term, summarises a market move, does quick sums. The lightest and fastest model.',
    pick: 'What is a gilt? Why did the pound fall today?' },
  { id: 'jyoti', base: 'Qwen3.5-9B', mult: 1.25, tier: 2, name: 'RQ-Jyoti', version: '2.5', purpose: 'Research and verification', word: 'ज्योति', say: 'jyo-ti', gloss: 'light',
    about: 'Shines light on claims. Researches with sources, checks each figure against where it came from and says what it could not verify.',
    pick: 'Is it true that UK inflation is back at target?' },
  { id: 'tarka', base: 'Qwen3.5-27B', mult: 3, tier: 3, name: 'RQ-Tarka', version: '3.0', purpose: 'Advanced reasoning', word: 'तर्क', say: 'tar-ka', gloss: 'logic, reasoned argument',
    about: 'Reasons step by step. Follows chains of cause and effect, weighs trade-offs and works through what-if scenarios.',
    pick: 'If Bank Rate rises 0.5%, what happens to gilts, sterling and my portfolio?' },
  { id: 'pragya', base: 'Qwen3.5-27B', mult: 3.5, tier: 4, name: 'RQ-Pragya', version: '3.5', purpose: 'Complex analytical work', word: 'प्रज्ञा', say: 'prag-ya', gloss: 'deep insight, wisdom',
    about: 'Insight across many moving parts. Whole-portfolio reviews, company deep dives and long analytical reports.',
    pick: 'Review my portfolio’s risk, costs and diversification in one report.' },
  { id: 'bodhi', base: 'Qwen3.5-122B-A10B', mult: 6, tier: 5, name: 'RQ-Bodhi', version: '4.0', purpose: 'Flagship intelligence', word: 'बोधि', say: 'bo-dhi', gloss: 'awakening, the highest understanding',
    about: 'The flagship: the largest and most knowledgeable RQ model, for the hardest questions where every other model would fall short.',
    pick: 'Build and stress-test a 10-year plan across rates, inflation and markets.' },
];
// Sources a question may read (v2 report, section 05). tag: local | public | mixed | local-only.
export const READS = [
  { id: 'book', label: 'Paper ledger and positions', fresh: 'Live', live: true, tag: 'local' },
  { id: 'risk', label: 'Risk report', fresh: 'Stored 06:00', tag: 'local' },
  { id: 'models', label: 'Model scores', fresh: 'Stored 29 Nov', tag: 'local' },
  { id: 'filings', label: 'Filings, 10-K and 10-Q', fresh: 'Stored 27 Nov', tag: 'public' },
  { id: 'macro', label: 'Macro store', fresh: 'Stored 06:00', tag: 'mixed' },
  { id: 'news', label: 'News feed', fresh: 'Live', live: true, tag: 'public' },
  { id: 'broker', label: 'Broker market data', fresh: 'Local only', tag: 'local-only' },
];
export const EDITIONS = {
  local: { id: 'local', name: 'Personal', where: 'This machine', short: 'Local', line: 'Runs on this machine. Your ledger and broker data never leave it.', icon: 'laptop' },
  firm: { id: 'firm', name: 'Company', where: 'Your firm’s server', short: 'Firm server', line: 'Runs on your firm’s server. Nothing leaves your firm’s network.', icon: 'server' },
  cloud: { id: 'cloud', name: 'Everyday cloud', where: 'Sealed cloud', short: 'Sealed cloud', line: 'Runs in a sealed cloud. Your chats are encrypted with your own key.', icon: 'shield' },
};

export const rqById = (id) => RQ_MODELS.find((m) => m.id === id) || RQ_MODELS[0];
export const rqLabel = (m) => (m.version ? `${m.name} ${m.version}` : m.name);

export const STATUS = {
  prototype: ['Prototype', 'sim', 'flask'], passed: ['Passed gate', 'ok', 'check'], failed: ['Failed gate', 'bad', 'x'],
  building: ['In development', 'info', 'cpu'], planned: ['Planned', '', 'clock'], unreported: ['Not reported', '', 'info'],
};
export const CAP_LABELS = { chat: 'Answers questions', calc: 'Checked calculations', citations: 'Cites sources', files: 'Reads your files', live: 'Live market data', local: 'Runs locally' };

export const DATA_SOURCES = [
  { name: 'Simulated market feed', kind: 'Market data', ok: true, fresh: 'Ticking in this session', note: 'Seeded prices for 49 instruments. Not real quotes.' },
  { name: 'Sample portfolio', kind: 'Your files', ok: true, fresh: 'Loaded this session', note: 'Invented holdings used by portfolio answers.' },
  { name: 'Sample index weights', kind: 'Reference', ok: true, fresh: 'Static', note: 'Approximate weights for the FTSE 100 leaders table.' },
  { name: 'Live market data', kind: 'Market data', ok: false, fresh: '—', note: 'Bring-your-own-key vendors planned. Keys stay in an encrypted vault.' },
  { name: 'Company filings', kind: 'Research', ok: false, fresh: '—', note: 'Planned: filings-based revenue research.' },
  { name: 'News', kind: 'Research', ok: false, fresh: '—', note: 'Rail shows sample headlines written for the prototype.' },
  { name: 'RQ model inference', kind: 'Model', ok: false, fresh: '—', note: 'RQ models in development; not serving.' },
];

/** Sample index weights (%), used to estimate contributions. Approximate and illustrative. */
export const UKX_WEIGHTS = { azn: 8.6, shel: 7.9, hsba: 7.4, ulvr: 4.9, rio: 2.8, gsk: 2.7, rr: 2.9, bp: 2.6, barc: 1.9, lloy: 1.8 };
