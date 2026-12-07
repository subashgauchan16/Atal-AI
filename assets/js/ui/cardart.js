// The Resolute card, built as a physical object in layers rather than a picture:
//
//   shadow   a soft ground shadow that slides opposite the tilt
//   art      the collection artwork, and nothing else: no chip, logo, text, border or card shape
//   grain    a restrained print grain, so flat colour reads as a surface
//   fx       the furniture, drawn as real elements: wordmark, chip, contactless mark, cardholder
//            label, and the lock badge on a locked design
//   foil     holographic foil, cut to the seal, that shifts with the light
//   glare    the soft pool of light, painted once; and the streak, a narrow band of its own that
//            ui/cardlight.js slides across the face
//   frost    ice that creeps in from the edges when the card is frozen
//   edge     the lit edge of the card's thickness, and a fine gold rim on the three collections
//
// The furniture is one SVG on the card's own 400 × 252 grid, so every part keeps its place and
// proportion at any size, from the hero card to a thumbnail.
//
// COLLECTIONS  (services/rewards.js lists the designs; this file draws them)
//   Mandala   fine gold linework on matte black or charcoal, the Resolute emblem at its centre.
//             Geometry only: petals, rings, beads. No script, syllables or religious symbols.
//   Himal     Sagarmatha at four hours of the day. A flat plate (assets/cards/himal-*.webp); swap the file
//             to change the picture. No mandala, flags or buildings.
//   Dhaka     a woven band in the manner of dhaka cloth, stitch by stitch, on a linen ground.
//   Monsoon   fluid colour (unchanged).
//
// THE REVERSE  follows a real card's back: signature strip, security code, seal, number, valid-thru,
//   small brand mark bottom right. It is the same on every design; only the material's tint changes.
//
// Honesty rules, unchanged: no payment-network mark, no magnetic stripe or regulatory mark, and the
// reverse carries placeholders only ("DEMO 0000 …" when shown), never something that could be
// mistaken for a card number.
import { esc } from '../lib/dom.js';
import { displayName, isGuest } from '../services/account.js';
import { reducedMotion } from './spring.js';

let uid = 0;
const n1 = (v) => v.toFixed(1), n2 = (v) => v.toFixed(2);
const EMBLEM = 'assets/brand/emblem-96.png'; // the project's own logo asset, never redrawn

// ── The seal ───────────────────────────────────────────────────────────
// A small roundel in the brand mandala's geometry: bezel, eight petals, eight inner petals, tick ring.
function roundelPath(cx, cy, R) {
  const pt = (r, t) => `${n2(cx + r * Math.cos(t))} ${n2(cy + r * Math.sin(t))}`;
  const ring = (r) => `M${n2(cx - r)} ${cy}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0`;
  let d = ring(R) + ring(R * 0.8) + ring(R * 0.2);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 - Math.PI / 2, w = Math.PI / 9;
    d += `M${pt(R * 0.24, t)}Q${pt(R * 0.56, t - w)} ${pt(R * 0.75, t)}Q${pt(R * 0.56, t + w)} ${pt(R * 0.24, t)}`;
    const u = t + Math.PI / 8, v = Math.PI / 14;
    d += `M${pt(R * 0.24, u)}Q${pt(R * 0.4, u - v)} ${pt(R * 0.5, u)}Q${pt(R * 0.4, u + v)} ${pt(R * 0.24, u)}`;
  }
  for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; d += `M${pt(R * 0.85, t)}L${pt(R * 0.95, t)}`; }
  return d;
}
const SEAL_F = { cx: 352, cy: 204, R: 24 }, SEAL_B = { cx: 348, cy: 86, R: 25 };
const PATH_F = roundelPath(SEAL_F.cx, SEAL_F.cy, SEAL_F.R), PATH_B = roundelPath(SEAL_B.cx, SEAL_B.cy, SEAL_B.R);
// The seal's foil. On most cards it is simply a gradient stroke, drawn once with the rest of the
// furniture. Only a `live` card (the one on the card screen) gets the CSS-masked foil that shifts with
// the light, because a mask costs a layer and there is no point paying that for a card that is one of many.
const seal = (path, { cx, cy, R }, k, live) => `<circle class="vc-seal" cx="${cx}" cy="${cy}" r="${R + 5}"/>
  <path class="vc-em sh" d="${path}" transform="translate(.7 .8)"/><path class="vc-em hi" d="${path}" transform="translate(-.6 -.7)"/><path class="vc-em" d="${path}"/>
  ${live ? '' : `<linearGradient id="fo${k}${cy}" x1="${cx - R}" y1="${cy - R}" x2="${cx + R}" y2="${cy + R}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6e6b8"/><stop offset=".3" stop-color="#a5e3d3"/><stop offset=".55" stop-color="#f3c6da"/><stop offset=".8" stop-color="#adc7f4"/><stop offset="1" stop-color="#f6e6b8"/></linearGradient><path class="vc-em foil" d="${path}" stroke="url(#fo${k}${cy})"/>`}`;
