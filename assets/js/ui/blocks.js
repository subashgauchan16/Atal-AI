// Renders structured answer blocks. Each block type has one renderer, so an answer can
// take the shape its question needs: a verdict, figures, a chart, a checked calculation.
import { esc, icon, gbp, sgbp, spct, fmt, sfmt } from '../lib/dom.js';
import { byId, stats, series, fmtPx, curLabel } from '../services/market.js';
import { priceChart, lineChart, hbars, legend } from './charts.js';

const mounts = new Map();
let seq = 0;

export function rich(text, caret) {
  let h = esc(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*\*(.*)$/, '<strong>$1</strong>')
    .replace(/\*+$/, '')
    .replace(/\[(\d)\]/g, '<button class="cite" data-cite="$1" aria-label="Source $1">$1</button>')
    .replace(/\[\d?$/, '');
  h = h.split(/\n\n/).map((p) => `<p>${p}</p>`).join('');
  return caret ? h.replace(/<\/p>$/, '<span class="caret" aria-hidden="true"></span></p>') : h;
}

function lineVal(l, plain) {
  if (l.pct) return l.raw ? fmt(l.value, 2) : (plain ? fmt(l.value, 2) + '%' : spct(l.value));
  if (l.raw) return fmt(l.value, 2) + 'σ';
  if (l.px) return fmtPx(byId[l.px], l.value);
  if (l.unit === 'pts') return sfmt(l.value, 2) + ' pts';
  return plain ? gbp(l.value, 2) : sgbp(l.value);
}
const toneCls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : '');

export function levelRows(id, compact) {
  const s = stats(id), i = byId[id], q = s.q;
  const m1 = series(id, '1M').map((p) => p.v);
  let rows = [
    ['52-week high', s.wkHi], ['1-month high', Math.max(...m1)], ['50-day average', s.ma50], ['Last', q.price],
    ['200-day average', s.ma200], ['1-month low', Math.min(...m1)], ['52-week low', s.wkLo],
  ];
  if (compact) rows = rows.filter(([k]) => /1-month|average|Last/.test(k));
  rows.sort((a, b) => b[1] - a[1]);
  const lo = Math.min(s.wkLo, ...rows.map((r) => r[1])), hi = Math.max(s.wkHi, ...rows.map((r) => r[1]));
  return { rows, lo, hi, q, i };
}

