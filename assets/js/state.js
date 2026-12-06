// Central state. Views read it and call actions; `emit` tells the shell and views to refresh.
import { store } from './lib/dom.js';
import { AGENTS } from './services/sample-data.js';
import { seed } from './services/seed.js';

const subs = new Set();
export const subscribe = (fn) => (subs.add(fn), () => subs.delete(fn));
export const emit = (what = 'all') => subs.forEach((fn) => fn(what));

const savedComposer = store.get('composer', {});
export const state = {
  route: { name: 'home', arg: null },
  side: store.get('side', 'full'),
  drawer: false,
  convs: seed(),
  userAgents: store.get('agents', []),
  composer: {
    model: 'gyan', agent: 'analyst', effort: 'high', think: true, risk: 'balanced', memory: true,
    sources: { portfolio: true, market: true },
    ...savedComposer, attachments: [], draft: '',
    reads: { book: true, risk: true, models: true, filings: true, macro: true, news: false, broker: true, ...(savedComposer.reads || {}) },
  },
  watchlist: store.get('watchlist', ['ukx', 'mcx', 'azn', 'shel', 'hsba', 'gc', 'btc', 'gbpusd', 'uk10y']),
  alerts: (store.get('alerts', []) || []).map((a) => ({ ...a, at: new Date(a.at), fired: a.fired ? new Date(a.fired) : a.fired })),
  marketTab: store.get('tab', 'uk'),
  streaming: null,
  ctx: { open: false, tab: 'sources', msg: null, hl: null },
  sections: store.get('sections', { watch: true, folio: true }),
  notice: store.get('notice', true),
  diag: [],
  fail: false,
  riskMode: 'simulation',
  scenario: { rate: 0.5, equity: -10, fx: 0 },
  compare: ['preview', 'gyan', 'jyoti'],
  model: 'gyan',
};

export const allAgents = () => [...AGENTS, ...state.userAgents];
export const agentById = (id) => allAgents().find((a) => a.id === id) || AGENTS[0];
export const convById = (id) => state.convs.find((c) => c.id === id);

export function saveComposer() {
  const { model, agent, effort, think, risk, memory, sources, reads } = state.composer;
  store.set('composer', { model, agent, effort, think, risk, memory, sources, reads });
}
export const saveWatch = () => store.set('watchlist', state.watchlist);
export const saveAgents = () => store.set('agents', state.userAgents);

let n = 100;
export const uid = (p) => `${p}${(++n).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function log(e) {
  state.diag.unshift({ at: new Date(), ...e });
  state.diag.length = Math.min(state.diag.length, 80);
  emit('diag');
}

// Alerts survive a reload: saved whenever they change, and when the page is hidden.
export const saveAlerts = () => store.set('alerts', state.alerts);
subscribe((w) => { if (w === 'alerts' || w === 'all') saveAlerts(); });
addEventListener('pagehide', saveAlerts);
