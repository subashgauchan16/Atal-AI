// Settings choices drawn as Originkit's Charcoal Shuttle: a pane of gold-tinted glass glides under
// the chosen label. The plain segmented control stays in the page underneath, invisible but holding
// its place, and remains the thing that saves the setting: a choice in the shuttle presses the
// matching plain button once the glide has finished. If the component cannot load, the plain
// control simply stays visible.
import { mountOk, OK_FONT } from './originkit.js';

const COLORS = {
  track: '#14120e', edge: 'rgba(243, 231, 207, 0.12)', glass: 'rgba(205, 174, 116, 0.30)',
  solid: '#3a3326', muted: '#9a9080', dots: 'rgba(243, 231, 207, 0.10)',
};
const GLIDE_MS = 260;
const HOST_H = 40;

export function enhanceSegs(root) {
  root.querySelectorAll('.seg[role="radiogroup"]:not([data-ok])').forEach((seg) => {
    const btns = [...seg.querySelectorAll('button[role="radio"]')];
    // Choices with a disabled ("coming soon") option keep the plain control, which can say so.
    if (btns.length < 2 || btns.length > 4 || btns.some((b) => b.disabled)) return;
    const w = seg.offsetWidth, h = seg.offsetHeight; if (!w) return;
    seg.dataset.ok = '1';
    const box = document.createElement('span'); box.className = 'ok-seg-w';
    seg.before(box); box.append(seg);
    const host = document.createElement('div'); host.className = 'ok-seg';
    host.setAttribute('role', 'group'); host.setAttribute('aria-label', seg.getAttribute('aria-label') || '');
    host.style.cssText = `left:-16px;top:${((h - HOST_H) / 2).toFixed(1)}px;width:${w + 32}px;height:${HOST_H}px`;
    box.append(host);
    seg.style.visibility = 'hidden';
    const sel = btns.findIndex((b) => b.getAttribute('aria-checked') === 'true');
    mountOk('shuttle', host, {
      items: btns.map((b) => b.textContent.trim()), selected: sel + 1 || 1,
      // scale sets the size inside the 40 px frame: about 12.5 px labels on a 34 px track, like the plain control
      scale: 288, background: 'transparent', textColor: '#F3E7CF', radius: 5,
      font: { fontFamily: OK_FONT, fontWeight: 600 }, colors: COLORS, advanced: { trackHeight: 24, padding: 7 },
      onChange: (i) => setTimeout(() => { if (btns[i].isConnected) btns[i].click(); }, GLIDE_MS),
    }).then((hd) => {
      if (!hd) { seg.style.visibility = ''; host.remove(); return; }
      // The shuttle draws its track centred in its frame; line its left edge up with where the plain
      // control's was, so it sits in the same column as the controls around it.
      // On a wide screen the controls sit at the right of their column, so there the right edges line up.
      const align = () => {
        const t = host.querySelector('svg'); if (!t) return;
        const tr = t.getBoundingClientRect(), br = box.getBoundingClientRect(), row = (box.closest('.st-row') || box.parentElement).getBoundingClientRect();
        const right = br.left + br.right > row.left + row.right;
        const dx = right ? tr.right - br.right : tr.left - br.left;
        if (Math.abs(dx) > 0.5) host.style.left = `${(parseFloat(host.style.left) - dx).toFixed(1)}px`;
      };
      requestAnimationFrame(() => requestAnimationFrame(align)); document.fonts?.ready.then(align);
    });
  });
}
