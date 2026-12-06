// Alerts: every price alert in one place. Set, watch and remove. Alerts watch the simulated feed
// in this session; with the harness they watch the connected feed on your machine.
import { $, esc, icon, toast } from '../lib/dom.js';
import { state, uid, emit } from '../state.js';
import { renderTop } from '../ui/shell.js';
import { INSTRUMENTS, byId, quote, fmtPx, onTick } from '../services/market.js';

let root;
export function mount(host) {
  root = host; render();
  root.addEventListener('submit', onSubmit);
  root.addEventListener('click', (e) => { const x = e.target.closest('[data-del]'); if (x) { state.alerts = state.alerts.filter((a) => a.id !== x.dataset.del); emit('alerts'); toast('Alert removed'); render(); } });
  root.addEventListener('change', (e) => { if (e.target.id === 'alInst') { const q = quote(e.target.value); $('#alLvl').value = q.price.toFixed(Math.min(4, byId[e.target.value].dp ?? 2)); } });
  const off = onTick(() => { if (state.alerts.length) drawList(); });
  return { unmount: off };
}

function row(a) {
  const i = byId[a.inst], q = quote(a.inst), dist = (a.level / q.price - 1) * 100;
  return `<tr><td><b>${esc(i.name)}</b><small class="ink4 mono" style="display:block">${esc(i.sym)}</small></td><td>${a.dir === 'above' ? 'Rises above' : 'Falls below'} <span class="num">${esc(fmtPx(i, a.level))}</span></td><td class="num">${esc(fmtPx(i, q.price))}</td>
    <td class="num ${a.fired ? '' : Math.abs(dist) < 1 ? 'warn' : 'ink3'}">${a.fired ? '—' : (dist >= 0 ? '+' : '') + dist.toFixed(2) + '%'}</td>
    <td>${a.fired ? `<span class="tag ok">${icon('check')}Fired ${esc(new Date(a.fired).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span>` : `<span class="tag">${icon('bell')}Watching</span>`}</td>
    <td><button class="ib sm" data-del="${a.id}" aria-label="Remove alert on ${esc(i.name)}">${icon('trash', 's')}</button></td></tr>`;
}
function drawList() {
  const el = $('#alList'); if (!el) return;
  el.innerHTML = state.alerts.length ? `<div class="scrollx"><table class="tbl pl-tbl"><thead><tr><th>Instrument</th><th>When</th><th>Now</th><th>Distance</th><th>Status</th><th><span class="sr">Remove</span></th></tr></thead><tbody>${state.alerts.map(row).join('')}</tbody></table></div>`
    : `<p class="st-p">No alerts yet. Set one above, or ask in the message box: “Alert me if Gold falls below 3,600”.</p>`;
}
function render() {
  renderTop({ ruled: true, left: '<b>Alerts</b>' });
  const first = state.watchlist[0] || 'ukx', q = quote(first);
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>Alerts</h1><p>Get told when a price crosses a level. Alerts only notify; Resolute AI never places trades.</p></div></div>
    <form class="card pad al-form" novalidate>
      <div class="field"><label for="alInst">Instrument</label><select class="select" id="alInst">${INSTRUMENTS.map((i) => `<option value="${i.id}" ${i.id === first ? 'selected' : ''}>${esc(i.name)} (${esc(i.sym)})</option>`).join('')}</select></div>
      <div class="field"><label for="alDir">When it</label><select class="select" id="alDir"><option value="below">Falls below</option><option value="above">Rises above</option></select></div>
      <div class="field"><label for="alLvl">Level</label><input class="input" id="alLvl" type="number" step="any" inputmode="decimal" value="${q.price.toFixed(2)}"></div>
      <button class="btn gilt" type="submit">${icon('bell', 's')}Set alert</button>
    </form>
    <section class="card" style="margin-top:16px"><div class="sh" style="padding:14px 16px 0"><h2>Your alerts</h2><span class="meta">Watching the simulated feed in this session</span></div><div id="alList" style="padding:0 8px 8px"></div></section>
  </div>`;
  drawList();
}
function onSubmit(e) {
  e.preventDefault();
  const inst = $('#alInst').value, dir = $('#alDir').value, level = parseFloat($('#alLvl').value), q = quote(inst);
  if (!Number.isFinite(level) || level <= 0) { toast('Enter a level above zero', 'err'); $('#alLvl').focus(); return; }
  if ((dir === 'below' && q.price < level) || (dir === 'above' && q.price > level)) { toast(`${byId[inst].name} is already ${dir} that level`, 'err'); return; }
  state.alerts.push({ id: uid('al'), inst, level, dir, at: new Date() });
  emit('alerts'); toast(`Alert set: ${byId[inst].name} ${dir} ${fmtPx(byId[inst], level)}`); render();
}