// The gold rim, as a stroked outline in the furniture layer (a masked CSS border would cost a layer per face).
const RIM = (k) => `<linearGradient id="rm${k}" x1="0" y1="0" x2="400" y2="252" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6e7bd"/><stop offset=".22" stop-color="#c9a55c"/><stop offset=".48" stop-color="#7d6230"/><stop offset=".72" stop-color="#d9bd7c"/><stop offset=".88" stop-color="#f0dfb0"/><stop offset="1" stop-color="#a88848"/></linearGradient>
  <rect class="vc-rim" x=".65" y=".65" width="398.7" height="250.7" rx="17" stroke="url(#rm${k})"/>`;

// ── The mandala: geometry only ─────────────────────────────────────────
// Drawn once, about its own centre, and shared by every Mandala card through <use>. Rings of lotus
// petals alternate with bezels, bead rings and a toothed band. Strokes inherit their paint, so each
// design brings its own metal.
function mandalaGeometry() {
  const P = (r, a) => `${n2(r * Math.sin(a))} ${n2(-r * Math.cos(a))}`;
  const defs = [], out = [];
  const ring = (r, w, o = 1) => out.push(`<circle r="${r}" stroke-width="${w}"${o < 1 ? ` opacity="${o}"` : ''}/>`);
  const beads = (r, n, w) => out.push(`<circle r="${r}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0 ${n2((2 * Math.PI * r) / n)}"/>`);
  const petals = (id, n, r1, r2, sw, turn = 0) => {
    const w = (Math.PI / n) * 0.94, h = r2 - r1;
    const leaf = (a, b, k) => `M${P(a, -w * k)}Q${P(a + (b - a) * 0.66, -w * k * 1.12)} ${P(b, 0)}Q${P(a + (b - a) * 0.66, w * k * 1.12)} ${P(a, w * k)}`;
    defs.push(`<path id="vcm${id}" d="${leaf(r1, r2, 1)}${leaf(r1 + h * 0.2, r2 - h * 0.2, 0.56)}M${P(r1 + h * 0.3, 0)}L${P(r2 - h * 0.42, 0)}" stroke-width="${sw}"/>`);
    out.push(`<g>${Array.from({ length: n }, (_, i) => `<use href="#vcm${id}" transform="rotate(${n2((i / n) * 360 + turn)})"/>`).join('')}</g>`);
  };
  const teeth = (r1, r2, n, sw) => { let d = ''; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, s = (Math.PI * 2) / n; d += `${i ? 'L' : 'M'}${P(r1, a)}L${P(r2, a + s / 2)}`; } out.push(`<path d="${d}Z" stroke-width="${sw}" stroke-linejoin="round"/>`); };
  const scallops = (r, rr, n, sw) => { let d = `M${P(r, 0)}`; for (let i = 1; i <= n; i++) d += `A${rr} ${rr} 0 0 1 ${P(r, (i / n) * Math.PI * 2)}`; out.push(`<path d="${d}" stroke-width="${sw}"/>`); };

  ring(21, 1.1); ring(24.5, 0.5, 0.8);
  petals(1, 12, 25.5, 41, 0.7);
  ring(43, 0.6); beads(46.6, 40, 1.5); ring(50.2, 1);
  petals(2, 16, 51.5, 80, 0.8, 11.25);
  ring(82, 0.5, 0.8); ring(85.2, 1.1);
  teeth(86.6, 95.4, 44, 0.6); ring(96.8, 0.5, 0.8);
  petals(3, 24, 98.2, 131, 0.8);
  ring(133.4, 1.1); beads(137.6, 104, 1.5); ring(141.6, 0.5, 0.8);
  petals(4, 32, 143, 179, 0.85, 5.625);
  ring(181.6, 1); scallops(183, 5.6, 72, 0.6); ring(195, 0.5, 0.7);
  return `${defs.join('')}<g id="vc-mandala" fill="none" stroke-linecap="round">${out.join('')}</g>`;
}

