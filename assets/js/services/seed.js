// Example history so the workspace opens mid-use. Answers are composed from the
// simulated feed at load time.
import { compose } from './engine.js';

const H = 36e5, D = 24 * H;
const SRC = { portfolio: true, market: true };

function conv(id, q, age, agent, effort, saved = false) {
  const at = new Date(Date.now() - age);
  const r = compose(q, { agent, effort, think: true, risk: 'balanced', sources: SRC });
  return {
    id, title: r.title, updated: at, saved,
    msgs: [
      { id: id + 'u', role: 'user', text: q, at, atts: [] },
      { id: id + 'a', role: 'ai', status: 'done', blocks: r.blocks, meta: { agent, effort, think: true, risk: 'balanced', at: new Date(at.getTime() + 5200), durationMs: 4100 + Math.round(Math.random() * 2600), sources: r.sources, checks: r.checks, conf: r.conf, intent: r.intent, inst: r.inst, follow: r.follow || [], run: 'run_' + id } },
    ],
  };
}

export function seed() {
  return [
    conv('ftse', 'What’s driving the FTSE 100 this morning?', 0.7 * H, 'analyst', 'high', true),
    conv('rates', 'What would a 0.5% Bank Rate rise do to my portfolio?', 2.4 * H, 'pm', 'high', true),
    conv('gold', 'Key technical levels on $GC=F', 1.1 * D, 'tech', 'medium'),
    conv('azn', 'Bull and bear case for AstraZeneca', 3 * D, 'devil', 'medium'),
    conv('isa', 'Should I put £5,000 in my Cash ISA or overpay my mortgage?', 5 * D, 'pm', 'medium'),
  ];
}
