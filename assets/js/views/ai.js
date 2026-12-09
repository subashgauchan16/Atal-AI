// Resolute AI: the assistant's own page. The mandala and the R face are its identity; below them, the
// composer, questions about your money (answered by Quick ask's rules over your statement), research
// topics, and your recent chats. It says plainly what is answering: today, a scripted preview.
import { $, esc, icon } from '../lib/dom.js';
import { state } from '../state.js';
import { CATEGORIES, rqById, rqLabel } from '../services/sample-data.js';
import { composerHTML, bindComposer } from '../ui/composer.js';
import { renderTop } from '../ui/shell.js';
import { startResearch } from '../services/research.js';
import { ENGINE } from '../services/ai-service.js';
import { mandalaSVG } from '../ui/mandala.js';
import { avatarHTML } from '../ui/avatars.js';
import { askQuick } from '../ui/quickask.js';
import { getFlow } from './cashflow.js';
import { firstName } from '../services/account.js';
import { t } from '../services/plugins.js';
import { aiPlan } from '../services/aiplan.js';

let cat = 'today';
const MONEY = [
  ['Where did my money go?', 'pie'], ['How much is left over each month?', 'coin'], ['What do my goals need?', 'target'], ['What are my regular payments?', 'refresh'],
];
const ago = (x) => { const m = Math.round((Date.now() - x) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(x).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };

export function mount(root) {
  renderTop({ left: '<b>Resolute AI</b>' });
  const f = getFlow(), m = rqById(state.composer.model);
  const convs = [...state.convs].sort((a, b) => b.updated - a.updated).slice(0, 6);
  root.innerHTML = `<div class="page ai-pg">
    <header class="ai-hero">
      <div class="ai-md" aria-hidden="true">${mandalaSVG({ size: 420, r0: 70, id: 'aim' })}</div>
      <span class="ai-face ai-look">${avatarHTML('resolute', { size: 104, label: 'Resolute AI' })}</span>
      <h1>${firstName() ? `How can I help, ${esc(firstName())}?` : 'How can I help?'}</h1>
      <p>Ask about your money, a market or a money question. Every figure shows its working.</p>
      <a class="ai-plan" href="#plans">${icon('star', 's')}<span>${esc(aiPlan().name)} · ${esc(rqLabel(m))}</span><b>${aiPlan().id === 'plus' ? 'Manage' : 'See AI Plus'}</b></a>
      <details class="ai-eng"><summary><span class="tag sim">${esc(ENGINE.label)}</span>What is answering? ${icon('chev', 's')}</summary>
        <p>${esc(ENGINE.detail)} ${esc(rqLabel(m))} is selected for when the RQ models serve; it does not change the answers yet. Nothing here is personal financial advice.</p></details>
    </header>
    <section class="ai-cmp" aria-label="Ask">${composerHTML({ key: 'ai', placeholder: 'Ask about markets, a ticker, or a money question…' })}</section>

    <section class="ai-sec" aria-labelledby="aiMoney">
      <div class="sec-h"><h2 id="aiMoney">About your money</h2>${f ? '<span class="tag ok">Statement loaded</span>' : '<a class="sec-a" href="#insights">Add a statement ' + icon('chevr', 's') + '</a>'}</div>
      <div class="ai-q">${MONEY.map(([q, ic]) => `<button class="ai-qi" data-qa="${esc(q)}"><span class="ai-qic">${icon(ic, 's')}</span><span>${esc(q)}</span>${icon('ur', 's ai-go')}</button>`).join('')}</div>
      <p class="ai-note">${icon('lock', 's')}Worked out from the statement in this tab by fixed rules. Nothing is sent anywhere.</p>
    </section>

    <section class="ai-sec" aria-labelledby="aiTopics">
      <div class="sec-h"><h2 id="aiTopics">Research</h2><span class="tag sim">Simulated market data</span></div>
      <div class="chips" role="group" aria-label="Topics">${CATEGORIES.map((c) => `<button class="chip" data-cat="${c.id}" aria-pressed="${c.id === cat}">${icon(c.icon, 's')}${esc(t(c.label))}</button>`).join('')}</div>
      <div class="qlist" id="aiList"></div>
    </section>

    <section class="ai-sec" aria-labelledby="aiChats">
      <div class="sec-h"><h2 id="aiChats">Recent chats</h2>${convs.length ? `<a class="sec-a" href="#library">All chats ${icon('chevr', 's')}</a>` : ''}</div>
      ${convs.length ? `<div class="ai-chats">${convs.map((c) => `<a class="dk-c" href="#c-${esc(c.id)}"><span>${esc(c.title)}</span><small>${ago(c.updated)}</small></a>`).join('')}</div>`
        : `<div class="empty-s"><span class="empty-i">${icon('chats')}</span><b>No chats yet</b><p>Ask anything above. Chats stay in this browser.</p></div>`}
    </section>
    <a class="ai-back" href="#home">${icon('chevl', 's')}Back to your money</a>
  </div>`;
  const draw = () => { const c = CATEGORIES.find((x) => x.id === cat); $('#aiList').innerHTML = c.qs.map((q) => `<button class="q" data-q="${esc(q)}">${icon('ur', 's qi')}<span class="qt">${esc(q.replace(/\$\S+/g, (x) => (x === '$GC=F' ? 'Gold' : x)))}</span><span class="qm">${esc(c.meta)}</span></button>`).join(''); };
  draw();
  bindComposer(root, { key: 'ai', onSubmit: startResearch });
  root.addEventListener('click', (e) => {
    const qa = e.target.closest('[data-qa]'); if (qa) { askQuick(qa.dataset.qa); return; }
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; root.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-pressed', String(b === c))); draw(); return; }
    const q = e.target.closest('[data-q]'); if (q) startResearch(q.dataset.q);
  });
  if (!matchMedia('(max-width: 900px)').matches) setTimeout(() => $('#p-ai')?.focus({ preventScroll: true }), 50);
  // The RQ avatar watches you: its eyes follow the pointer or finger and its head tilts a little
  // toward it, then settle back. Two transforms, written once a frame at most; nothing with reduced motion.
  const face = root.querySelector('.ai-look .rqa'), eyes = face?.querySelector('.rqa-eyes'), head = face?.querySelector('svg');
  let raf = 0, px = 0, py = 0, idle = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion');
  const look = () => {
    raf = 0; if (!face) return;
    const r = face.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = Math.max(-1, Math.min(1, (px - cx) / 260)), dy = Math.max(-1, Math.min(1, (py - cy) / 260));
    eyes.style.transform = `translate(${(dx * 6).toFixed(2)}px, ${(dy * 5).toFixed(2)}px)`;
    head.style.transform = `perspective(400px) rotateY(${(dx * 12).toFixed(2)}deg) rotateX(${(-dy * 10).toFixed(2)}deg)`;
  };
  const onMove = (e) => { px = e.clientX; py = e.clientY; clearTimeout(idle); idle = setTimeout(rest, 2200); if (!raf) raf = requestAnimationFrame(look); };
  const rest = () => { if (eyes) eyes.style.transform = ''; if (head) head.style.transform = ''; };
  if (face && !still) {
    head.style.transition = 'transform .5s cubic-bezier(.2,.8,.2,1)';
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onMove, { passive: true });
  }
  return { unmount: () => { removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onMove); clearTimeout(idle); cancelAnimationFrame(raf); } };
}