// ── Dhaka: the weave, stitch by stitch ─────────────────────────────────
// A dhaka band is counted thread: stepped diamonds built from single stitches. Each stitch here is
// its own small mark, so the band reads as cloth rather than as a printed pattern.
function dhakaPatterns(d) {
  const [ground, gold, dark, bright] = d.c, S = 3, G = 28; // stitch pitch, stitches per repeat (84 units: three diamonds down the card)
  let main = '';
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const m = Math.abs(i - 13.5) + Math.abs(j - 13.5); // distance from the diamond's centre, counted in stitches
    const col = m < 2 ? gold : m < 4 ? dark : m < 6 ? bright : m < 8 ? gold : m < 10 ? dark : m < 11 ? bright : m < 13 ? gold : m >= 14 && m < 15 ? dark : m >= 26 ? gold : m >= 24 && (i + j) % 2 === 0 ? bright : null;
    if (col) main += `<rect x="${n1(i * S + 0.35)}" y="${n1(j * S + 0.35)}" width="${S - 0.7}" height="${S - 0.7}" rx=".5" fill="${col}"/>`;
  }
  let side = '';
  for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) {
    const m = Math.abs(i - 2) + Math.abs(j - 3);
    const col = m === 0 ? gold : m === 1 ? bright : m === 2 ? gold : null;
    if (col) side += `<rect x="${n1(i * S + 0.35)}" y="${n1(j * S + 0.35)}" width="${S - 0.7}" height="${S - 0.7}" rx=".5" fill="${col}"/>`;
  }
  return `<pattern id="vc-dk-${d.id}" width="${G * S}" height="${G * S}" patternUnits="userSpaceOnUse"><rect width="${G * S}" height="${G * S}" fill="${ground}"/><rect width="${G * S}" height="${G * S}" fill="#000" opacity=".28"/>${main}</pattern>
    <pattern id="vc-dn-${d.id}" width="${5 * S}" height="${7 * S}" patternUnits="userSpaceOnUse"><rect width="${5 * S}" height="${7 * S}" fill="#000" opacity=".34"/>${side}</pattern>`;
}

// Shared definitions live in one hidden SVG. It has a size of zero rather than display:none, because
// some browsers will not paint from definitions inside an undisplayed SVG.
function sprite() {
  let s = document.getElementById('vc-sprite');
  if (!s) {
    s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.id = 'vc-sprite'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.setAttribute('aria-hidden', 'true'); s.style.cssText = 'position:absolute;overflow:hidden';
    s.innerHTML = `<defs>${mandalaGeometry()}
      <pattern id="vc-linen" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5h3" stroke="#fff" stroke-width=".55" opacity=".1"/><path d="M.5 0v3" stroke="#000" stroke-width=".55" opacity=".16"/><path d="M2 0v3" stroke="#fff" stroke-width=".3" opacity=".05"/></pattern></defs>`;
    document.body.appendChild(s);
  }
  return s.firstElementChild;
}
function ensureDhaka(d) { if (!document.getElementById(`vc-dk-${d.id}`)) sprite().insertAdjacentHTML('beforeend', dhakaPatterns(d)); }

// The foil layers are cut to the seal with a CSS mask, built once from the same paths as the seal.
(function install() {
  if (typeof document === 'undefined' || document.getElementById('vc-masks')) return;
  const uri = (d) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 252"><path d="${d}" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round"/></svg>`)}")`;
  const st = document.createElement('style'); st.id = 'vc-masks';
  st.textContent = `.vc-foil.f{-webkit-mask-image:${uri(PATH_F)};mask-image:${uri(PATH_F)}}.vc-foil.b{-webkit-mask-image:${uri(PATH_B)};mask-image:${uri(PATH_B)}}`;
  document.head.appendChild(st);
  sprite();
})();

