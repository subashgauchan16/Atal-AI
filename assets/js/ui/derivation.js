// "Working" view: shows how a figure was made, from sourced inputs through the formula
// to the result, and re-runs the arithmetic on demand.
import { esc, icon, hms } from '../lib/dom.js';
import { recompute, SRC_LABEL, drv, inp } from '../services/derive.js';
import { byId, series, quote, fmtPx } from '../services/market.js';
import { lineVal } from './blocks.js';
import { sparkline } from './charts.js';

/** Find the derivation behind a clicked element in an answer. */
export function fromMessage(m, ref) {
  const [bi, part] = ref.split('.');
  const b = m.blocks[+bi];
  if (!b) return null;
  if (b.type === 'figs') { const f = b.items[+part]; return f?.drv ? { ...f.drv, verified: true } : null; }
  if (b.type === 'calc') {
    const l = part === 'T' ? b.total : b.lines[+part.slice(1)];
    if (!l) return null;
    if (l.drv) return l.drv;
    const ins = part === 'T' ? b.lines.map((x) => inp(x.label, x.value, lineVal(x, b.plain), 'calc')) : [];
    return drv(l.label, l.value, lineVal(l, part === 'T' ? false : b.plain), part === 'T' ? 'sum' : 'none', ins, part === 'T' ? 'sum of the lines above' : l.formula, { note: b.note, verified: b.verified, block: b.title });
  }
  return null;
}

/** Derivation for a key-levels row, computed from the stored series. */
export function fromLevel(id, key) {
  const i = byId[id];
  const daily = series(id, '1Y');
  const closes = daily.slice(0, -1).map((p) => p.v);
  const now = quote(id).price;
  const make = (label, values, op, formula, src = 'feed') => {
    const v = op === 'max' ? Math.max(...values) : op === 'min' ? Math.min(...values) : values.reduce((s, x) => s + x, 0) / values.length;
    return drv(label, v, fmtPx(i, v), op, [inp(`${values.length} closes from the simulated history`, values.length, `${values.length} values`, src), inp('First in window', values[0], fmtPx(i, values[0]), src), inp('Last in window', values[values.length - 1], fmtPx(i, values[values.length - 1]), src)], formula, { values, inst: id, verified: true });
  };
  if (key === '50-day average') return make('50-day average', closes.slice(-50), 'mean', 'sum of the last 50 daily closes ÷ 50');
  if (key === '200-day average') return make('200-day average', closes.slice(-200), 'mean', 'sum of the last 200 daily closes ÷ 200');
  if (key === '1-month high') return make('One-month high', series(id, '1M').map((p) => p.v), 'max', 'highest of the last 23 closes');
  if (key === '1-month low') return make('One-month low', series(id, '1M').map((p) => p.v), 'min', 'lowest of the last 23 closes');
  if (key === '52-week high') return make('52-week high', [...closes, now], 'max', 'highest close in a year, including today');
  if (key === '52-week low') return make('52-week low', [...closes, now], 'min', 'lowest close in a year, including today');
  return drv(`${i.name} last price`, now, fmtPx(i, now), 'id', [inp(`${i.sym} last tick`, now, fmtPx(i, now), 'feed')], 'Last tick received from the feed', { verified: true });
}

export function renderDerivation(d, check) {
  const hasAssumption = d.inputs.some((x) => x.src === 'assumption');
  const canRun = d.values || (d.op && d.op !== 'none');
  const r = check || null;
  return `<div class="dv-head">
      <div class="dv-l">${esc(d.label)}</div>
      <div class="dv-v num">${esc(d.display)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${hasAssumption ? `<span class="tag est">Rests on an assumption</span>` : `<span class="tag ok">${icon('shield')}Checked</span>`}${d.block ? `<span class="tag">${esc(d.block)}</span>` : ''}</div>
    </div>
    <ol class="dv-flow">
      <li><span class="dv-n">1</span><div><b>Inputs</b>${d.inputs.length ? `<div class="dv-ins">${d.inputs.map((x) => { const [c, l] = SRC_LABEL[x.src] || SRC_LABEL.calc; return `<div class="dv-in"><span class="dv-il">${esc(x.label)}</span><span class="num">${esc(x.display)}</span><span class="dv-im"><span class="tag ${c}">${l}</span><span class="mono">${esc(hms(x.at))}</span></span></div>`; }).join('')}</div>` : `<p class="ink3">Inputs are written into the formula below.</p>`}
        ${d.values ? `<div class="dv-spark">${sparkline(d.values, d.op === 'mean' ? d.value : undefined, { h: 64 })}<span class="mono ink4">${d.op === 'mean' ? 'dotted line: the average' : 'window used'}</span></div>` : ''}</div></li>
      <li><span class="dv-n">2</span><div><b>Formula</b><div class="dv-f mono">${esc(d.formula)}</div></div></li>
      <li><span class="dv-n">3</span><div><b>Result</b><div class="dv-res"><span class="num">${esc(d.display)}</span>${canRun ? `<button class="btn sm" data-rerun>${icon('refresh', 's')}Re-run</button>` : ''}</div>
        ${r ? `<div class="dv-chk ${r.matched ? 'ok' : 'bad'}">${icon(r.matched ? 'check' : 'x', 's')}${r.matched ? `Re-computed independently and matched · ${esc(hms())}` : `Mismatch of ${r.diff.toPrecision(3)} · ${esc(hms())}`}</div>` : canRun ? '<div class="ink4" style="font-size:12px;margin-top:6px">Re-run recomputes the result from the inputs above and compares it.</div>' : `<div class="ink4" style="font-size:12px;margin-top:6px">${d.verified === false ? 'This block failed its check.' : 'Checked when the answer was assembled.'}</div>`}</div></li>
    </ol>
    ${d.note ? `<div class="callout info">${icon('info', 's')}<div>${esc(d.note)}</div></div>` : ''}
    ${hasAssumption ? `<div class="callout warn">${icon('alert', 's')}<div><strong>Not evidence</strong>At least one input is a research assumption. The arithmetic is checked; the assumption is not.</div></div>` : ''}`;
}
export { recompute };
