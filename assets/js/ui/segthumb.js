// Sliding thumb for every segmented control (.seg). Views re-render their controls often, so the last
// position of each control is remembered by page and label, and a new thumb starts from there.
const last = new Map();
let queued = false;
const key = (seg) => (location.hash.split('-')[0] || '#home') + '|' + (seg.getAttribute('aria-label') || seg.dataset.ranges || seg.className);

function place(seg) {
  const on = seg.querySelector(':scope > [aria-selected="true"], :scope > [aria-checked="true"]');
  let th = seg.querySelector(':scope > .seg-thumb');
  if (!on || !seg.offsetParent) { if (th) th.style.opacity = '0'; return; }
  if (!th) {
    th = document.createElement('i'); th.className = 'seg-thumb'; th.setAttribute('aria-hidden', 'true');
    seg.prepend(th); seg.classList.add('has-thumb');
    const p = last.get(key(seg));
    if (p) { th.style.transition = 'none'; th.style.width = p.w + 'px'; th.style.transform = `translateX(${p.x}px)`; void th.offsetWidth; th.style.transition = ''; }
  }
  const x = on.offsetLeft, w = on.offsetWidth;
  th.style.opacity = '1'; th.style.width = w + 'px'; th.style.transform = `translateX(${x}px)`;
  th.style.top = on.offsetTop + 'px'; th.style.height = on.offsetHeight + 'px'; // also right when a control wraps
  last.set(key(seg), { x, w });
}
const all = () => { queued = false; document.querySelectorAll('.seg').forEach(place); };
const soon = () => { if (!queued) { queued = true; requestAnimationFrame(all); } };

export function initSegThumbs() {
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') { if (m.target.parentElement?.classList.contains('seg')) return soon(); continue; }
      for (const n of m.addedNodes) if (n.nodeType === 1 && (n.classList.contains('seg') || n.querySelector?.('.seg'))) return soon();
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-checked'] });
  window.addEventListener('resize', soon);
  soon();
}