// ── Artwork ────────────────────────────────────────────────────────────
function mandala([base, metal, deep], k) {
  const cx = 368, cy = 126;
  return `<defs>
      <linearGradient id="mg${k}" x1="170" y1="0" x2="400" y2="252" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${deep}"/><stop offset=".3" stop-color="${metal}"/><stop offset=".52" stop-color="${deep}"/><stop offset=".74" stop-color="${metal}"/><stop offset="1" stop-color="${deep}"/></linearGradient>
      <radialGradient id="ml${k}" cx="${cx}" cy="${cy}" r="230" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${metal}" stop-opacity=".13"/><stop offset=".55" stop-color="${metal}" stop-opacity=".035"/><stop offset="1" stop-color="${metal}" stop-opacity="0"/></radialGradient>
      <linearGradient id="mf${k}" x1="150" x2="262" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="${base}" stop-opacity="0"/></linearGradient>
      <linearGradient id="mv${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
    </defs>
    <rect width="400" height="252" fill="${base}"/><rect width="400" height="252" fill="url(#ml${k})"/>
    <use href="#vc-mandala" x="${cx}" y="${cy}" stroke="url(#mg${k})"/>
    <rect width="270" height="252" fill="url(#mf${k})"/><rect width="150" height="252" fill="${base}"/>
    <circle cx="${cx}" cy="${cy}" r="19.5" fill="${base}"/><image href="${EMBLEM}" x="${cx - 14}" y="${cy - 14}" width="28" height="28"/>
    <rect width="400" height="252" fill="url(#mv${k})"/>`;
}

function plate(c, k, d) {
  // the gradient underneath is what shows if the plate has not loaded yet
  return `<defs><linearGradient id="pg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[2]}"/><stop offset="1" stop-color="${c[0]}"/></linearGradient></defs>
    <rect width="400" height="252" fill="url(#pg${k})"/><image href="${esc(d.src)}" width="400" height="252" preserveAspectRatio="xMidYMid slice"/>`;
}

function dhaka([ground, gold, dark], k, d) {
  ensureDhaka(d);
  // the band, left to right: selvedge lines, a narrow stitched border, the main column of diamonds, and the same again mirrored
  const x0 = 246, line = (x, w, col, o = 1) => `<rect x="${x}" width="${w}" height="252" fill="${col}" opacity="${o}"/>`;
  return `<defs>
      <linearGradient id="dg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".03"/><stop offset=".4" stop-color="#000" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
      <linearGradient id="df${k}" x1="${x0 - 46}" x2="${x0}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
    </defs>
    <rect width="400" height="252" fill="${ground}"/><rect width="${x0}" height="252" fill="url(#df${k})"/>
    <rect x="${x0}" width="${400 - x0}" height="252" fill="${ground}"/><rect x="${x0}" width="${400 - x0}" height="252" fill="#000" opacity=".28"/>
    ${line(x0, 1.4, gold, 0.9)}${line(x0 + 3.2, 0.8, dark)}${line(x0 + 5.4, 0.8, gold, 0.55)}
    <g transform="translate(${x0 + 9} 0)"><rect width="15" height="252" fill="url(#vc-dn-${d.id})"/></g>
    ${line(x0 + 27, 0.8, gold, 0.55)}${line(x0 + 29.4, 1.4, gold, 0.9)}
    <g transform="translate(${x0 + 34} 0)"><rect width="84" height="252" fill="url(#vc-dk-${d.id})"/></g>
    ${line(x0 + 121.2, 1.4, gold, 0.9)}${line(x0 + 124.4, 0.8, gold, 0.55)}
    <g transform="translate(${x0 + 128} 0)"><rect width="15" height="252" fill="url(#vc-dn-${d.id})"/></g>
    ${line(x0 + 146, 0.8, gold, 0.55)}${line(x0 + 148.4, 0.8, dark)}${line(x0 + 151.6, 1.4, gold, 0.9)}
    <rect width="400" height="252" fill="url(#vc-linen)"/><rect width="400" height="252" fill="url(#dg${k})"/>`;
}

