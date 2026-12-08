// Model picker: one card per RQ model in a swipeable carousel. The card in the middle stands upright;
// its neighbours turn away in 3D and shrink. Below the cards: what the model is for, a row that plays
// each expression of its avatar (a demo, labelled as one), and the button that selects it.
import { esc, icon, toast } from '../lib/dom.js';
import { state, saveComposer } from '../state.js';
import { RQ_MODELS, rqById, rqLabel } from '../services/sample-data.js';
import { avatarHTML, setAvatarState, LOOK } from './avatars.js';
import { openSheet, closeSheet } from './sheet.js';
import { canUse, planFor, aiPlan } from '../services/aiplan.js';

const EXPR = [['idle', 'Idle'], ['listening', 'Listening'], ['thinking', 'Thinking'], ['reasoning', 'Reasoning'], ['summarising', 'Summarising'], ['done', 'Done']];
const pips = (n) => Array.from({ length: 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');

function cardHTML(m, sel) {
  const L = LOOK[m.id];
  return `<div class="mpc" role="option" id="mpc-${m.id}" data-id="${m.id}" aria-selected="${sel}" aria-label="${esc(rqLabel(m))}, ${esc(m.purpose)}" style="--c1:${L.c1};--c2:${L.c2}">
    <div class="mpc-f">
      <span class="mpc-w deva" lang="ne" aria-hidden="true">${esc(m.word)}</span>
      <span class="mpc-top"><b>RQ</b><span class="mpc-plan ${m.plan === 'plus' ? 'plus' : ''}">${m.plan === 'plus' ? 'AI Plus' : 'AI Free'}</span><span class="num">${esc(m.version)}</span></span>
      <span class="mpc-av">${avatarHTML(m.id, { size: 112 })}</span>
      <span class="mpc-n">${esc(m.name.replace('RQ-', ''))}</span>
      <span class="mpc-p">${esc(m.purpose)}</span>
      <span class="mpc-t" aria-hidden="true">${pips(m.tier)}</span>
      <span class="mpc-gl" aria-hidden="true"></span>
      <span class="dhaka mpc-dk" aria-hidden="true"></span>
    </div></div>`;
}

/** Opens the picker. onPick(id) runs after the choice is saved. */
export function openModelPicker({ onPick } = {}) {
  let sel = rqById(state.composer.model).id, off = null;
  const html = `<div class="mp">
    <header class="mp-h"><h2>Choose your model</h2><p>Two models: RQ-Gyan for everyday questions, RQ-Tarka for advanced reasoning on AI Plus. You are on ${esc(aiPlan().name)}.</p></header>
    <div class="mp-track" role="listbox" aria-label="RQ models" tabindex="0" data-sh-focus aria-activedescendant="mpc-${sel}">
      ${RQ_MODELS.map((m) => cardHTML(m, m.id === sel)).join('')}
    </div>
    <div class="mp-dots" aria-hidden="true">${RQ_MODELS.map((m) => `<i data-dot="${m.id}"></i>`).join('')}</div>
    <div class="mp-info" aria-live="polite"></div>
    <div class="mp-x" role="group" aria-label="Play its expressions (a demo)">
      <span class="mp-xl">Expressions <span class="tag sim">Demo</span></span>
      <div class="mp-xs">${EXPR.map(([k, l]) => `<button type="button" class="chip" data-x="${k}" aria-pressed="${k === 'idle'}">${l}</button>`).join('')}</div>
    </div>
    <p class="mp-note">${icon('info', 's')}None of the RQ models is serving yet. In this preview the scripted answers are the same whichever you choose, and the expressions above are a demo of how each model will show what it is doing.</p>
    <div class="mp-go"><button type="button" class="btn gilt lg" data-use></button></div>
  </div>`;

  openSheet({
    label: 'Choose your model', cls: 'shs-mp', html,
    onMount(b) {
      const track = b.querySelector('.mp-track'), cards = [...b.querySelectorAll('.mpc')];
      const info = b.querySelector('.mp-info'), use = b.querySelector('[data-use]');
      let raf = 0, xstate = 'idle';
      const show = (id) => {
        const m = rqById(id);
        sel = id;
        cards.forEach((c) => c.setAttribute('aria-selected', String(c.dataset.id === id)));
        track.setAttribute('aria-activedescendant', 'mpc-' + id);
        b.querySelectorAll('[data-dot]').forEach((d) => d.classList.toggle('on', d.dataset.dot === id));
        info.innerHTML = `<p class="mp-say"><span class="deva" lang="ne">${esc(m.word)}</span> <span>${esc(m.say)} · “${esc(m.gloss)}”</span></p><p>${esc(m.about)}</p><p class="mp-try"><span>Good for</span>${esc(m.pick)}</p>`;
        const now = rqById(state.composer.model).id === id, ok = canUse(id);
        use.textContent = now ? `Using ${rqLabel(m)}` : ok ? `Use ${rqLabel(m)}` : `${rqLabel(m)} needs ${planFor(id).name} · see plans`;
        use.dataset.locked = ok ? '' : '1';
        use.classList.toggle('is-cur', now);
        cards.forEach((c) => setAvatarState(c, c.dataset.id === id ? xstate : 'idle'));
      };
      // 3D: each card turns by its distance from the centre of the track.
      const paint = () => {
        raf = 0;
        const r = track.getBoundingClientRect(), mid = r.left + r.width / 2;
        let best = null, bd = 1e9;
        for (const c of cards) {
          const cr = c.getBoundingClientRect(), d = (cr.left + cr.width / 2 - mid) / cr.width, a = Math.min(1.6, Math.abs(d));
          c.style.setProperty('--d', Math.max(-1.6, Math.min(1.6, d)).toFixed(3));
          c.style.setProperty('--a', a.toFixed(3));
          if (Math.abs(d) < bd) { bd = Math.abs(d); best = c; }
        }
        if (best && best.dataset.id !== sel) show(best.dataset.id);
      };
      const req = () => { if (!raf) raf = requestAnimationFrame(paint); };
      const go = (id, smooth = true) => { const c = cards.find((x) => x.dataset.id === id); if (!c) return; track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' }); };
      track.addEventListener('scroll', req, { passive: true });
      window.addEventListener('resize', req);
      track.addEventListener('click', (e) => { const c = e.target.closest('.mpc'); if (c) go(c.dataset.id); });
      track.addEventListener('keydown', (e) => {
        const i = RQ_MODELS.findIndex((m) => m.id === sel);
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const j = Math.max(0, Math.min(RQ_MODELS.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1))); go(RQ_MODELS[j].id); }
        if (e.key === 'Enter') { e.preventDefault(); use.click(); }
      });
      b.querySelector('.mp-xs').addEventListener('click', (e) => {
        const x = e.target.closest('[data-x]'); if (!x) return;
        xstate = x.dataset.x;
        b.querySelectorAll('[data-x]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
        setAvatarState(cards.find((c) => c.dataset.id === sel), xstate);
      });
      use.addEventListener('click', () => {
        if (use.dataset.locked) { closeSheet(); location.hash = '#plans'; return; }
        const m = rqById(sel);
        state.composer.model = m.id; saveComposer();
        closeSheet();
        toast(`${rqLabel(m)} selected for new chats (preview)`);
        onPick?.(m.id);
      });
      show(sel);
      requestAnimationFrame(() => { go(sel, false); paint(); });
      off = () => window.removeEventListener('resize', req);
    },
    onClose() { off?.(); },
  });
}
