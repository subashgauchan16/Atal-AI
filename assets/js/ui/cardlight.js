// Light and tilt for a card. One light sits up and to the left of the card. Moving a pointer over the
// card (or pressing and dragging on a touch screen) tilts it toward the pointer and brings the streak
// of light with it; when the pointer leaves, the card eases back to rest.
//
// PERFORMANCE RULE: everything that moves here is a transform or an opacity on an element that has
// its own layer, so the browser only has to recompose what it has already drawn. Nothing that moves
// makes the card repaint, and nothing is written to the card's root, because a custom property set
// there would make the browser restyle every element inside the card on every frame.
//   tilt     transform on .vc-tilt                 shadow   transform on .vc-sh
//   streak   transform + opacity on .vc-streak     foil     background-position, on a `live` card only
// Values ease toward their targets at a rate that is independent of the display's refresh rate.
// Reduced motion: the light stays at rest.
import { reducedMotion } from './spring.js';

export const REST = { rx: 0, ry: 0, lx: 0.28, ly: 0.16, lit: 0.55 };
const KEYS = ['rx', 'ry', 'lx', 'ly', 'lit'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BAND = 0.46; // the streak's width as a share of the card's (matches .vc-streak in cards.css)

function parts(vc) {
  return (vc._lp ||= { tilt: vc.querySelector('.vc-tilt'), sh: vc.querySelector('.vc-sh'), streaks: [...vc.querySelectorAll('.vc-streak')], foils: vc.classList.contains('live') ? [...vc.querySelectorAll('.vc-foil')] : [], t: '', s: '' });
}

/** Slide the streak to `lx` (0 at the left edge of the card, 1 at the right) at strength `lit`. */
export function setStreak(vc, lx, lit) {
  const p = parts(vc), s = `${(((lx - BAND / 2) / BAND) * 100).toFixed(1)}|${(0.3 + lit * 0.7).toFixed(2)}`;
  if (s === p.s) return; p.s = s;
  const [x, o] = s.split('|');
  for (const el of p.streaks) { el.style.transform = `translate3d(${x}%,0,0) skewX(-14deg)`; el.style.opacity = o; }
}

export function setLight(vc, v) {
  const p = parts(vc);
  if (v.rx != null && v.ry != null) {
    const flat = Math.abs(v.rx) < 0.01 && Math.abs(v.ry) < 0.01, t = flat ? '' : `${v.rx.toFixed(2)}|${v.ry.toFixed(2)}`;
    if (t !== p.t) {
      p.t = t;
      if (p.tilt) p.tilt.style.transform = flat ? '' : `rotateX(${v.rx.toFixed(2)}deg) rotateY(${v.ry.toFixed(2)}deg)`;
      if (p.sh) p.sh.style.transform = flat ? '' : `translate3d(${(-v.ry * 1.4).toFixed(1)}px,${(v.rx * 1.2).toFixed(1)}px,0)`;
    }
  }
  if (v.lx != null) {
    setStreak(vc, v.lx, v.lit ?? REST.lit);
    for (const el of p.foils) el.style.backgroundPosition = `${(v.lx * 100).toFixed(1)}% ${((v.ly ?? REST.ly) * 100).toFixed(1)}%`;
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
    if (far <= 0.002) cur = { ...tgt };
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
  bind();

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