function fluid([a, b, c], k) {
  const wave = (y) => `M-20 ${y}C70 ${y - 46} 150 ${y + 54} 250 ${y - 4}S410 ${y - 44} 440 ${y - 18}`;
  return `<defs><radialGradient id="f1${k}" cx=".16" cy=".1" r=".75"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
      <radialGradient id="f2${k}" cx=".9" cy=".85" r=".8"><stop offset="0" stop-color="${b}"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>
      <linearGradient id="f3${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}" stop-opacity="0"/><stop offset="1" stop-color="${a}" stop-opacity=".7"/></linearGradient></defs>
    <rect width="400" height="252" fill="${a}"/><rect width="400" height="252" fill="url(#f2${k})"/><rect width="400" height="252" fill="url(#f1${k})" opacity=".72"/>
    <path d="${wave(150)}V260H-20Z" fill="${a}" opacity=".3"/><path d="${wave(188)}V260H-20Z" fill="${b}" opacity=".2"/><path d="${wave(222)}V260H-20Z" fill="url(#f3${k})"/>
    <g fill="none" stroke="${c}" stroke-width=".8">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="${wave(118 + i * 9)}" opacity="${(0.26 - i * 0.035).toFixed(2)}"/>`).join('')}</g>`;
}
const ART = { mandala, plate, dhaka, fluid };
/** The three collections share gold ink, a gold rim and a matte finish; their artwork is the ornament, so the front carries no seal. */
const premium = (d) => d.art !== 'fluid';

// ── Furniture ──────────────────────────────────────────────────────────
const holder = () => { const n = isGuest() ? '' : displayName(); return (n || 'Card holder').slice(0, 24); };

// The lock belongs to the card's own face. It is part of the furniture, so whatever the card does
// (travels round the carousel, tilts, turns over, dims, freezes, flies between screens) the lock does too.
const LOCK = `<g class="vc-lock" transform="translate(370 30)"><circle r="13.5"/><g transform="scale(.62) translate(-12 -12.6)"><rect x="5.5" y="11" width="13" height="9.5" rx="2"/><path d="M8.4 11V7.9a3.6 3.6 0 0 1 7.2 0V11"/></g></g>`;

function front(k, d, live) {
  const name = esc(holder().toUpperCase());
  return `<defs><linearGradient id="cg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4e2b0"/><stop offset=".38" stop-color="#c9a55c"/><stop offset=".62" stop-color="#9a7a3c"/><stop offset="1" stop-color="#e6cd92"/></linearGradient>
      <linearGradient id="ch${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <rect class="vc-tile" x="26.6" y="21.6" width="25.8" height="25.8" rx="6.4"/><image href="${EMBLEM}" x="26" y="21" width="27" height="27"/><text class="vc-t-wm" x="60" y="41">Resolute</text>
    <g class="vc-chip" transform="translate(28 96)">
      <rect x=".6" y="1.4" width="50" height="38" rx="7.5" fill="#000" opacity=".28"/>
      <rect width="50" height="38" rx="7.5" fill="url(#cg${k})"/><rect width="50" height="38" rx="7.5" fill="url(#ch${k})"/>
      <path d="M0 13h16.5M0 25h16.5M33.5 13H50M33.5 25H50M25 0v10.5M25 27.5V38" fill="none" stroke="#5d4718" stroke-width=".9" opacity=".7"/>
      <rect x="16.5" y="10.5" width="17" height="17" rx="3.5" fill="none" stroke="#5d4718" stroke-width=".9" opacity=".7"/>
      <rect x=".5" y=".5" width="49" height="37" rx="7" fill="none" stroke="#fff" stroke-width=".7" opacity=".38"/></g>
    <g class="vc-nfc" transform="translate(94 115)" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M0-5.5a8.5 8.5 0 0 1 0 11M7-10.5a15.5 15.5 0 0 1 0 21M14-15.5a22.5 22.5 0 0 1 0 31"/></g>
    <text class="vc-t-k" x="28" y="205">VIRTUAL</text>
    <text class="vc-t-n sh" x="28.7" y="228.8">${name}</text><text class="vc-t-n hi" x="27.5" y="227.4">${name}</text><text class="vc-t-n" x="28" y="228">${name}</text>
    ${premium(d) ? RIM(k + 'f') : seal(PATH_F, SEAL_F, k, live)}${LOCK}`;
}

export const MASKED = { no: '•••• •••• •••• 0000', exp: '••/••', cvc: '•••' };
export const SHOWN = { no: 'DEMO 0000 0000 0000', exp: '00/00', cvc: '000' };

// The reverse, laid out as a real card's back. Positions follow the reference on the 400 × 252 grid:
// signature strip and security code across the upper left, seal upper right, number and valid-thru
// beneath, the disclaimer along the lower edge and the brand mark small in the bottom-right corner.
function back(d, k, live) {
  const tint = d.c[0], cloth = d.art === 'dhaka';
  return `<defs>
      <linearGradient id="bk${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f1d1a"/><stop offset=".55" stop-color="#131210"/><stop offset="1" stop-color="#0b0a09"/></linearGradient>
      <radialGradient id="bl${k}" cx=".2" cy="0" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".055"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="bg${k}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eee8db"/><stop offset=".5" stop-color="#d9d1c0"/><stop offset="1" stop-color="#e6dfd0"/></linearGradient>
      <pattern id="bp${k}" width="4.5" height="4.5" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 0v4.5" stroke="#a89c82" stroke-width=".6" opacity=".4"/></pattern></defs>
    <rect width="400" height="252" fill="url(#bk${k})"/><rect width="400" height="252" fill="${tint}" opacity="${cloth ? 0.4 : 0.3}"/>
    ${cloth ? '<rect width="400" height="252" fill="url(#vc-linen)" opacity=".8"/>' : ''}<rect width="400" height="252" fill="url(#bl${k})"/>
    <rect x="22.6" y="68" width="182" height="40" rx="3" fill="#000" opacity=".35"/>
    <rect x="22" y="67" width="182" height="40" rx="3" fill="url(#bg${k})"/><rect x="22" y="67" width="182" height="40" rx="3" fill="url(#bp${k})"/>
    <text class="vc-t-sig" x="35" y="94.5">${esc(holder())}</text>
    <rect x="211.6" y="68" width="61" height="40" rx="3" fill="#000" opacity=".35"/><rect x="211" y="67" width="61" height="40" rx="3" fill="#f3efe6"/>
    <text class="vc-t-cvc" data-f="cvc" x="241.5" y="92.5" text-anchor="middle">${MASKED.cvc}</text>
    <text class="vc-t-micro" x="23" y="121">AUTHORISED SIGNATURE</text><text class="vc-t-micro" x="212" y="121">SECURITY CODE</text>
    ${seal(PATH_B, SEAL_B, k, live)}
    <text class="vc-t-no" data-f="no" x="23" y="158">${MASKED.no}</text>
    <text class="vc-t-micro" x="23" y="189">VALID THRU</text><text class="vc-t-exp" data-f="exp" x="76" y="190.2">${MASKED.exp}</text>
    <text class="vc-t-demo" x="23" y="229">Demonstration card · not a payment card</text>
    <rect class="vc-tile" x="289.5" y="212.5" width="20" height="20" rx="5"/><image href="${EMBLEM}" x="289" y="212" width="21" height="21"/><text class="vc-t-wm sm" x="316" y="228">Resolute</text>
    ${premium(d) ? RIM(k + 'b') : ''}${LOCK}`;
}

const FROST = `<span class="vc-frost" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8"/><path d="m9.5 4.5 2.5 2 2.5-2M9.5 19.5l2.5-2 2.5 2M4.3 10.6l3-.9-.6-3.1M19.7 13.4l-3 .9.6 3.1M19.7 10.6l-3-.9.6-3.1M4.3 13.4l3 .9-.6 3.1"/></svg></span>`;

