// AI plans: Free and Plus. Reached from the AI panel and from Settings, not from the money screens.
// Plans change only the RQ model and monthly credits; money features, cards, the Passport and its
// privileges are the same for everyone. Prices are set after Gate F measures what an answer costs.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { AI_PLANS, aiPlan, setAiPlan, AI_NOTE } from '../services/aiplan.js';
import { rqById, rqLabel } from '../services/sample-data.js';
import { state, saveComposer } from '../state.js';

let root;
export function mount(host) {
  root = host;
  renderTop({ ruled: true, left: '<b>AI plans</b>' });
  const draw = () => {
    const cur = aiPlan().id;
    root.innerHTML = `<div class="page">
      <div class="ph"><div><h1>AI plans</h1><p>Subscription unlocks intelligence: a plan sets which RQ model answers and how many credits you get each month. ${esc(AI_NOTE)}</p></div></div>
      <div class="pl-grid pl-two">${AI_PLANS.map((p) => `<article class="pl-card${p.id === cur ? ' on' : ''}">
        <div><b class="pl-n">${esc(p.name)}</b><small>${esc(p.line)}</small></div>
        <div class="pl-price">${esc(p.price)}${p.id === 'plus' ? '<small>after Gate F</small>' : '<small>always</small>'}</div>
        <dl class="cn-kv"><dt>Credits</dt><dd>${p.credits.toLocaleString('en-GB')} a month</dd><dt>Models</dt><dd>${p.models.map((m) => esc(rqLabel(rqById(m)))).join(', ')}</dd></dl>
        <ul class="pl-items">${p.items.map((i) => `<li>${icon('check', 's')}<span>${esc(i)}</span></li>`).join('')}</ul>
        <button class="btn ${p.id === cur ? '' : 'gilt'}" data-plan="${p.id}" ${p.id === cur ? 'disabled' : ''}>${p.id === cur ? 'Current plan' : p.id === 'plus' ? 'Try AI Plus (demo)' : 'Switch to AI Free'}</button>
      </article>`).join('')}</div>
      <p class="note-line">${icon('info', 's')}Demo: no checkout exists yet, so switching plans here is free and changes only the prototype. When billing is live, payments go through a payment provider; card details never reach Resolute.</p>
    </div>`;
  };
  draw();
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-plan]'); if (!b) return;
    setAiPlan(b.dataset.plan); if (b.dataset.plan === 'free' && state.composer.model !== 'gyan') { state.composer.model = 'gyan'; saveComposer(); } toast(b.dataset.plan === 'plus' ? 'AI Plus on (demo). Nothing was charged.' : 'Back on AI Free'); draw();
  });
  return {};
}
