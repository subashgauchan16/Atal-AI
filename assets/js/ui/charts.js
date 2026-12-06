// Chart primitives drawn at real pixel size: sparklines, an interactive price chart
// with crosshair, multi-series line charts and diverging bars.
import { esc } from '../lib/dom.js';

const UP = 'var(--up)', DOWN = 'var(--down)';
let gid = 0;

/** Sparkline as an SVG string; scales to its box. */
export function sparkline(vals, base, { h = 54 } = {}) {
  const w = 200;
  const lo = Math.min(...vals, base ?? Infinity), hi = Math.max(...vals, base ?? -Infinity);
  const pad = (hi - lo) * 0.12 || 1;
  const Y = (v) => h - 3 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (h - 6);
  const X = (k) => (k / (vals.length - 1)) * w;
  const d = vals.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const col = vals[vals.length - 1] >= (base ?? vals[0]) ? UP : DOWN;
  const id = 'sg' + (++gid);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${col};stop-opacity:.2"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient></defs>
    ${base != null ? `<line x1="0" x2="${w}" y1="${Y(base)}" y2="${Y(base)}" style="stroke:var(--ink-4)" stroke-dasharray="1.5 3" vector-effect="non-scaling-stroke"/>` : ''}
    <path d="${d}L${w},${h}L0,${h}Z" fill="url(#${id})"/>
    <path d="${d}" fill="none" style="stroke:${col}" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
}

const obs = new WeakMap();
function observe(fig, draw) {
  obs.get(fig)?.disconnect();
  const ro = new ResizeObserver(() => { if (fig.isConnected) draw(); else ro.disconnect(); });
  ro.observe(fig);
  obs.set(fig, ro);
  draw();
}

function ticks(lo, hi, n) {
  const span = hi - lo || 1;
  const raw = span / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= n) || 10 * mag;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
  return out;
}

/**
 * Interactive price chart.
 * opts: { pts:[{t,v}], base?:number, fy:(v)=>string, fx:(t,full)=>string, onHover:(p|null)=>void }
 */
export function priceChart(fig, opts) {
  let svg = fig.querySelector('svg');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fig.appendChild(svg); }
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', opts.label || 'Price chart');
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight;
    if (!W || !H) return;
    const { pts, base } = opts;
    const narrow = W < 520;
    const m = { t: 34, r: narrow ? 52 : 66, b: 26, l: 12 };
    const vs = pts.map((p) => p.v);
    let lo = Math.min(...vs, base ?? Infinity), hi = Math.max(...vs, base ?? -Infinity);
    const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.01 || 1; lo -= pad; hi += pad;
    const X = (k) => m.l + (k / (pts.length - 1)) * (W - m.l - m.r);
    const Y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
    const up = pts[pts.length - 1].v >= (base ?? pts[0].v);
    const col = up ? UP : DOWN;
    const d = pts.map((p, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
    const id = 'pc' + (++gid);
    let s = `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${col};stop-opacity:.16"/><stop offset="1" style="stop-color:${col};stop-opacity:0"/></linearGradient></defs>`;
    const lastY = Y(pts[pts.length - 1].v);
    s += ticks(lo, hi, narrow ? 4 : 6).map((t) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" style="stroke:var(--line)"/>${Math.abs(Y(t) - lastY) < 15 ? '' : `<text x="${W - m.r + 8}" y="${Y(t) + 4}">${esc(opts.fy(t))}</text>`}`).join('');
    const nx = narrow ? 3 : 6;
    for (let k = 0; k < nx; k++) {
      const idx = Math.round((k / (nx - 1)) * (pts.length - 1));
      const anchor = k === 0 ? 'start' : k === nx - 1 ? 'end' : 'middle';
      s += `<text x="${X(idx)}" y="${H - 7}" text-anchor="${anchor}">${esc(opts.fx(pts[idx].t))}</text>`;
    }
    if (base != null) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(base)}" y2="${Y(base)}" style="stroke:var(--ink-4)" stroke-dasharray="2 4"/>`;
    s += `<path d="${d}L${X(pts.length - 1)},${H - m.b}L${m.l},${H - m.b}Z" fill="url(#${id})"/>`;
    s += `<path d="${d}" fill="none" style="stroke:${col}" stroke-width="1.6" stroke-linejoin="round"/>`;
    const last = pts[pts.length - 1];
    s += `<circle cx="${X(pts.length - 1)}" cy="${Y(last.v)}" r="3" style="fill:${col}"/>`;
    s += `<rect x="${W - m.r + 2}" y="${Y(last.v) - 9}" width="${m.r - 4}" height="18" rx="3" style="fill:${col}"/><text x="${W - m.r + 8}" y="${Y(last.v) + 4}" style="fill:#050505;font-weight:600">${esc(opts.fy(last.v))}</text>`;
    s += `<g class="xh" style="display:none"><line class="xv" y1="${m.t - 8}" y2="${H - m.b}" style="stroke:var(--ink-3)" stroke-dasharray="2 3"/><line class="xhz" x1="${m.l}" x2="${W - m.r}" style="stroke:var(--line-3)" stroke-dasharray="2 3"/><circle class="xd" r="4" style="fill:var(--bg);stroke:${col}" stroke-width="2"/></g>`;
    svg.innerHTML = s;
    const g = svg.querySelector('.xh');
    const move = (cx) => {
      const r = svg.getBoundingClientRect();
      const x = cx - r.left;
      const k = Math.max(0, Math.min(pts.length - 1, Math.round(((x - m.l) / (W - m.l - m.r)) * (pts.length - 1))));
      const p = pts[k];
      g.style.display = '';
      g.querySelector('.xv').setAttribute('x1', X(k)); g.querySelector('.xv').setAttribute('x2', X(k));
      g.querySelector('.xhz').setAttribute('y1', Y(p.v)); g.querySelector('.xhz').setAttribute('y2', Y(p.v));
      g.querySelector('.xd').setAttribute('cx', X(k)); g.querySelector('.xd').setAttribute('cy', Y(p.v));
      opts.onHover?.(p, pts[0]);
    };
    svg.onpointermove = (e) => move(e.clientX);
    svg.onpointerdown = (e) => move(e.clientX);
    svg.onpointerleave = () => { g.style.display = 'none'; opts.onHover?.(null); };
  };
  observe(fig, draw);
}