/**
 * A card: shadow, then front and back faces inside a tilt layer and a flipper.
 *
 * A card costs what it can do. The options decide which layers exist, so a card that is one of many
 * carries nothing it will never use:
 *   default   both faces, grain, a streak on the front that the carousel can slide
 *   live      the card on the card screen: also frost, a streak on the back, and foil that follows the light
 *   lite      a thumbnail: the front only, flat, with its light painted in place
 *
 * @param {object} d  a design from services/rewards.js
 * @param {object} [o]
 * @param {boolean} [o.label]  give the card an accessible name (false when a wrapper already names it)
 * @param {boolean} [o.lite]   thumbnail (see above)
 * @param {boolean} [o.live]   the interactive card (see above)
 * @param {boolean} [o.frozen] start frozen (adds the frost layer)
 * @param {boolean} [o.locked] show the lock badge (the design's collection has not been unlocked)
 */
export function cardHTML(d, { label = true, lite = false, live = false, frozen = false, locked = false } = {}) {
  const k = ++uid, pm = premium(d), frost = live || frozen ? FROST : '';
  const cls = ['vc', d.light && 'dark', pm && 'gold rim matte', lite && 'lite', live && 'live', frozen && 'frozen', locked && 'locked'].filter(Boolean).join(' ');
  return `<div class="${cls}" data-design="${esc(d.id)}" data-art="${esc(d.art)}" ${label ? `role="img" aria-label="${esc(d.name)} card design. Demonstration card${frozen ? ', frozen' : ''}"` : 'aria-hidden="true"'}>
    ${lite ? '' : '<span class="vc-sh" aria-hidden="true"></span>'}
    <div class="vc-tilt"><div class="vc-in">
      <div class="vc-f">
        <svg class="vc-art" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[d.art](d.c, k, d)}</svg>
        ${lite ? '' : '<span class="vc-grain"></span>'}
        <svg class="vc-fx" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${front(k, d, live)}</svg>
        ${live && !pm ? '<span class="vc-foil f"></span>' : ''}<span class="vc-glare"></span>${lite ? '' : '<span class="vc-streak"></span>'}${frost}<span class="vc-edge"></span>
      </div>
      ${lite ? '' : `<div class="vc-b">
        <svg class="vc-fx" viewBox="0 0 400 252" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${back(d, k, live)}</svg>
        <span class="vc-grain"></span>
        ${live ? '<span class="vc-foil b"></span>' : ''}<span class="vc-glare"></span>${live ? '<span class="vc-streak"></span>' : ''}${frost}<span class="vc-edge"></span>
      </div>`}
    </div></div></div>`;
}

