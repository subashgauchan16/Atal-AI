// Plans: what each plan includes. Prices are set after Gate F measures the cost of an answer, so
// none is shown; choosing a plan explains how checkout will work.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { settings } from '../services/account.js';

const PLANS = [
  { id: 'preview', name: 'Preview', who: 'Try Resolute AI', credits: '500 credits a month', models: 'RQ-Gyan 2.0, RQ-Jyoti 2.5', items: ['Scripted preview answers', 'Money tools and alerts', 'Encrypted with your key'], current: true },
  { id: 'everyday', name: 'Everyday', who: 'Your own money and research', credits: 'Monthly credits, top up any time', models: 'Gyan to Pragya', items: ['Everything in Preview', 'Live data connectors', 'Saved chats with your retention', 'Morning brief'] },
  { id: 'plus', name: 'Plus', who: 'Heavy research', credits: 'More credits, lower top-up rate', models: 'Gyan to Bodhi', items: ['Everything in Everyday', 'RQ-Bodhi 4.0 when it serves', 'Longer answers and deeper effort'] },
  { id: 'company', name: 'Company', who: 'Firms, on their own servers', credits: 'Licence file with team budgets', models: 'Gyan to Pragya; Bodhi on large servers', items: ['Runs sealed on your servers', 'Your firm’s sign-in and roles', 'Audit export and signed statements', 'Offline updates'] },
];

let root;
export function mount(host) {
  root = host;
  renderTop({ ruled: true, left: '<b>Plans</b>' });
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>Plans</h1><p>Every plan is a monthly credit allowance spent by tokens. Bigger models spend more credits per token. Prices are set once Gate F has measured what an answer costs to serve.</p></div></div>
    <div class="pl-grid">${PLANS.map((p) => `<article class="pl-card${p.current && settings.edition === 'cloud' ? ' on' : ''}">
      <div><b class="pl-n">${esc(p.name)}</b><small>${esc(p.who)}</small></div>
      <div class="pl-price">Price to be set<small>after Gate F</small></div>
      <dl class="cn-kv"><dt>Credits</dt><dd>${esc(p.credits)}</dd><dt>Models</dt><dd>${esc(p.models)}</dd></dl>
      <ul class="pl-items">${p.items.map((i) => `<li>${icon('check', 's')}<span>${esc(i)}</span></li>`).join('')}</ul>
      <button class="btn ${p.current ? '' : 'gilt'}" data-plan="${p.id}" ${p.current ? 'disabled' : ''}>${p.current ? 'Current plan' : p.id === 'company' ? 'Talk to us' : 'Choose ' + esc(p.name)}</button>
    </article>`).join('')}</div>
    <p class="note-line">${icon('info', 's')}Payments will go through a payment provider such as Stripe; card details never reach Resolute Quant. Company and Personal licences are invoiced and arrive as a signed licence file. Nothing is charged in the prototype.</p>
  </div>`;
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-plan]'); if (b) toast(b.dataset.plan === 'company' ? 'Company enquiries open once Gate E passes' : 'Checkout opens when billing is live. Nothing was charged.'); });
  return {};
}
