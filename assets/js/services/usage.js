// Credits and token metering (v2 report, section 08). The meter keeps counts only: tokens, model, date.
// Never question or answer text. Plans and multipliers here are illustrative until Gate F prices them.
import { store } from '../lib/dom.js';
import { RQ_MODELS, rqById } from './sample-data.js';

import { aiPlan } from './aiplan.js';
// The AI plan's monthly credits (services/aiplan.js). AI plans never affect money features or cards.
export const PLAN = { get name() { return aiPlan().name; }, get allowance() { return aiPlan().credits; }, renews: 1 }; // renews on day 1
export const creditsFor = (tokens, model) => +(tokens / 1000 * rqById(model).mult).toFixed(2);
/** Rough token estimate for the scripted preview: about 4 characters a token. */
export const estimateTokens = (obj) => Math.max(1, Math.round(JSON.stringify(obj).length / 4));

const seedLedger = () => {
  // Invented history so the usage screens are not empty: 18 days, mostly Gyan and Jyoti.
  const out = [], now = Date.now(), mix = ['gyan', 'gyan', 'gyan', 'tarka', 'gyan', 'gyan', 'tarka', 'gyan', 'gyan'];
  let s = 7;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let d = 17; d >= 0; d--) for (let k = 0, n = 1 + Math.floor(r() * 4); k < n; k++) {
    const model = mix[Math.floor(r() * mix.length)];
    out.push({ at: now - d * 864e5 - Math.floor(r() * 8) * 36e5, model, tokens: 900 + Math.floor(r() * 2600), sample: true });
  }
  return out;
};

export const ledger = () => store.get('ledger', null) || (() => { const l = seedLedger(); store.set('ledger', l); return l; })();
export function record(model, tokens) {
  const l = ledger(); l.push({ at: Date.now(), model, tokens });
  store.set('ledger', l.slice(-2000));
  return creditsFor(tokens, model);
}
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); };
export function summary() {
  const l = ledger().filter((e) => e.at >= monthStart());
  const used = l.reduce((a, e) => a + creditsFor(e.tokens, e.model), 0);
  const byModel = RQ_MODELS.map((m) => { const es = l.filter((e) => e.model === m.id); return { id: m.id, name: m.name, version: m.version, mult: m.mult, answers: es.length, tokens: es.reduce((a, e) => a + e.tokens, 0), credits: es.reduce((a, e) => a + creditsFor(e.tokens, e.model), 0) }; });
  const extra = store.get('topup', 0);
  return { used, left: Math.max(0, PLAN.allowance + extra - used), allowance: PLAN.allowance + extra, byModel, answers: l.length, tokens: l.reduce((a, e) => a + e.tokens, 0) };
}
/** The monthly statement a sealed installation exports: counts only. Signed with the install key in the real build. */
export function statement() {
  const s = summary(), d = new Date();
  return { kind: 'resolute-usage-statement', period: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, generated: d.toISOString(),
    contains: 'Counts only: tokens, model, credits. No question or answer text.',
    totals: { answers: s.answers, tokens: s.tokens, credits: +s.used.toFixed(2) },
    models: s.byModel.filter((m) => m.answers).map(({ name, version, answers, tokens, credits }) => ({ model: `${name} ${version}`, answers, tokens, credits: +credits.toFixed(2) })),
    signature: 'PROTOTYPE-UNSIGNED: the real build signs this with the installation key' };
}
