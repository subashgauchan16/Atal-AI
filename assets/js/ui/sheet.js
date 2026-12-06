// Bottom sheet. On phones it springs up from the bottom edge and can be dragged down to close; on wider
// screens it opens as a centred card. Escape, the scrim and the close button all close it, focus stays
// inside while it is open and returns to whatever opened it.
import { esc, icon } from '../lib/dom.js';

let cur = null;

export function openSheet({ label, html, cls = '', onMount, onClose } = {}) {
  closeSheet(true);
  const back = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'shw';
  wrap.innerHTML = `<div class="shw-scrim" data-sh-close></div>
    <section class="shs ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">
      <div class="shs-grab" aria-hidden="true"><i></i></div>
      <button type="button" class="ib shs-x" data-sh-close aria-label="Close">${icon('x')}</button>
      <div class="shs-b">${html}</div>
    </section>`;
  document.body.appendChild(wrap);
  const box = wrap.querySelector('.shs');
  const me = { wrap, box, back, onClose };
  cur = me;
  document.documentElement.classList.add('sh-open');
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('in')));

  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-sh-close]')) closeSheet(); });
  // Escape closes even when focus has dropped to the page (a re-render can remove the focused control).
  me.esc = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSheet(); } };
  document.addEventListener('keydown', me.esc, true);
  wrap.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = [...box.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });

  // Drag the handle (or the top of the sheet) down to dismiss, as on a phone.
  const grab = box.querySelector('.shs-grab');
  let y0 = null, dy = 0;
  const down = (e) => { if (!matchMedia('(max-width: 759px)').matches) return; y0 = e.clientY; dy = 0; box.style.transition = 'none'; grab.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); box.style.transform = `translateY(${dy}px)`; };
  const up = () => { if (y0 == null) return; y0 = null; box.style.transition = ''; box.style.transform = ''; if (dy > 90) closeSheet(); };
  grab.addEventListener('pointerdown', down); grab.addEventListener('pointermove', move);
  grab.addEventListener('pointerup', up); grab.addEventListener('pointercancel', up);

  onMount?.(box.querySelector('.shs-b'), box);
  setTimeout(() => (box.querySelector('[data-sh-focus]') || box).focus({ preventScroll: true }), 30);
  return me;
}

export function closeSheet(now = false) {
  const me = cur;
  if (!me) return;
  cur = null;
  document.removeEventListener('keydown', me.esc, true);
  document.documentElement.classList.remove('sh-open');
  me.onClose?.();
  const gone = () => me.wrap.remove();
  if (now || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion')) gone();
  else { me.wrap.classList.remove('in'); me.wrap.classList.add('out'); setTimeout(gone, 340); }
  if (me.back && document.contains(me.back)) me.back.focus({ preventScroll: true });
}
export const sheetOpen = () => !!cur;
