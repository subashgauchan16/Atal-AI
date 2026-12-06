// Plugins page: switch optional packs on or off. Each card shows what the plugin reads, whether it
// uses the network, and what it adds, before you turn it on.
import { esc, icon, toast } from '../lib/dom.js';
import { emit } from '../state.js';
import { renderTop } from '../ui/shell.js';
import { PLUGINS, enabled, setPlugin } from '../services/plugins.js';

let root;
export function mount(host) { root = host; render(); root.addEventListener('change', onChange); return {}; }

function render() {
  renderTop({ ruled: true, left: '<b>Plugins</b>' });
  const ready = PLUGINS.filter((p) => p.status === 'ready'), planned = PLUGINS.filter((p) => p.status !== 'ready');
  const card = (p) => `<article class="pg-card${enabled(p.id) ? ' on' : ''}">
    <div class="pg-h"><span class="cn-i">${icon(p.icon, 's')}</span><div><b>${esc(p.name)}</b><small>${esc(p.by)} · ${esc(p.version)}</small></div>
      ${p.status === 'ready' ? `<label class="switch"><span class="sr">${enabled(p.id) ? 'Turn off' : 'Turn on'} ${esc(p.name)}</span><input type="checkbox" data-plug="${p.id}" ${enabled(p.id) ? 'checked' : ''}><span class="tr"></span></label>` : `<span class="tag">${icon('clock')}Planned · ${esc(p.gate)}</span>`}</div>
    <p>${esc(p.what)}</p>
    <dl class="cn-kv"><dt>Reads</dt><dd>${esc(p.reads.join(', '))}</dd><dt>Network</dt><dd>${esc(p.network)}</dd><dt>Adds</dt><dd>${esc(p.adds)}</dd>${p.needs ? `<dt>Needs</dt><dd>${esc(p.needs)}</dd>` : ''}</dl>
  </article>`;
  root.innerHTML = `<div class="page">
    <div class="ph"><div><h1>Plugins</h1><p>Optional packs that add features. Each one says what it reads and whether it touches the network before you switch it on. Plugins never get order access or your keys.</p></div></div>
    <div class="cn-list">${ready.map(card).join('')}</div>
    <h2 class="cn-sec">Coming with the harness</h2>
    <div class="cn-list">${planned.map(card).join('')}</div>
    <p class="note-line">${icon('info', 's')}Third-party plugins are planned after Gate E, each reviewed against the same data tags and policy gate.</p>
  </div>`;
}

function onChange(e) {
  const s = e.target.closest('[data-plug]');
  if (!s) return;
  const p = PLUGINS.find((x) => x.id === s.dataset.plug);
  setPlugin(p.id, s.checked);
  toast(`${p.name} ${s.checked ? 'on' : 'off'}`);
  emit('all');
}
