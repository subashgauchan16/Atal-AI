// Brand mandala, drawn as SVG at any size. Same geometry as the Resolute AI logo:
// bezel (100 tests) · guilloché · Dhaka band · network · compass in Nepali digits ·
// eight petals · Himalaya ridge with the eight Nepali 8,000 m peaks · Everest summit in crimson ·
// contour lines. Deterministic: the same options always draw the same picture.

const TAU = Math.PI * 2;
const ALT = [8849, 8586, 8516, 8485, 8188, 8167, 8163, 8091]; // Everest, Kangchenjunga, Lhotse, Makalu, Cho Oyu, Dhaulagiri, Manaslu, Annapurna
const NP = '०१२३४५६७८९';
const f = (n) => n.toFixed(1);

function lcg(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/**
 * @param {object} o
 * @param {number} o.size   square viewport in px
 * @param {number} o.r0     radius of the clear centre (the emblem sits inside it)
 * @param {boolean} [o.topo]  draw contour lines out to the corners
 * @param {boolean} [o.text]  draw numerals (only legible when r0 ≥ ~120)
 * @param {string} [o.id]   prefix for gradient ids, unique per instance
 */
export function mandalaSVG({ size, r0, topo = false, text = r0 >= 120, id = 'md' }) {
  const C = size / 2, S = r0 / 272;
  const pt = (r, a) => [C + r * Math.cos(a - Math.PI / 2), C + r * Math.sin(a - Math.PI / 2)];
  const G = `url(#${id}g)`, SV = `url(#${id}s)`;
  const w = (n) => Math.max(0.45, n * Math.min(1, S * 1.4)); // hairlines stay visible when small
  const line = (r1, a1, r2, a2, sw, o, c = G) => { const [x1, y1] = pt(r1, a1), [x2, y2] = pt(r2, a2); return `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c}" stroke-width="${w(sw)}" stroke-opacity="${o}"/>`; };
  const circ = (r, sw, o, c = G) => `<circle cx="${C}" cy="${C}" r="${f(r)}" fill="none" stroke="${c}" stroke-width="${w(sw)}" stroke-opacity="${o}"/>`;
  const dot = (r, a, rad, fill, o = 1) => { const [x, y] = pt(r, a); return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(Math.max(0.6, rad))}" fill="${fill}" fill-opacity="${o}"/>`; };
  const txt = (r, a, s, size_, o, font, fill = '#C9A866') => { const [x, y] = pt(r, a); return `<text x="${f(x)}" y="${f(y)}" fill="${fill}" fill-opacity="${o}" font-family="${font}" font-size="${f(size_)}" letter-spacing="1" text-anchor="middle" dominant-baseline="central" transform="rotate(${f(a / TAU * 360)} ${f(x)} ${f(y)})">${s}</text>`; };
  const MONO = 'Red Hat Mono, ui-monospace, monospace', DEVA = 'RQ Nepali Digits, Noto Sans Devanagari, sans-serif';
  const L = {}; // layers, so callers can animate them separately

  // contours: the mandala stands on a summit; each ring steps down 250 m
  if (topo) {
    const rnd = lcg(29032), harm = Array.from({ length: 7 }, (_, i) => ({ n: i + 2, p: rnd() * TAU, a: (0.5 + rnd()) / (i + 2) }));
    const far = C * Math.SQRT2 + 20; let s = '', lvl = 8000;
    for (let R = 800 * S, i = 0; R < far; R += 34 * S, i++, lvl -= 250) {
      const wob = 0.05 + i * 0.009; let d = '';
      for (let j = 0; j <= 180; j++) { const a = j / 180 * TAU, r = R * (1 + wob * harm.reduce((acc, h) => acc + h.a * Math.sin(h.n * a + h.p + i * 0.11), 0)); const [x, y] = pt(r, a); d += (j ? 'L' : 'M') + f(x) + ' ' + f(y); }
      const idx = i % 4 === 0;
      s += `<path d="${d}Z" fill="none" stroke="${G}" stroke-width="${w(idx ? 0.9 : 0.55)}" stroke-opacity="${Math.max(0.035, (idx ? 0.15 : 0.08) - i * 0.003).toFixed(3)}"/>`;
    }
    L.topo = s;
  }

  // outer etching + eight petals + peak markers
  { let s = circ(760 * S, 0.6, 0.14) + circ(735 * S, 0.6, 0.18);
    const step = S < 0.5 ? 2 : 1;
    for (let k = 0; k < 360; k += step) s += line(735 * S, k / 360 * TAU, (k % 10 === 0 ? 752 : 744) * S, k / 360 * TAU, 0.6, k % 10 === 0 ? 0.3 : 0.14);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * TAU;
      for (const side of [-1, 1]) {
        const [tx, ty] = pt(700 * S, a), [bx, by] = pt(520 * S, a + side * TAU / 16);
        const rr = Math.hypot(tx - bx, ty - by) * 0.95;
        s += `<path d="M${f(bx)} ${f(by)} A${f(rr)} ${f(rr)} 0 0 ${side > 0 ? 0 : 1} ${f(tx)} ${f(ty)}" fill="none" stroke="${G}" stroke-width="${w(0.9)}" stroke-opacity="0.28"/>`;
      }
      const [x, y] = pt(700 * S, a);
      s += `<path d="M${f(x)} ${f(y - 5 * S)} L${f(x + 4.2 * S)} ${f(y + 2.6 * S)} L${f(x - 4.2 * S)} ${f(y + 2.6 * S)} Z" fill="${G}" fill-opacity=".85" transform="rotate(${k * 45} ${f(x)} ${f(y)})"/>`;
      if (text) s += txt(716 * S, a, ALT[k], 8.5 * S, 0.6, MONO);
    }
    L.petals = s;
  }

  // Himalaya: a continuous range; the eight peaks at their real relative heights, Everest due north
  { const rnd = lcg(8849), M = S < 0.5 ? 900 : 2000, base = 600 * S;
    const oct = [[64, 9], [160, 5], [420, 2.4]].map(([n, amp]) => ({ n, amp, v: Array.from({ length: n }, rnd) }));
    const noise = (t) => oct.reduce((acc, o) => { const x = t * o.n, i = Math.floor(x), fr = x - i, a = o.v[i % o.n], b = o.v[(i + 1) % o.n], u = fr * fr * (3 - 2 * fr); return acc + (a + (b - a) * u) * o.amp; }, 0);
    const H = (t, far) => {
      let h = 0;
      for (let k = 0; k < 8; k++) { let d = Math.abs(t - k / 8); d = Math.min(d, 1 - d); const q = (ALT[k] - 8000) / 849; h = Math.max(h, (30 + q * 30) * Math.pow(Math.max(0, 1 - d / (0.022 + q * 0.008)), 1.6) * (far ? 0.7 : 1)); }
      const n = noise(far ? t + 0.37 : t); return (Math.max(h, 6 + n * 1.25) + n * 0.35) * (far ? 0.8 : 1) * S;
    };
    const ridge = (far) => { let d = ''; for (let i = 0; i <= M; i++) { const t = i / M, [x, y] = pt(base + H(t, far), t * TAU); d += (i ? 'L' : 'M') + f(x) + ' ' + f(y); } return d + 'Z'; };
    const inner = `M${f(C)} ${f(C - base)} a${f(base)} ${f(base)} 0 1 0 0.01 0Z`;
    const [ex, ey] = pt(base + H(0, false), 0);
    L.ridge = `<path d="${ridge(true)}" fill="none" stroke="${G}" stroke-width="${w(0.6)}" stroke-opacity="0.16" stroke-linejoin="round"/>`
      + `<path fill-rule="evenodd" d="${ridge(false)} ${inner}" fill="url(#${id}n)"/>`
      + `<path d="${ridge(false)}" fill="none" stroke="${G}" stroke-width="${w(0.9)}" stroke-opacity="0.5" stroke-linejoin="round"/>`
      + circ(base, 0.6, 0.2);
    L.summit = `<circle cx="${f(ex)}" cy="${f(ey)}" r="${f(Math.max(1.6, 2.4 * S))}" fill="#C8323A"/><circle cx="${f(ex)}" cy="${f(ey)}" r="${f(Math.max(4, 6 * S))}" fill="none" stroke="#C8323A" stroke-opacity=".45" stroke-width="0.7"/>`;
    L.snowR = base;
  }

  // compass ring, counted in Nepali digits
  { let s = circ(520 * S, 0.8, 0.35) + circ(548 * S, 0.6, 0.22);
    for (let k = 0; k < 72; k++) s += line(520 * S, k / 72 * TAU, (k % 6 === 0 ? 534 : 527) * S, k / 72 * TAU, 0.7, k % 6 === 0 ? 0.55 : 0.28);
    if (text) for (let k = 0; k < 12; k++) s += txt(541 * S, k / 12 * TAU, String(k * 30).padStart(3, '0').replace(/\d/g, (c) => NP[c]), 10 * S, 0.55, DEVA);
    L.compass = s;
  }

  // network lattice
  { const N = 50; let s = circ(452 * S, 0.6, 0.18) + circ(500 * S, 0.6, 0.18);
    for (let k = 0; k < N; k++) { const a = k / N * TAU; s += line(452 * S, a, 500 * S, (k + 0.5) / N * TAU, 0.7, 0.32) + line(452 * S, a, 500 * S, (k - 0.5) / N * TAU, 0.7, 0.32); }
    for (let k = 0; k < N; k++) s += dot(452 * S, k / N * TAU, (k % 5 === 0 ? 2.6 : 1.5) * S, k % 5 === 0 ? G : SV, k % 5 === 0 ? 0.9 : 0.5) + dot(500 * S, (k + 0.5) / N * TAU, 1.4 * S, G, 0.5);
    L.network = s;
  }

  // Dhaka band
  { const D = 50, r1 = 386 * S, r2 = 436 * S, rm = (r1 + r2) / 2; let s = circ(r1, 0.8, 0.4) + circ(r2, 0.8, 0.4);
    const P4 = (rIn, rOut, aL, aR, am) => 'M' + [pt(rm, aL), pt(rOut, am), pt(rm, aR), pt(rIn, am)].map((q) => f(q[0]) + ' ' + f(q[1])).join(' L') + ' Z';
    for (let k = 0; k < D; k++) {
      const a0 = k / D * TAU, a1 = (k + 1) / D * TAU, am = (a0 + a1) / 2, sh = (a1 - a0) * 0.28;
      s += `<path d="${P4(r1, r2, a0, a1, am)}" fill="none" stroke="${G}" stroke-width="${w(0.8)}" stroke-opacity="0.45"/>`;
      s += `<path d="${P4(r1 + 9 * S, r2 - 9 * S, a0 + sh, a1 - sh, am)}" fill="none" stroke="${G}" stroke-width="${w(0.6)}" stroke-opacity="${k % 2 ? 0.22 : 0.4}"/>`;
      if (k % 2 === 0) s += dot(rm, am, 1.5 * S, G, 0.75);
    }
    L.dhaka = s;
  }

  // guilloché
  { let s = circ(304 * S, 0.8, 0.35) + circ(372 * S, 0.8, 0.35) + `<g clip-path="url(#${id}c)">`;
    for (let k = 0; k < 24; k++) { const [x, y] = pt(338 * S, k / 24 * TAU); s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(48 * S)}" fill="none" stroke="${G}" stroke-width="${w(0.8)}" stroke-opacity="0.5"/>`; }
    L.guilloche = s + '</g>';
  }

  // bezel: 100 tests, and the luminous ring
  { let s = circ(286 * S, 0.8, 0.5);
    for (let k = 0; k < 100; k++) s += line(288 * S, k / 100 * TAU, (k % 10 === 0 ? 302 : k % 5 === 0 ? 298 : 294) * S, k / 100 * TAU, k % 10 === 0 ? 1.1 : 0.6, k % 10 === 0 ? 0.75 : 0.35);
    L.bezel = s;
    L.glow = `<g filter="url(#${id}f)">${circ(r0, 1.4, 0.9)}</g>` + circ(r0 - 8 * S, 0.5, 0.25, SV);
  }

  const annulus = (a, b) => `M${C - b} ${C}a${b} ${b} 0 1 0 ${2 * b} 0a${b} ${b} 0 1 0 ${-2 * b} 0ZM${C - a} ${C}a${a} ${a} 0 1 1 ${2 * a} 0a${a} ${a} 0 1 1 ${-2 * a} 0Z`;
  const defs = `<defs>
<linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${C - 700 * S}" y1="${C - 700 * S}" x2="${C + 700 * S}" y2="${C + 700 * S}"><stop offset="0" stop-color="#F6E6BC"/><stop offset=".28" stop-color="#D9B46A"/><stop offset=".5" stop-color="#9C7637"/><stop offset=".72" stop-color="#E2C27E"/><stop offset="1" stop-color="#8A6A33"/></linearGradient>
<linearGradient id="${id}s" gradientUnits="userSpaceOnUse" x1="${C - 600 * S}" y1="${C}" x2="${C + 600 * S}" y2="${C}"><stop offset="0" stop-color="#9AA0A8"/><stop offset=".5" stop-color="#EEF1F4"/><stop offset="1" stop-color="#8C9199"/></linearGradient>
<radialGradient id="${id}b" cx="${C}" cy="${C}" r="${520 * S}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#E0A84A" stop-opacity=".16"/><stop offset=".45" stop-color="#C98C2E" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}n" cx="${C}" cy="${C}" r="${650 * S}" gradientUnits="userSpaceOnUse"><stop offset="${(L.snowR / (650 * S)).toFixed(3)}" stop-color="#C9A866" stop-opacity="0"/><stop offset="1" stop-color="#F3E1B0" stop-opacity=".16"/></radialGradient>
<filter id="${id}f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f(Math.max(1.5, 3 * S))}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<clipPath id="${id}c"><path fill-rule="evenodd" d="${annulus(304 * S, 372 * S)}"/></clipPath>
</defs>`;
  const g = (name) => L[name] ? `<g class="md-l md-${name}" style="transform-origin:${C}px ${C}px">${L[name]}</g>` : '';
  return `<svg class="mandala" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true" focusable="false">${defs}<circle cx="${C}" cy="${C}" r="${f(520 * S)}" fill="url(#${id}b)"/>${['topo', 'petals', 'ridge', 'summit', 'compass', 'network', 'dhaka', 'guilloche', 'bezel', 'glow'].map(g).join('')}</svg>`;
}
