// Light and tilt for a card. One light sits up and to the left of the card. Moving a pointer over the
// card (or pressing and dragging on a touch screen) tilts it toward the pointer and brings the
// highlight with it; when the pointer leaves, the card eases back to rest.
//
// The card reads five numbers from CSS custom properties, written onto the layers that use them:
//   --rx --ry   tilt in degrees          --lx --ly   highlight position, 0 to 1 across the face
//   --lit       highlight strength, 0 to 1
// Values ease toward their targets at a rate that is independent of the display's refresh rate, so
// the motion feels the same as the spring used elsewhere. Reduced motion: the light stays at rest.
import { reducedMotion } from './spring.js';

export const REST = { rx: 0, ry: 0, lx: 0.28, ly: 0.16, lit: 0.55 };
const KEYS = ['rx', 'ry', 'lx', 'ly', 'lit'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Only the layers that read the light get it: the tilt layer, the ground shadow, and the glare and foil on
// each face. The values are not inherited (see cards.css), so nothing else in the card is restyled.
const LIT = '.vc-tilt, .vc-sh, .vc-glare, .vc-foil';
export function setLight(vc, v) {
  const els = vc._lit || (vc._lit = vc.querySelectorAll(LIT)), last = vc._lv || (vc._lv = {});
  for (const k of KEYS) {
    if (v[k] == null) continue;
    const s = (+v[k]).toFixed(3); if (last[k] === s) continue; last[k] = s;
    for (const el of els) el.style.setProperty('--' + k, s);
  }
}

/**
 * @param {HTMLElement} host   element that receives the pointer (usually the card's stage)
 * @param {() => HTMLElement|null} getCard  the .vc to light; a function, because carousels change it
 * @param {object} [o]
 * @param {() => boolean} [o.paused]  return true while something else owns the pointer (a drag)
 * @param {number} [o.maxX] [o.maxY]  greatest tilt in degrees
 */
export function attachLight(host, getCard, { paused = () => false, maxX = 7, maxY = 10 } = {}) {
  let cur = { ...REST }, tgt = { ...REST }, raf = 0, last = 0, card = null, timer = 0, dead = false;
  const still = reducedMotion();
  const apply = () => { if (card?.isConnected) setLight(card, cur); };
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const k = 1 - Math.exp(-dt * 9); let far = 0;
    for (const key of KEYS) { const d = tgt[key] - cur[key]; cur[key] += d * k; far = Math.max(far, Math.abs(d) * (key[0] === 'r' ? 0.1 : 1)); }
    apply();
    raf = far > 0.002 && !dead ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  const bind = () => { const c = getCard(); if (c !== card) { if (card?.isConnected) setLight(card, REST); card = c; cur = { ...REST }; } return card; };
  const toRest = () => { tgt = { ...REST }; kick(); };

  const move = (e) => {
    if (still || paused() || !bind()) return;
    if (e.pointerType === 'touch' && !e.buttons && e.type !== 'pointerdown') return;
    const r = card.getBoundingClientRect(); if (!r.width) return;
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.15, 1.15), ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1.15, 1.15);
    clearTimeout(timer);
    tgt = { rx: -ny * maxX, ry: nx * maxY, lx: (nx + 1) / 2, ly: (ny + 1) / 2, lit: 1 };
    kick();
  };
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerdown', move);
  host.addEventListener('pointerleave', toRest);
  host.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') toRest(); });
  host.addEventListener('pointercancel', toRest);
  bind(); apply();

  return {
    /** One pass of light across the face: on arrival, and after a change the person made. */
    sweep() {
      if (still || !bind()) return;
      clearTimeout(timer);
      cur = { ...cur, lx: -0.25, lit: 1 }; tgt = { ...REST, lx: 1.2, lit: 1 }; kick();
      timer = setTimeout(toRest, 620);
    },
    rest: toRest,
    /** Let go of the card without touching it, because something else (a carousel) is about to light it. */
    release() { cancelAnimationFrame(raf); raf = 0; clearTimeout(timer); card = null; cur = { ...REST }; tgt = { ...REST }; },
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(timer); host.removeEventListener('pointermove', move); host.removeEventListener('pointerdown', move); host.removeEventListener('pointerleave', toRest); },
  };
}