const R = {
  text: (b, o) => `<div class="prose">${rich(b.text, o.streaming)}</div>`,
  verdict: (b, o) => `<div class="verdict"><span class="vk">${esc(b.label)}</span><div class="vt">${rich(b.text, o.streaming).replace(/^<p>|<\/p>$/g, '')}</div></div>`,
  figs: (b, o) => `<div class="figs">${b.items.map((f, k) => `<${f.drv ? `button type="button" class="fg dv" data-drv="${o.bi}.${k}" aria-label="${esc(f.label)} ${esc(f.value)}: show how it was calculated"` : 'div class="fg"'}><span>${esc(f.label)}${f.tag === 'ok' ? `<span class="tag ok" style="height:16px;padding:0 5px">${icon('check')}</span>` : f.tag === 'est' ? '<span class="tag est" style="height:16px;padding:0 5px">est.</span>' : ''}</span><b class="${toneCls(f.tone)}">${esc(f.value)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ''}${f.drv ? `<i class="dv-hint" aria-hidden="true">${icon('calc', 's')}</i>` : ''}</${f.drv ? 'button' : 'div'}>`).join('')}</div>`,

  price: (b) => {
    const id = 'pc' + (++seq);
    const i = byId[b.id];
    mounts.set(id, { kind: 'price', inst: b.id, range: b.range });
    return `<section class="blk"><div class="blk-h">${icon('index', 's')}<h4><a href="#asset-${b.id}" class="ulink">${esc(i.name)}</a> <span class="ink4 mono" style="font-weight:400;font-size:12px">${esc(i.sym)}</span></h4>
      <div class="seg" role="tablist" data-ranges="${id}">${['1D', '1M', '6M', '1Y'].map((r) => `<button role="tab" aria-selected="${r === b.range}" data-r="${r}">${r}</button>`).join('')}</div></div>
      <div class="chart-box" style="border:0;border-radius:0;margin:0;background:none"><div class="readout" data-ro="${id}"></div><div class="fig" data-mount="${id}" style="height:220px"></div></div>
      <div class="blk-f">${icon('info', 's')}Simulated prices. Drag across the chart to read values.</div></section>`;
  },

  hbars: (b) => `<section class="blk"><div class="blk-h">${icon('markets', 's')}<h4>${esc(b.title)}</h4>${b.est ? '<span class="legend"><span><i style="background:var(--down);height:8px"></i>Checked</span><span><i class="h"></i>Estimate</span></span>' : ''}</div>
    <div class="blk-b">${hbars(b.rows, (v) => (b.unit === 'pts' ? sfmt(v, 1) : sgbp(v, 0)))}</div>${b.note ? `<div class="blk-f">${esc(b.note)}</div>` : ''}</section>`,

  calc: (b, o) => `<section class="blk"><div class="blk-h">${icon('calc', 's')}<h4>${esc(b.title)}</h4>${b.verified ? `<span class="tag ok">${icon('shield')}Checked</span>` : `<span class="tag bad">${icon('x')}Check failed</span>`}</div>
    <div class="blk-b">${b.lines.map((l, k) => `<div class="cl dvl" role="button" tabindex="0" data-drv="${o.bi}.L${k}" aria-label="${esc(l.label)}: show working"><span>${esc(l.label)}</span><span class="num ${b.plain || l.px ? '' : toneCls(l.value)}">${esc(lineVal(l, b.plain))}</span><span class="f">${esc(l.formula)}</span></div>`).join('')}
    ${b.total ? `<div class="ctot dvl" role="button" tabindex="0" data-drv="${o.bi}.T" aria-label="${esc(b.total.label)}: show working"><span>${esc(b.total.label)}</span><span class="num ${toneCls(b.total.value)}">${esc(lineVal(b.total, false))}</span></div>` : ''}</div>
    <div class="blk-f">${icon('check', 's')}<span>Re-computed in your browser when shown.</span>${b.note ? `<span>${esc(b.note)}</span>` : ''}</div></section>`,

  list: (b) => `<section class="blk"><div class="blk-h">${icon(b.icon || 'info', 's')}<h4>${esc(b.title)}</h4>${b.tag ? `<span class="tag ${b.tag[0]}">${esc(b.tag[1])}</span>` : ''}</div><div class="blk-b"><ul class="assume">${b.items.map((t) => `<li>${icon('chevr', 's')}<span>${esc(t)}</span></li>`).join('')}</ul></div></section>`,

  levels: (b) => {
    const { rows, lo, hi, q, i } = levelRows(b.id, b.compact);
    const pos = (v) => ((v - lo) / (hi - lo || 1)) * 100;
    return `<section class="blk"><div class="blk-h">${icon('sliders', 's')}<h4>${b.compact ? 'Where price sits' : 'Key levels'}</h4><span class="tag ok">${icon('check')}Computed</span></div>
      <div class="blk-b lvl">${rows.map(([k, v]) => { const last = k === 'Last'; const d = ((v - q.price) / q.price) * 100; return `<div class="lv dvl" role="button" tabindex="0" data-lv="${esc(b.id)}|${esc(k)}" aria-label="${esc(k)}: show working"><span class="k" style="${last ? 'color:var(--ink);font-weight:600' : ''}">${esc(k)}</span><span class="bar"><i style="left:${pos(v)}%;background:${last ? 'var(--gilt)' : 'var(--ink-3)'};${last ? 'width:10px;height:10px;top:-4px;transform:translateX(-5px)' : ''}"></i></span><span class="num" style="text-align:right">${esc(fmtPx(i, v))} <span class="ink4" style="display:inline-block;min-width:5.2em">${last ? 'now' : spct(d, 1)}</span></span></div>`; }).join('')}</div></section>`;
  },

  cases: (b) => `<section class="blk"><div class="cases"><div class="case"><h5><span class="up">${icon('upr', 's')}</span>Bull case</h5><ul>${b.bull.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div><div class="case"><h5><span class="down">${icon('down', 's')}</span>Bear case</h5><ul>${b.bear.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div></div></section>`,

  line: (b) => {
    const id = 'lc' + (++seq);
    const ser = [{ key: 'mort', label: 'Overpay mortgage', color: 'var(--gilt)' }, { key: 'isa', label: 'Cash ISA', color: 'var(--info)', dash: '5 4' }];
    mounts.set(id, { kind: 'line', spec: { points: b.series.map((p) => ({ x: p.y, ...p })), series: ser, fx: (v) => `Year ${v}`, fy: (v) => gbp(v), yZero: true, label: b.title } });
    return `<section class="blk"><div class="blk-h">${icon('index', 's')}<h4>${esc(b.title)}</h4>${legend(ser)}</div><div class="blk-b"><div class="fig" data-mount="${id}" style="height:210px"></div></div></section>`;
  },

  meter: (b) => {
    const p = (v) => Math.min(100, (v / b.max) * 100);
    return `<section class="blk"><div class="blk-h">${icon('gauge', 's')}<h4>${esc(b.title)}</h4><span class="num" style="font-size:16px">${fmt(b.value, 1)} months</span></div><div class="blk-b">
      <div style="position:relative;height:12px;border-radius:3px;background:var(--bg-2);border:1px solid var(--line)"><div style="position:absolute;top:0;bottom:0;left:${p(b.low)}%;width:${p(b.high) - p(b.low)}%;background:var(--gilt-wash);border-inline:1px solid var(--gilt-line)"></div><div style="position:absolute;top:3px;bottom:3px;left:2px;width:calc(${p(b.value)}% - 2px);border-radius:2px;background:var(--gilt)"></div></div>
      <div class="mono ink4" style="position:relative;height:18px;margin-top:6px;font-size:11px"><span style="position:absolute;left:0">0</span><span style="position:absolute;left:${p(b.low)}%;transform:translateX(-50%)">${b.low} mo</span><span style="position:absolute;left:${p(b.high)}%;transform:translateX(-50%)">${b.high} mo</span></div></div></section>`;
  },

  callout: (b) => `<div class="callout ${b.kind}" role="${b.kind === 'err' ? 'alert' : 'note'}">${icon(b.kind === 'info' ? 'info' : 'alert')}<div><strong>${esc(b.title)}</strong>${esc(b.text)}</div></div>`,

  alert: (b) => { const i = byId[b.id]; return `<section class="blk"><div class="blk-b" style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span class="lt lg">${icon('bell', 'l')}</span><div style="flex:1;min-width:200px"><div style="font-weight:600">${esc(i.name)} ${b.dir} ${esc(fmtPx(i, b.level))}</div><div class="ink3" style="font-size:13px">Now <span class="num">${esc(fmtPx(i, i.price))}</span> · watching the simulated feed in this session</div></div><span class="tag ok">${icon('check')}Alert set</span></div></section>`; },

  assume: (b) => (b.items.length || b.limits.length) ? `<details class="blk"><summary class="blk-h" style="cursor:pointer;list-style:none;border-bottom:0">${icon('info', 's')}<h4>Assumptions and limits</h4><span class="ink4" style="font-size:12px">${b.items.length + b.limits.length}</span>${icon('chev', 's')}</summary><div class="blk-b" style="border-top:1px solid var(--line);display:grid;gap:12px">${b.items.length ? `<ul class="assume">${b.items.map((t) => `<li>${icon('dot', 's')}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}${b.limits.length ? `<ul class="assume">${b.limits.map((t) => `<li>${icon('alert', 's')}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}</div></details>` : '',

  options: (b) => `<section class="blk"><div class="blk-h">${icon('layers', 's')}<h4>What people in this position often consider (general information)</h4></div><div class="opts">${b.items.map((o) => `<div class="opt"><b>${esc(o.title)}</b><p>${esc(o.text)}</p><small>${esc(o.cost)}</small></div>`).join('')}</div><p class="opt-gi">${icon('info', 's')}General information, not a personal recommendation. For advice on your situation, speak to an FCA-authorised adviser.</p><div class="opt-f"><button type="button" class="btn sm" disabled aria-describedby="noOrd">${icon('lock', 's')}Draft paper order</button><span id="noOrd" class="ink3">No order access. Resolute AI never places, changes or cancels trades.</span></div></section>`,
  confidence: (b) => `<div class="conf"><span>Confidence</span><span class="cm" aria-label="${b.level} of 5">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= b.level ? 'on' : ''}"></i>`).join('')}</span><span>${esc(b.why)}</span></div>`,
};

// Evidence class for each block, so readers can tell checked figures from written interpretation and hypotheses.
export const EV = {
  computed: ['Worked out', 'Figures worked out from the data and re-checked in your browser.'],
  interp: ['Explanation', 'Written explanation. Any figure in it links to its checked calculation.'],
  est: ['Estimate', 'Approximate: built on sample weights or assumptions stated below.'],
  hypo: ['Ideas, not advice', 'Possibilities to think about, not conclusions or recommendations.'],
};
const evOf = (b) => ({ figs: 'computed', price: 'computed', levels: 'computed', line: 'computed', meter: 'computed', calc: b.verified ? 'computed' : 'est', hbars: b.est || /estimat/i.test(b.title || '') ? 'est' : 'computed', text: 'interp', verdict: 'interp', list: 'interp', cases: 'hypo', options: 'hypo' })[b.type];
export const renderBlock = (b, o = {}) => {
  const html = (R[b.type] || (() => ''))(b, o), ev = evOf(b);
  if (!ev || !html) return html;
  return `<div class="evw" data-ev="${ev}"><span class="evk evk-${ev}" title="${EV[ev][1]}"><i aria-hidden="true"></i>${EV[ev][0]}</span>${html}</div>`;
};
/** The key shown once at the top of each answer. */
export const evLegend = () => `<div class="evl" aria-label="Evidence key">${Object.entries(EV).map(([k, [l, d]]) => `<span class="evk evk-${k}" title="${d}"><i aria-hidden="true"></i>${l}</span>`).join('')}</div>`;
export { lineVal };

export function pending(kind) {
  const h = { price: 250, hbars: 170, calc: 150, line: 230, levels: 200, figs: 70, cases: 150 }[kind] || 80;
  return `<div class="blk" aria-busy="true" style="padding:14px;display:grid;gap:10px"><span class="skel" style="height:12px;width:34%"></span><span class="skel" style="height:${h - 50}px"></span></div>`;
}

/** Mount charts rendered as placeholders and bind range switches. */
export function hydrate(root) {
  root.querySelectorAll('[data-mount]').forEach((fig) => {
    if (fig.dataset.done) return;
    const m = mounts.get(fig.dataset.mount);
    if (!m) return;
    fig.dataset.done = '1';
    if (m.kind === 'line') { lineChart(fig, m.spec); return; }
    const draw = () => {
      const i = byId[m.inst];
      const pts = series(m.inst, m.range);
      const ro = root.querySelector(`[data-ro="${fig.dataset.mount}"]`);
      const show = (p, first) => {
        const cur = p || pts[pts.length - 1];
        const base = m.range === '1D' ? i.prev : pts[0].v;
        const ch = ((cur.v - base) / base) * 100;
        if (ro) ro.innerHTML = `<span class="num">${esc(fmtPx(i, cur.v))}</span><span class="num ${toneCls(ch)}">${esc(spct(ch))}</span><span class="num ink4">${esc(fmtTime(cur.t, m.range))}</span>`;
      };
      priceChart(fig, { pts, base: m.range === '1D' ? i.prev : undefined, fy: (v) => fmtAxis(i, v), fx: (t) => fmtTick(t, m.range), onHover: show, label: `${i.name} ${m.range}` });
      show(null);
    };
    draw();
    const seg = root.querySelector(`[data-ranges="${fig.dataset.mount}"]`);
    seg?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-r]');
      if (!btn) return;
      m.range = btn.dataset.r;
      seg.querySelectorAll('[data-r]').forEach((x) => x.setAttribute('aria-selected', String(x === btn)));
      draw();
    });
  });
}

export function fmtAxis(i, v) {
  if (i.kind === 'yield') return v.toFixed(2) + '%';
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'm';
  return new Intl.NumberFormat('en-GB', { maximumFractionDigits: a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 3 : 4 }).format(v);
}
export function fmtTick(t, range) {
  if (range === '1D') return t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (range === '5Y') return t.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  return t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export function fmtTime(t, range) {
  if (range === '1D') return t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function toText(blocks) {
  return blocks.map((b) => {
    if (b.type === 'text' || b.type === 'verdict') return b.text.replace(/\*\*/g, '').replace(/\[\d\]/g, '');
    if (b.type === 'figs') return b.items.map((f) => `${f.label}: ${f.value}${f.sub ? ' ' + f.sub : ''}`).join(' · ');
    if (b.type === 'calc') return b.title + '\n' + b.lines.map((l) => `- ${l.label}: ${lineVal(l, b.plain)} (${l.formula})`).join('\n');
    if (b.type === 'list') return b.title + '\n' + b.items.map((t) => '- ' + t).join('\n');
    if (b.type === 'cases') return 'Bull case\n' + b.bull.map((t) => '- ' + t).join('\n') + '\nBear case\n' + b.bear.map((t) => '- ' + t).join('\n');
    if (b.type === 'callout') return `${b.title}: ${b.text}`;
    if (b.type === 'options') return 'What people in this position often consider (general information)\n' + b.items.map((o) => `- ${o.title}: ${o.text} ${o.cost}`).join('\n') + '\nGeneral information, not a personal recommendation. For advice on your situation, speak to an FCA-authorised adviser.';
    return '';
  }).filter(Boolean).join('\n\n') + '\n\n— Resolute AI prototype. Simulated data. Not financial advice.';
}
export { curLabel };
