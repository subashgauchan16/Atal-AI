// Virtual card art, drawn for Resolute: ridgelines, dhaka weave, a fine-line mandala, fluid colour.
// Every face carries the Resolute wordmark, a neutral placeholder where a card network's mark would sit,
// and "Virtual". Every back shows placeholder details only: never a realistic card number.
import { esc } from '../lib/dom.js';

let uid = 0;
function ridge([a, b, c], k) {
  const row = (y, amp, seed) => { let d = `M0 ${y}`; for (let i = 0; i <= 40; i++) { const x = i * 10, h = Math.abs(Math.sin(i * 0.9 + seed) * amp + Math.sin(i * 0.37 + seed * 2) * amp * 0.6); d += ` L${x} ${(y - h).toFixed(1)}`; } return d + ` L400 252 L0 252Z`; };
  return `<defs><linearGradient id="rg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".7" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <rect width="400" height="252" fill="url(#rg${k})"/><circle cx="300" cy="78" r="26" fill="${a}" opacity=".55"/>
    <path d="${row(170, 46, 1)}" fill="${c}" opacity=".35"/><path d="${row(200, 34, 2.4)}" fill="${c}" opacity=".6"/><path d="${row(232, 22, 4.1)}" fill="${c}" opacity=".9"/>`;
}
function dhaka([a, b, c], k) {
  return `<defs><pattern id="dp${k}" width="40" height="28" patternUnits="userSpaceOnUse"><rect width="40" height="28" fill="${a}"/>
      <path d="M20 2L34 14L20 26L6 14Z" fill="${b}"/><path d="M20 8L27 14L20 20L13 14Z" fill="${a}"/><path d="M20 11L23 14L20 17L17 14Z" fill="${c}"/>
      <path d="M0 0L6 14L0 28ZM40 0L34 14L40 28Z" fill="${c}" opacity=".5"/></pattern>
      <linearGradient id="dg${k}" x1="0" x2="1"><stop offset="0" stop-color="${a}" stop-opacity=".95"/><stop offset=".55" stop-color="${a}" stop-opacity=".55"/><stop offset="1" stop-color="${a}" stop-opacity="0"/></linearGradient></defs>
    <rect width="400" height="252" fill="url(#dp${k})"/><rect width="400" height="252" fill="url(#dg${k})"/>
    <rect y="214" width="400" height="5" fill="${b}"/><rect y="222" width="400" height="2" fill="${c}"/>`;
}
function mandala([a, b, c], k) {
  let p = '';
  for (let r = 0; r < 4; r++) {
    const n = 12 + r * 6, R1 = 30 + r * 26, R2 = R1 + 22;
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, t2 = t + Math.PI / n; p += `M${(300 + R1 * Math.cos(t)).toFixed(1)} ${(126 + R1 * Math.sin(t)).toFixed(1)}Q${(300 + R2 * Math.cos(t + Math.PI / n / 2) * 1.08).toFixed(1)} ${(126 + R2 * Math.sin(t + Math.PI / n / 2) * 1.08).toFixed(1)} ${(300 + R1 * Math.cos(t2)).toFixed(1)} ${(126 + R1 * Math.sin(t2)).toFixed(1)}`; }
  }
  return `<rect width="400" height="252" fill="${a}"/><defs><radialGradient id="mg${k}" cx=".75" cy=".5" r=".6"><stop offset="0" stop-color="${b}" stop-opacity=".25"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="252" fill="url(#mg${k})"/><g fill="none" stroke="${b}" stroke-width=".9" opacity=".85"><path d="${p}"/>${[28, 56, 82, 108, 134].map((r) => `<circle cx="300" cy="126" r="${r}" stroke-opacity=".5"/>`).join('')}</g>
    <circle cx="300" cy="126" r="20" fill="${c}" opacity=".5"/>`;
}
function fluid([a, b, c], k) {
  return `<defs><radialGradient id="f1${k}" cx=".2" cy=".2" r=".7"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
      <radialGradient id="f2${k}" cx=".85" cy=".8" r=".75"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient></defs>
    <rect width="400" height="252" fill="${a}"/><rect width="400" height="252" fill="url(#f2${k})"/><rect width="400" height="252" fill="url(#f1${k})" opacity=".8"/>
    <path d="M-20 170C80 120 160 230 260 170S420 120 440 150V260H-20Z" fill="${a}" opacity=".35"/>`;
}
const ART = { ridge, dhaka, mandala, fluid };
const light = (d) => d.art === 'dhaka' && d.id === 'ivory' || d.id === 'ivorym' || d.id === 'glacier';

/** A card: front and back faces inside a flipper. */
export function cardHTML(d, { label = true } = {}) {
  const k = ++uid, ink = light(d) ? 'dark' : '';
  return `<div class="vc ${ink}" data-design="${esc(d.id)}" ${label ? `role="img" aria-label="${esc(d.name)} card design. Virtual demo card"` : 'aria-hidden="true"'}>
    <div class="vc-in">
      <div class="vc-f"><svg class="vc-art" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[d.art](d.c, k)}</svg>
        <span class="vc-wm"><img src="assets/brand/emblem-96.png" alt="" width="22" height="22">Resolute</span>
        <span class="vc-v">Virtual</span><span class="vc-net" aria-hidden="true"><i></i>network</span></div>
      <div class="vc-b"><span class="vc-strip" aria-hidden="true"></span><span class="vc-dm">Demo card, not a real payment card</span>
        <span class="vc-no num">•••• •••• •••• 0000</span><span class="vc-row"><span>MM/YY</span><span>CVV •••</span></span>
        <span class="vc-wm sm"><img src="assets/brand/emblem-96.png" alt="" width="16" height="16">Resolute</span></div>
    </div></div>`;
}
