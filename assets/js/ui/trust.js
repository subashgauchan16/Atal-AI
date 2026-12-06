// The trust column (v2 report, sections 05 and 07): the model and where it runs, where data goes,
// what a question may read, and memory you approve. Readings here are examples until the harness
// serves GET /rqai/model and GET /rqai/egress; each card says so.
import { $, esc, icon, store, toast } from '../lib/dom.js';
import { state, saveComposer, emit } from '../state.js';
import { READS, EDITIONS, rqById, rqLabel } from '../services/sample-data.js';
import { settings } from '../services/account.js';

const TAG = { local: ['Local', ''], public: ['Public', ''], mixed: ['Mixed', ''], 'local-only': ['Local only', 'lo'] };
const MEMORY = ['Verdict first, then the table.', 'Paper book only. No real orders.', 'Day loss limit 3%, drawdown limit 10%.'];
const PROPOSED = 'Prefers figures in pounds sterling.';

export const edition = () => EDITIONS[settings.edition] || EDITIONS.cloud;
export const readable = (id) => !(id === 'broker' && settings.edition === 'cloud');
export const readsOn = () => READS.filter((r) => readable(r.id) && state.composer.reads[r.id]).length;
export const memory = () => store.get('memory', MEMORY);

export function trustChip() {
  const e = edition();
  return `<button class="trust-chip" data-act="trust" title="Where your data goes">${icon(e.icon, 's')}<span>${esc(e.short)}</span>${settings.edition === 'cloud' ? '<span class="tc-m">your key</span>' : '<span class="tc-m">0 out</span>'}</button>`;
}

export function trustHTML() {
  const e = edition(), m = rqById(state.composer.model), cloud = settings.edition === 'cloud';
  const mem = memory(), proposed = store.get('memProposed', true) && !mem.includes(PROPOSED);
  return `<div class="trust">
    <section class="tr-card" aria-labelledby="trM">
      <div class="tr-h"><span id="trM">${icon('cpu', 's')}Model</span><span class="tr-ed">${icon(e.icon, 's')}${esc(e.short)}</span></div>
      <div class="tr-name">${esc(rqLabel(m))}</div>
      <div class="tr-sub">${icon('clock', 's')}In development · scripted preview answers</div>
      <dl class="tr-kv"><dt>Runs on</dt><dd>${esc(e.where)}</dd><dt>Base</dt><dd>${esc(m.base)}</dd><dt>Purpose</dt><dd>${esc(m.purpose)}</dd></dl>
      <div class="tr-eval"><div><span>Finance QA, 400 questions</span><b aria-label="No score yet">—</b></div><div class="tr-bar" aria-label="Not scored yet; release bar 70 percent"><em style="left:70%"></em></div><small>Not scored yet. Scores appear here after Gate C.</small></div>
    </section>
    <section class="tr-card" aria-labelledby="trN">
      <div class="tr-h"><span id="trN">${icon('globe', 's')}Where your data goes</span><span class="tag">Example</span></div>
      <p class="tr-line">${esc(e.line)}</p>
      ${cloud
        ? `<dl class="tr-kv"><dt>Sealed GPU</dt><dd class="ok">${icon('check', 's')}Attestation checked</dd><dt>Saved chats</dt><dd>Encrypted with your key</dd><dt>Content logs</dt><dd>None</dd><dt>Training on your data</dt><dd>Never</dd></dl>`
        : `<dl class="tr-kv"><dt>Outbound connections</dt><dd class="mono ok">0</dd><dt>Blocked attempts</dt><dd class="mono">0</dd><dt>Firewall rule</dt><dd class="ok">${icon('check', 's')}On</dd><dt>Content logs</dt><dd>None</dd></dl>`}
      <small class="tr-note">Prototype readings. The real panel reads ${cloud ? 'the hardware attestation report' : 'the operating system’s connection list'}, not the app’s own logs.</small>
    </section>
    <section class="tr-card" aria-labelledby="trR">
      <div class="tr-h"><span id="trR">${icon('db', 's')}Can read</span><span class="tr-count">${readsOn()} of ${READS.length}</span></div>
      <div class="tr-reads">${READS.map((r) => { const ok = readable(r.id); return `<label class="tr-read${ok ? '' : ' off'}"><input type="checkbox" data-read="${r.id}" ${ok && state.composer.reads[r.id] ? 'checked' : ''} ${ok ? '' : 'disabled'}><span class="t">${esc(r.label)}</span><span class="fr ${r.live ? 'live' : ''} ${TAG[r.tag][1]}">${r.live ? '<i></i>' : ''}${esc(ok ? r.fresh : 'Not in cloud')}</span></label>`; }).join('')}</div>
      <small class="tr-note">No order access. Resolute AI never places trades.${cloud ? ' Broker data stays in the Personal and Company editions.' : ''}</small>
    </section>
    <section class="tr-card" aria-labelledby="trY">
      <div class="tr-h"><span id="trY">${icon('memory', 's')}Memory</span><label class="switch sm"><span class="sr">Memory</span><input type="checkbox" data-mem ${state.composer.memory ? 'checked' : ''}><span class="tr"></span></label></div>
      <ul class="tr-mem">${mem.map((l, i) => `<li><span>${esc(l)}</span><button class="ib sm" data-forget="${i}" aria-label="Forget: ${esc(l)}">${icon('x', 's')}</button></li>`).join('')}</ul>
      ${proposed ? `<div class="tr-prop"><span class="lbl">Proposed from your last chat</span><p>${esc(PROPOSED)}</p><div><button class="btn sm gilt" data-mem-ok>Remember</button><button class="btn sm ghost" data-mem-no>Not this</button></div></div>` : ''}
      <small class="tr-note">Plain lines you can read and delete. Nothing is added without your yes.</small>
    </section>
  </div>`;
}

/** Wire a container that holds trustHTML(); `redraw` re-renders it in place. */
export function bindTrust(root, redraw) {
  root.addEventListener('change', (ev) => {
    const r = ev.target.closest('[data-read]');
    if (r) { state.composer.reads[r.dataset.read] = r.checked; saveComposer(); emit('composer'); redraw(); return; }
    if (ev.target.closest('[data-mem]')) { state.composer.memory = ev.target.checked; saveComposer(); emit('composer'); toast(`Memory ${state.composer.memory ? 'on' : 'off'}`); }
  });
  root.addEventListener('click', (ev) => {
    const f = ev.target.closest('[data-forget]');
    if (f) { const m = memory(); m.splice(+f.dataset.forget, 1); store.set('memory', m); redraw(); toast('Forgotten'); return; }
    if (ev.target.closest('[data-mem-ok]')) { store.set('memory', [...memory(), PROPOSED]); store.set('memProposed', false); redraw(); toast('Remembered'); return; }
    if (ev.target.closest('[data-mem-no]')) { store.set('memProposed', false); redraw(); }
  });
}

/** The same column as a sheet, for screens without room for it. */
export function openTrust() {
  const layer = $('#layer');
  layer.innerHTML = `<div class="sheet-scrim" data-close></div><aside class="trust-sheet" role="dialog" aria-modal="true" aria-label="Where your data goes"><div class="ts-h"><b>Privacy and model</b><button class="ib sm" data-close aria-label="Close">${icon('x', 's')}</button></div><div class="ts-b">${trustHTML()}</div></aside>`;
  const body = layer.querySelector('.ts-b');
  bindTrust(body, () => { body.innerHTML = trustHTML(); });
  layer.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { layer.innerHTML = ''; }));
  setTimeout(() => layer.querySelector('.trust-sheet [data-close]')?.focus(), 30);
}