/** Multi-series line chart with hover tooltip. spec: { points:[{x,...}], series:[{key,label,color,dash}], fx, fy, yZero, marker, xTicks } */
export function lineChart(fig, spec) {
  let svg = fig.querySelector('svg');
  if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); fig.appendChild(svg); }
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', spec.label || 'Chart');
  const draw = () => {
    const W = fig.clientWidth, H = fig.clientHeight;
    if (!W || !H) return;
    const narrow = W < 520;
    const m = { t: 14, r: 14, b: 26, l: 56 };
    const xs = spec.points.map((p) => p.x);
    const ys = spec.points.flatMap((p) => spec.series.map((s) => p[s.key]));
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (spec.yZero) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); }
    const pad = (y1 - y0) * 0.08 || 1; y0 -= pad; y1 += pad;
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    const X = (v) => m.l + ((v - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const Y = (v) => H - m.b - ((v - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
    let s = ticks(y0, y1, narrow ? 3 : 5).map((t) => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(t)}" y2="${Y(t)}" style="stroke:var(--line)"/><text x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end">${esc(spec.fy(t))}</text>`).join('');
    const xt = spec.xTicks || xs.filter((_, k) => k % Math.ceil(xs.length / (narrow ? 4 : 7)) === 0);
    s += xt.map((t) => `<text x="${X(t)}" y="${H - 7}" text-anchor="middle">${esc(spec.fx(t))}</text>`).join('');
    if (spec.marker) { const mx = X(spec.marker.x); s += `<line x1="${mx}" x2="${mx}" y1="${m.t}" y2="${H - m.b}" style="stroke:var(--line-3)" stroke-dasharray="2 3"/><text x="${mx + 6}" y="${m.t + 10}" style="fill:var(--ink-2)">${esc(spec.marker.label)}</text>`; }
    spec.series.forEach((se) => {
      const d = spec.points.map((p, k) => `${k ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p[se.key]).toFixed(1)}`).join('');
      s += `<path d="${d}" fill="none" style="stroke:${se.color}" stroke-width="${se.w || 1.8}" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''} stroke-linejoin="round"/>`;
    });
    s += `<line class="hx" y1="${m.t}" y2="${H - m.b}" style="stroke:var(--ink-4);display:none"/>`;
    svg.innerHTML = s;
    svg.onpointermove = (e) => {
      const r = svg.getBoundingClientRect();
      const px = e.clientX - r.left;
      let best = spec.points[0];
      for (const p of spec.points) if (Math.abs(X(p.x) - px) < Math.abs(X(best.x) - px)) best = p;
      const hx = svg.querySelector('.hx');
      hx.setAttribute('x1', X(best.x)); hx.setAttribute('x2', X(best.x)); hx.style.display = '';
      let tip = fig.querySelector('.tip');
      if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; fig.appendChild(tip); }
      tip.innerHTML = `<b class="num" style="font-weight:500">${esc(spec.fx(best.x, true))}</b>` + spec.series.map((se) => `<span><i style="background:${se.color}"></i>${esc(se.label)}<span class="num">${esc(spec.fy(best[se.key], true))}</span></span>`).join('');
      tip.style.left = Math.min(Math.max(X(best.x) + 12, 4), W - tip.offsetWidth - 4) + 'px';
      tip.style.top = m.t + 'px';
    };
    svg.onpointerleave = () => { svg.querySelector('.hx').style.display = 'none'; fig.querySelector('.tip')?.remove(); };
  };
  observe(fig, draw);
}

export const legend = (series) => `<span class="legend">${series.map((s) => `<span><i style="background:${s.color}${s.dash ? ';opacity:.6' : ''}"></i>${esc(s.label)}</span>`).join('')}</span>`;

/** Diverging horizontal bars around zero. rows: [{label, value, est}] */
export function hbars(rows, f) {
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  return `<div class="hbars">${rows.map((r) => {
    const w = (Math.abs(r.value) / max) * 50;
    const col = r.value < 0 ? 'var(--down)' : 'var(--up)';
    const fill = r.est ? `background:repeating-linear-gradient(135deg,${col} 0 2px,transparent 2px 4px);box-shadow:inset 0 0 0 1px ${col}` : `background:${col}`;
    return `<div class="hb"><span class="lab" title="${esc(r.label)}">${esc(r.label)}</span><span class="trk" role="img" aria-label="${esc(r.label)} ${esc(f(r.value))}"><span class="fl" style="left:${r.value < 0 ? 50 - w : 50}%;width:${w}%;${fill}"></span></span><span class="num ${r.value < 0 ? 'down' : r.value > 0 ? 'up' : ''}">${esc(f(r.value))}</span></div>`;
  }).join('')}</div>`;
}
