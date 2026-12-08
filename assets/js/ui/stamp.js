// Passport stamps, drawn in SVG: ink on paper, slightly worn and turned, like a real entry stamp.
// Shapes vary by place (a seeded choice), and each country has its own ink. Motifs are landscape
// only (hills, water, a horizon): no flags, emblems, crowns or religious symbols.
import { esc } from '../lib/dom.js';

const INK = { np: '#a3323d', uk: '#2b4a86', jp: '#b23a62', ch: '#9a3b2f', sig: '#9c7a33' };
let uid = 0;
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const stampDate = (iso) => { const d = iso ? new Date(iso + 'T12:00:00') : new Date(); return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}`; };

const MOTIF = {
  // hills and a far ridge
  np: (x, y, s) => `<path d="M${x - 22 * s} ${y + 6 * s} L${x - 10 * s} ${y - 8 * s} L${x - 3 * s} ${y - 1 * s} L${x + 6 * s} ${y - 13 * s} L${x + 22 * s} ${y + 6 * s}" fill="none" stroke-width="${2.2 * s}" stroke-linejoin="round"/><path d="M${x - 24 * s} ${y + 10 * s} H${x + 24 * s}" stroke-width="${1.6 * s}"/>`,
  // water under a low horizon
  uk: (x, y, s) => `<path d="M${x - 22 * s} ${y - 6 * s} H${x + 22 * s}" stroke-width="${1.6 * s}"/><path d="M${x - 22 * s} ${y + 2 * s} q${5.5 * s} ${-5 * s} ${11 * s} 0 t${11 * s} 0 t${11 * s} 0 t${11 * s} 0" fill="none" stroke-width="${2 * s}"/><path d="M${x - 22 * s} ${y + 9 * s} q${5.5 * s} ${-5 * s} ${11 * s} 0 t${11 * s} 0 t${11 * s} 0 t${11 * s} 0" fill="none" stroke-width="${2 * s}"/>`,
  sig: (x, y, s) => `<circle cx="${x}" cy="${y}" r="${9 * s}" fill="none" stroke-width="${2 * s}"/><circle cx="${x}" cy="${y}" r="${3 * s}"/>`,
};

/**
 * A stamp. place: a country id or city id; country: 'np' | 'uk' | 'sig'; name: the place; sub: a
 * second line (country, or "Signature"); date: ISO date; note: a short tag such as "Resident".
 */
export function stampSVG({ place = 'x', country = 'np', name = '', sub = '', date = '', note = '', size = 150, turn = null }) {
  const k = ++uid, h = hash(place), shape = h % 3, ink = INK[country] || INK.np;
  const rot = turn ?? ((h >> 3) % 21) - 10, motif = (MOTIF[country] || MOTIF.sig)(75, 72, 1);
  const N = esc(name.toUpperCase()), S = esc(sub.toUpperCase()), D = esc(stampDate(date)), T = esc(note.toUpperCase());
  const grain = `<filter id="sw${k}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${h % 97}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 1.55"/><feComposite in="SourceGraphic" operator="in"/></filter>`;
  let body;
  if (shape === 0) {
    body = `<circle cx="75" cy="75" r="68" fill="none" stroke-width="3.2"/><circle cx="75" cy="75" r="60" fill="none" stroke-width="1.2"/><circle cx="75" cy="75" r="40" fill="none" stroke-width="1.2"/>
      <path id="ta${k}" d="M75 75 m-50 0 a50 50 0 1 1 100 0" fill="none" stroke="none"/><path id="tb${k}" d="M75 75 m-52 0 a52 52 0 0 0 104 0" fill="none" stroke="none"/>
      <text font-size="12.5" font-weight="800" letter-spacing="2.2" text-anchor="middle"><textPath href="#ta${k}" startOffset="50%">${N}</textPath></text>
      <text font-size="9" font-weight="700" letter-spacing="2" text-anchor="middle" dy="9"><textPath href="#tb${k}" startOffset="50%">${S}</textPath></text>
      ${motif}<text x="75" y="98" font-size="8.5" font-weight="800" letter-spacing="1.2" text-anchor="middle">${D}</text>`;
  } else if (shape === 1) {
    body = `<rect x="8" y="22" width="134" height="106" rx="10" fill="none" stroke-width="3.2"/><rect x="15" y="29" width="120" height="92" rx="6" fill="none" stroke-width="1.1"/>
      <text x="75" y="48" font-size="13" font-weight="800" letter-spacing="2" text-anchor="middle">${N}</text>
      <text x="75" y="60" font-size="8.5" font-weight="700" letter-spacing="2" text-anchor="middle">${S}</text>
      <g transform="translate(0 6)">${motif}</g><text x="75" y="110" font-size="9" font-weight="800" letter-spacing="1.4" text-anchor="middle">${D}</text>`;
  } else {
    body = `<ellipse cx="75" cy="75" rx="70" ry="52" fill="none" stroke-width="3.2"/><ellipse cx="75" cy="75" rx="62" ry="45" fill="none" stroke-width="1.1"/>
      <text x="75" y="50" font-size="12.5" font-weight="800" letter-spacing="2" text-anchor="middle">${N}</text>
      <path d="M30 56 H120" stroke-width="1"/><g transform="translate(0 2)">${motif}</g>
      <text x="75" y="96" font-size="8.5" font-weight="700" letter-spacing="1.6" text-anchor="middle">${S}</text><text x="75" y="108" font-size="8.5" font-weight="800" letter-spacing="1.2" text-anchor="middle">${D}</text>`;
  }
  const tag = T ? `<g transform="translate(75 ${shape === 1 ? 140 : 140})"><rect x="-34" y="-9" width="68" height="15" rx="3" fill="none" stroke-width="1.4"/><text y="2" font-size="7.5" font-weight="800" letter-spacing="1.6" text-anchor="middle">${T}</text></g>` : '';
  return `<svg class="stamp" viewBox="0 0 150 152" width="${size}" height="${size}" role="img" aria-label="${esc(`${name} stamp, ${stampDate(date)}${note ? `, ${note}` : ''}`)}" style="--ink:${ink}">
    <defs>${grain}</defs>
    <g transform="rotate(${rot} 75 76)" filter="url(#sw${k})" fill="${ink}" stroke="${ink}" font-family="'Red Hat Display', system-ui, sans-serif" opacity=".9">${body}${tag}</g></svg>`;
}

/** A short tap of the phone's haptics where it has any: vibration on Android, the system switch tick on iOS. */
export function haptic() {
  try {
    if (navigator.vibrate) { navigator.vibrate(16); return; }
    const l = document.createElement('label'); l.setAttribute('aria-hidden', 'true');
    l.style.cssText = 'position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
    l.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    document.body.appendChild(l); l.click(); setTimeout(() => l.remove(), 60);
  } catch { /* no haptics here */ }
}
