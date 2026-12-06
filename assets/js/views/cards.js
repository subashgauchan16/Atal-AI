// Cards: virtual card designs in a 3D carousel. Drag or swipe; cards turn around their vertical axis
// as they leave the centre and snap into place on a spring. Tap the centre card to flip it. Below, the
// gallery lists each collection as a row of cards. Every card here is a design only: no card exists.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { COLLECTIONS, unlocked, unlock, chosen, choose, balance } from '../services/rewards.js';
import { cardHTML } from '../ui/cardart.js';
import { springTo, reducedMotion } from '../ui/spring.js';
import { openSheet, closeSheet } from '../ui/sheet.js';

const ALL = COLLECTIONS.flatMap((c) => c.designs.map((d) => ({ ...d, col: c })));
let idx = Math.max(0, ALL.findIndex((d) => d.id === chosen()));

export function mount(root, arg) {
  if (arg) { const i = ALL.findIndex((d) => d.id === arg); if (i >= 0) idx = i; }
  renderTop({ left: '<b>Cards</b>', finance: true });
  root.innerHTML = `<div class="page cards-pg">
    <div class="cd-head">
      <span class="cd-k">Card designs</span>
      <div class="cd-xf" aria-live="polite"><div class="cd-l on"></div><div class="cd-l"></div></div>
    </div>
    <div class="cd-stage" tabindex="0" role="listbox" aria-label="Card designs. Use the arrow keys to move, Enter to flip" aria-roledescription="carousel">
      <div class="cd-track">${ALL.map((d, i) => `<div class="cd-card" role="option" id="cd-${d.id}" data-i="${i}" aria-selected="${i === idx}">${cardHTML(d)}<span class="cd-lock" aria-hidden="true">${unlocked(d.col) ? '' : icon('lock', 's')}</span></div>`).join('')}</div>
    </div>
    <div class="cd-dots" aria-hidden="true">${COLLECTIONS.map((c) => `<span class="cd-dg">${c.designs.map((d) => `<i data-dot="${d.id}"></i>`).join('')}</span>`).join('')}</div>
    <div class="cd-acts"></div>
    <p class="cd-note">${icon('info', 's')}Virtual demo cards: designs only. No card exists, and the back shows placeholders, never a real number.</p>
    <section class="cd-gal" aria-labelledby="galT"><h2 id="galT">Card designs</h2>
      ${COLLECTIONS.map((c) => `<div class="cg"><div class="cg-h"><b>${esc(c.name)}</b><span class="cg-p ${unlocked(c) ? (c.price ? 'own' : 'free') : ''}">${c.price === 0 ? 'Free' : unlocked(c) ? 'Unlocked' : `${c.price} ResPoints`}</span></div><small>${esc(c.sub)}</small>
        <div class="cg-row">${c.designs.map((d) => `<button class="cg-c" data-open="${d.id}" aria-label="${esc(d.name)}, ${esc(c.name)} collection">${cardHTML(d, { label: false })}<span>${esc(d.name)}</span></button>`).join('')}</div></div>`).join('')}
    </section>
  </div>`;

  const stage = root.querySelector('.cd-stage'), cards = [...root.querySelectorAll('.cd-card')];
  let x = idx, cancel = () => {}, W = 260, lastCol = null, flipped = false;
  const measure = () => { W = cards[0].offsetWidth || 260; };
  const paint = () => {
    const rm = reducedMotion();
    cards.forEach((el, i) => {
      const d = i - x, a = Math.abs(d);
      if (rm) { el.style.transform = 'translate(-50%, -50%)'; el.style.opacity = a < 0.5 ? '1' : '0'; el.style.zIndex = a < 0.5 ? 2 : 1; el.style.setProperty('--dk', 0); return; }
      // the outer edge recedes, like cards on a drum: side cards turn away from the centre
      const rot = Math.max(-60, Math.min(60, d * 50)), sc = 1 - Math.min(a, 2) * 0.13;
      el.style.transform = `translate(-50%, -50%) perspective(1100px) translateX(${(d * W * 0.6).toFixed(1)}px) translateZ(${(-Math.min(a, 3) * 90).toFixed(1)}px) rotateY(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      el.style.opacity = a > 2.6 ? '0' : '1';
      el.style.zIndex = String(100 - Math.round(a * 10));
      el.style.setProperty('--dk', Math.min(1, a * 0.75).toFixed(3));
    });
  };
  const settle = (i) => {
    const prev = idx; idx = i;
    if (prev !== i && flipped) setFlip(false);
    cards.forEach((c, k) => c.setAttribute('aria-selected', String(k === i)));
    stage.setAttribute('aria-activedescendant', cards[i].id);
    root.querySelectorAll('[data-dot]').forEach((d) => d.classList.toggle('on', d.dataset.dot === ALL[i].id));
    head(); actions();
  };
  const go = (i, v = 0) => { i = Math.max(0, Math.min(ALL.length - 1, i)); cancel(); settle(i); cancel = springTo({ from: x, to: i, v, k: 230, c: 24, onUpdate: (n) => { x = n; paint(); } }); };
  const head = () => {
    const d = ALL[idx], c = d.col, txt = `<h1>${esc(c.name)}</h1><p>${esc(c.sub)} · <b>${c.price === 0 ? 'Free' : unlocked(c) ? 'Unlocked' : `Unlock collection for ${c.price} ResPoints`}</b></p>`;
    const [a, b] = root.querySelectorAll('.cd-l'), on = a.classList.contains('on') ? a : b, off = on === a ? b : a;
    if (lastCol === c.id) { on.innerHTML = txt; return; }
    lastCol = c.id; off.innerHTML = txt; off.classList.add('on'); on.classList.remove('on');
  };
  const actions = () => {
    const d = ALL[idx], c = d.col, inUse = chosen() === d.id;
    root.querySelector('.cd-acts').innerHTML = `<div class="cd-name"><b>${esc(d.name)}</b>${inUse ? '<span class="tag ok">In use</span>' : ''}</div>
      <div class="cd-btns"><button class="btn lg" data-flip>${icon('refresh', 's')}${flipped ? 'Show front' : 'Show back'}</button>
      ${unlocked(c) ? `<button class="btn lg gilt" data-use ${inUse ? 'disabled' : ''}>${inUse ? 'Using this design' : 'Use this design'}</button>` : `<button class="btn lg gilt" data-unlock>${icon('lock', 's')}Unlock for ${c.price} ResPoints</button>`}</div>`;
  };
  const setFlip = (on) => { flipped = on; cards[idx].querySelector('.vc').classList.toggle('flipped', on); actions(); };

  // drag / swipe with velocity; a short tap flips the centre card or brings a side card to the centre
  let sx = 0, sxIdx = 0, t0 = 0, moved = false, hist = [], downCard = null;
  stage.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; downCard = e.target.closest('.cd-card'); cancel(); measure(); sx = e.clientX; sxIdx = x; t0 = performance.now(); moved = false; hist = [[t0, x]]; stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); });
  stage.addEventListener('pointermove', (e) => {
    if (!stage.classList.contains('drag')) return;
    const dx = e.clientX - sx; if (Math.abs(dx) > 6) moved = true;
    let n = sxIdx - dx / (W * 0.6); if (n < 0) n *= 0.35; if (n > ALL.length - 1) n = ALL.length - 1 + (n - ALL.length + 1) * 0.35; // resist at the ends
    x = n; paint(); hist.push([performance.now(), x]); if (hist.length > 6) hist.shift();
  });
  const up = (e) => {
    if (!stage.classList.contains('drag')) return; stage.classList.remove('drag');
    if (!moved) { const c = downCard; if (c) { const i = +c.dataset.i; if (i === idx) { setFlip(!flipped); go(idx); } else go(i); } else go(idx); return; }
    const [ta, xa] = hist[0], [tb, xb] = hist.at(-1), v = (xb - xa) / Math.max(0.016, (tb - ta) / 1000);
    go(Math.round(x + v * 0.18), v);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip(!flipped); }
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-flip]')) { setFlip(!flipped); return; }
    if (e.target.closest('[data-use]')) { choose(ALL[idx].id); actions(); toast(`${ALL[idx].name} is your card design (demo)`); return; }
    if (e.target.closest('[data-unlock]')) { unlockSheet(ALL[idx].col, () => { root.querySelectorAll('.cd-lock').forEach((l, i) => { if (unlocked(ALL[i].col)) l.innerHTML = ''; }); lastCol = null; head(); actions(); }); return; }
    const g = e.target.closest('[data-open]');
    if (g) openFromGallery(g, ALL.findIndex((d) => d.id === g.dataset.open));
  });
  // gallery card → carousel: the same card travels up (shared-element transition where supported)
  const openFromGallery = (btn, i) => {
    const jump = () => { cancel(); x = i; settle(i); paint(); root.closest('.canvas')?.scrollTo({ top: 0 }); };
    const src = btn.querySelector('.vc');
    if (!document.startViewTransition || reducedMotion()) { jump(); stage.focus({ preventScroll: true }); return; }
    src.style.viewTransitionName = 'card-pick';
    const vt = document.startViewTransition(() => { src.style.viewTransitionName = ''; jump(); cards[i].querySelector('.vc').style.viewTransitionName = 'card-pick'; });
    vt.finished.finally(() => { cards[i].querySelector('.vc').style.viewTransitionName = ''; stage.focus({ preventScroll: true }); });
  };
  const ro = new ResizeObserver(() => { measure(); paint(); }); ro.observe(stage);
  measure(); settle(idx); paint();
  return { unmount: () => { cancel(); ro.disconnect(); } };
}

function unlockSheet(col, done) {
  const have = balance(), ok = have >= col.price;
  openSheet({ label: `Unlock ${col.name}`, html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Unlock ${esc(col.name)}</h2>
    <p>${ok ? `This uses ${col.price} of your ${have} ResPoints. You keep the collection; points are demo points with no cash value.` : `You have ${have} ResPoints. This collection needs ${col.price}. Earn points for everyday actions in Rewards.`}</p>
    <div class="fl-go">${ok ? `<button class="btn lg gilt" data-yes>Unlock for ${col.price} ResPoints</button>` : '<a class="btn lg gilt" href="#rewards" data-sh-close>See how to earn points</a>'}<button class="btn lg ghost" data-sh-close>Not now</button></div></div>`,
    onMount(b) { b.querySelector('[data-yes]')?.addEventListener('click', () => { if (unlock(col)) { closeSheet(); toast(`${col.name} unlocked`); done(); } }); } });
}
