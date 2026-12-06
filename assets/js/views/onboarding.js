// First-run setup: goals, a three-question risk check, your money, and the model and privacy promise.
// Everything is saved in this browser; nothing is sent anywhere.
import { esc, icon, toast, store } from '../lib/dom.js';
import { state, saveComposer, emit } from '../state.js';
import { RQ_MODELS, rqLabel } from '../services/sample-data.js';
import { setSetting, firstName } from '../services/account.js';
import { edition } from '../ui/trust.js';

const GOALS = ['Grow my savings', 'Understand the markets', 'Plan for retirement', 'Research companies', 'Manage my investments', 'Learn the basics'];
const QUIZ = [
  ['If your investments fell 20% in a year, you would…', ['Sell to stop further losses', 'Wait and do nothing', 'Invest more while prices are low']],
  ['When will you need most of this money?', ['Within 5 years', 'In 5 to 15 years', 'In more than 15 years']],
  ['Which matters more to you?', ['Not losing money', 'A balance of both', 'The highest long-term growth']],
];
const PROFILE = (s) => (s <= 2 ? 'cautious' : s <= 4 ? 'balanced' : 'aggressive');
const NAMES = { cautious: 'Cautious', balanced: 'Balanced', aggressive: 'Aggressive' };

let host = null, step = 0, f = null;

export function showOnboarding(onDone) {
  f = { goals: new Set(), answers: [null, null, null], money: 'sample', model: state.composer.model || 'gyan', done: onDone };
  step = 0;
  host?.remove();
  host = document.createElement('div');
  host.id = 'onb'; host.setAttribute('role', 'dialog'); host.setAttribute('aria-modal', 'true'); host.setAttribute('aria-labelledby', 'onbH');
  document.body.appendChild(host);
  host.addEventListener('click', onClick);
  draw();
}

function draw() {
  const score = f.answers.reduce((a, v) => a + (v ?? 0), 0), prof = PROFILE(score), ed = edition();
  const views = [
    () => `<h1 id="onbH">Welcome${firstName() ? ', ' + esc(firstName()) : ''}. What brings you here?</h1><p class="au-sub">Pick any that fit. Suggestions on Home follow your choices.</p>
      <div class="fchips onb-goals">${GOALS.map((g) => `<button type="button" class="fchip" data-goal="${esc(g)}" aria-pressed="${f.goals.has(g)}">${esc(g)}</button>`).join('')}</div>`,
    () => `<h1 id="onbH">Three questions about risk</h1><p class="au-sub">Answers frame how Resolute AI explains things to you. You can change it any time in Settings.</p>
      ${QUIZ.map(([q, opts], i) => `<fieldset class="onb-q"><legend>${esc(q)}</legend>${opts.map((o, k) => `<button type="button" class="onb-opt" data-q="${i}" data-a="${k}" aria-pressed="${f.answers[i] === k}">${esc(o)}</button>`).join('')}</fieldset>`).join('')}
      ${f.answers.every((a) => a != null) ? `<div class="callout info">${icon('info', 's')}<div><strong>Your profile: ${NAMES[prof]}</strong>Answers will be framed for a ${NAMES[prof].toLowerCase()} investor. This is a starting point, not a suitability assessment.</div></div>` : ''}`,
    () => `<h1 id="onbH">Your money</h1><p class="au-sub">Portfolio questions use your holdings. Start with the sample, or add your own later on My portfolio.</p>
      <div class="onb-cards">${[['sample', 'Use the sample portfolio', 'Invented holdings, so you can try portfolio questions now.', 'layers'], ['mine', 'Add my own later', 'Takes you to My portfolio after setup. Holdings stay in this browser.', 'wallet'], ['skip', 'Skip for now', 'Market and money questions still work.', 'chevr']].map(([id, t, d, ic]) => `<button type="button" class="onb-card" data-money="${id}" aria-pressed="${f.money === id}">${icon(ic, 's')}<b>${t}</b><span>${d}</span></button>`).join('')}</div>`,
    () => `<h1 id="onbH">Your model and your privacy</h1><p class="au-sub">Pick a model to start with. You can switch for any question.</p>
      <div class="onb-cards">${RQ_MODELS.slice(0, 2).map((m) => `<button type="button" class="onb-card" data-model="${m.id}" aria-pressed="${f.model === m.id}"><span class="rq-w" style="font-size:22px" lang="ne">${m.word}</span><b>${esc(rqLabel(m))}</b><span>${esc(m.purpose)}. ${esc(m.about.split('. ')[0])}.</span></button>`).join('')}</div>
      <div class="onb-promise">${icon(ed.icon, 's')}<div><b>${esc(ed.line)}</b><span>No content logs. Never trained on your data. No order access.</span></div></div>
      <p class="au-note">${icon('flask', 's')}<span>Prototype: answers come from a scripted preview over simulated data until the RQ models serve.</span></p>`,
  ];
  const can = step === 1 ? f.answers.every((a) => a != null) : true;
  host.innerHTML = `<div class="onb-card-w"><div class="onb-top"><img src="assets/brand/emblem-96.png" alt="" width="36" height="36"><div class="onb-dots" aria-label="Step ${step + 1} of 4">${[0, 1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><button class="au-link quiet" data-skip>Skip setup</button></div>
    <div class="onb-b">${views.at(step)()}</div>
    <div class="onb-f">${step ? '<button class="btn ghost" data-back>Back</button>' : '<span></span>'}<button class="btn gilt" data-next ${can ? '' : 'disabled'}>${step === 3 ? 'Start using Resolute AI' : 'Continue'}</button></div></div>`;
  setTimeout(() => host?.querySelector('h1')?.focus?.(), 20);
}

function finish(skipped) {
  if (!skipped) {
    const prof = PROFILE(f.answers.reduce((a, v) => a + (v ?? 0), 0));
    if (f.answers.every((a) => a != null)) state.composer.risk = prof;
    state.composer.model = f.model; saveComposer();
    store.set('goals', [...f.goals]);
  }
  setSetting('onboarded', true);
  host.remove(); host = null;
  emit('all');
  if (!skipped && f.money === 'mine') location.hash = 'portfolio';
  toast(skipped ? 'Setup skipped. Run it again from Settings › Account.' : 'You’re set up');
  f.done?.();
}

function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.goal) { f.goals.has(b.dataset.goal) ? f.goals.delete(b.dataset.goal) : f.goals.add(b.dataset.goal); b.setAttribute('aria-pressed', String(f.goals.has(b.dataset.goal))); return; }
  if (b.dataset.q != null) { f.answers[+b.dataset.q] = +b.dataset.a; draw(); return; }
  if (b.dataset.money) { f.money = b.dataset.money; draw(); return; }
  if (b.dataset.model) { f.model = b.dataset.model; draw(); return; }
  if (b.matches('[data-back]')) { step--; draw(); return; }
  if (b.matches('[data-skip]')) { finish(true); return; }
  if (b.matches('[data-next]')) { if (step === 3) finish(false); else { step++; draw(); } }
}
