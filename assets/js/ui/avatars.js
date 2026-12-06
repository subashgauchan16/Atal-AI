// RQ model avatars. Each model is a small character: a rounded head with a fluid colour field, a dark
// visor with two box eyes, its initial on the forehead, a status-light "mouth" with one light per tier,
// and a Dhaka-pattern ring (from Nepal's dhaka cloth) turning slowly around it.
// Expressions follow real app state where they appear in use: idle, listening (voice), thinking (working
// out the answer), writing (text streaming), done. "reasoning" and "summarising" are shown only as
// demos in the model picker, because the scripted preview does neither.
import { esc } from '../lib/dom.js';

export const LOOK = {
  gyan:   { c1: '#e9cf98', c2: '#8a6a35', eye: '#fff4da', letter: 'G' },
  jyoti:  { c1: '#f2b45a', c2: '#b4482a', eye: '#fff1d6', letter: 'J' },
  tarka:  { c1: '#9aa6ea', c2: '#2f3a7a', eye: '#eef0ff', letter: 'T' },
  pragya: { c1: '#74c8b2', c2: '#175a4b', eye: '#e8fff8', letter: 'P' },
  bodhi:  { c1: '#c9a9f5', c2: '#a37a3c', eye: '#fbf3ff', letter: 'B' },
  resolute: { c1: '#d9b46a', c2: '#4a3718', eye: '#fff4da', letter: 'R' },
};
const TIER = { gyan: 1, jyoti: 2, tarka: 3, pragya: 4, bodhi: 5, resolute: 3 };
export const STATES = ['idle', 'listening', 'thinking', 'reasoning', 'writing', 'summarising', 'done'];
let n = 0;

// Dhaka ring: small triangles alternating in and out, like the border of a dhaka topi.
const ring = (() => { const t = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, b = a + Math.PI / 28, r1 = 55, r2 = i % 2 ? 59 : 51;
  t.push(`M${(60 + r1 * Math.cos(a)).toFixed(1)} ${(60 + r1 * Math.sin(a)).toFixed(1)}L${(60 + r2 * Math.cos(a + Math.PI / 56)).toFixed(1)} ${(60 + r2 * Math.sin(a + Math.PI / 56)).toFixed(1)}L${(60 + r1 * Math.cos(b)).toFixed(1)} ${(60 + r1 * Math.sin(b)).toFixed(1)}`); }
  return t.join(''); })();

/** Avatar markup. size in px; state one of STATES. */
export function avatarHTML(id, { size = 40, state = 'idle', label = '' } = {}) {
  const L = LOOK[id] || LOOK.resolute, k = ++n, tier = TIER[id] || 3;
  const leds = Array.from({ length: 5 }, (_, i) => `<rect class="rqa-led${i < tier ? ' on' : ''}" x="${44 + i * 7}" y="86" width="4.6" height="4.6" rx="1.4" style="--i:${i}"/>`).join('');
  return `<span class="rqa rqa-${esc(id)}${size < 30 ? ' rqa-xs' : ''}" data-state="${state}" style="--s:${size}px;--c1:${L.c1};--c2:${L.c2};--eye:${L.eye}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}>
    <svg viewBox="0 0 120 120"><defs><clipPath id="avc${k}"><rect x="15" y="15" width="90" height="90" rx="30"/></clipPath><filter id="avf${k}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>
      <path class="rqa-ring" d="${ring}"/>
      <rect class="rqa-head" x="15" y="15" width="90" height="90" rx="30"/>
      <g clip-path="url(#avc${k})"><g filter="url(#avf${k})"><circle class="rqa-b1" cx="38" cy="36" r="34"/><circle class="rqa-b2" cx="88" cy="84" r="32"/><circle class="rqa-b3" cx="84" cy="30" r="18"/></g></g>
      <rect class="rqa-rim" x="15.5" y="15.5" width="89" height="89" rx="29.5"/>
      <text class="rqa-letter" x="60" y="35" text-anchor="middle">${L.letter}</text>
      <rect class="rqa-visor" x="27" y="43" width="66" height="34" rx="13"/>
      <g class="rqa-eyes"><rect class="rqa-eye" x="39" y="51" width="13" height="17" rx="4"/><rect class="rqa-eye" x="68" y="51" width="13" height="17" rx="4"/>
        <path class="rqa-happy" d="M39 63q6.5-9 13 0M68 63q6.5-9 13 0"/></g>
      <g class="rqa-leds">${leds}</g>
    </svg></span>`;
}
export function setAvatarState(el, state) { (el?.classList?.contains('rqa') ? el : el?.querySelector?.('.rqa'))?.setAttribute('data-state', state); }