/** Freeze or thaw a rendered card. The frost transition itself is CSS. */
export function setFrozen(vc, on) {
  if (!vc) return;
  vc.classList.toggle('frozen', !!on);
  if (vc.hasAttribute('aria-label')) vc.setAttribute('aria-label', vc.getAttribute('aria-label').replace(/, frozen$/, '') + (on ? ', frozen' : ''));
}

/** Show or hide the lock badge on a rendered card. */
export function setLocked(vc, on) { vc?.classList.toggle('locked', !!on); }

/** Show or mask the placeholder details on the reverse. The characters settle left to right. */
export function setDetails(vc, shown) {
  if (!vc) return;
  const to = shown ? SHOWN : MASKED;
  vc.classList.toggle('revealed', !!shown);
  clearInterval(vc._scr);
  const els = Object.fromEntries(['no', 'exp', 'cvc'].map((f) => [f, vc.querySelector(`[data-f="${f}"]`)]));
  if (reducedMotion()) { for (const f in els) if (els[f]) els[f].textContent = to[f]; return; }
  const t0 = performance.now(), D = 520, G = '0123456789';
  vc._scr = setInterval(() => {
    const p = Math.min(1, (performance.now() - t0) / D);
    for (const f in els) {
      if (!els[f]) continue;
      const s = to[f], lock = Math.floor(p * s.length);
      els[f].textContent = [...s].map((ch, i) => (i < lock || ch === ' ' || ch === '/' ? ch : shown ? G[(Math.random() * 10) | 0] : '•')).join('');
    }
    if (p >= 1) clearInterval(vc._scr);
  }, 34);
}
