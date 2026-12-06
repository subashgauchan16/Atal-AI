// Trust centre: every privacy promise next to a check the person can run themselves, plus the files
// that back it. Readings are examples until the harness serves /rqai/egress and /rqai/attestation.
import { esc, icon, store, toast, saveFile } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { settings } from '../services/account.js';
import { EDITIONS } from '../services/sample-data.js';

const STEPS = {
  local: ['Turn Wi-Fi off on this machine.', 'Ask a question. The answer still streams.', 'Open the privacy panel: outbound connections stay at 0.', 'Download the firewall rule below and find it in Windows Defender Firewall.', 'Open Settings › Data and privacy › Audit log: it lists sources read, never your words.'],
  firm: ['Ask your IT team to block outbound traffic for the RQ server, as in the firewall rule below.', 'Ask a question from your laptop over the firm network.', 'IT reads the server’s connection list: no outbound connections during the run.', 'Export the audit log: metadata only, no questions or answers.', 'Check the monthly statement: counts only.'],
  cloud: ['Open the privacy panel and check the sealed-GPU attestation.', 'Download the attestation report below and compare its fingerprint with the published one.', 'Export your data from Settings: it decrypts only on your device.', 'Open the audit log: metadata only.', 'Read the training policy: your data is never used to train.'],
};
const NEVER = ['Your questions and answers in any log', 'Your chats on our servers in readable form', 'Your data in any training set', 'Your broker or bank keys in a model’s context', 'Any order placed on your behalf', 'Analytics, unless you switch it on'];
const PROOFS = [['Offline answer video', 'A'], ['Firewall rule export and blocked-connection test', 'B'], ['Planted-error test for the verifier', 'B'], ['400-question eval scorecard', 'C, D'], ['Training run sheets', 'C, D'], ['Firm install report', 'E'], ['Attestation report and encrypted-storage check', 'F']];

let root;
export function mount(host) { root = host; render(); root.addEventListener('change', onChange); root.addEventListener('click', onClick); return {}; }

function render() {
  const ed = EDITIONS[settings.edition], steps = STEPS[ed.id], done = store.get('trustchecks', {})[ed.id] || [];
  const cloud = ed.id === 'cloud';
  renderTop({ ruled: true, left: '<b>Trust centre</b>' });
  root.innerHTML = `<div class="page tc">
    <div class="ph"><div><h1>Check for yourself that your data stays yours</h1><p>Every promise below comes with a test you can run, and evidence that does not depend on trusting our own code.</p></div><span class="tr-ed" style="font-size:13px;padding:4px 12px">${icon(ed.icon, 's')}${esc(ed.name)}</span></div>
    <div class="tc-grid">
      <section class="card pad"><div class="sh"><h2>The promise</h2></div><p class="tc-big">${esc(ed.line)}</p>
        <dl class="cn-kv">${cloud
          ? '<dt>Sealed GPU</dt><dd>Attestation checked before each session <span class="tag">Example</span></dd><dt>Saved chats</dt><dd>Encrypted with your key</dd><dt>Readable on our servers</dt><dd>Nothing</dd>'
          : '<dt>Outbound connections</dt><dd class="num">0 <span class="tag">Example</span></dd><dt>Blocked attempts</dt><dd class="num">0</dd><dt>Firewall rule</dt><dd>On</dd>'}
          <dt>Content logs</dt><dd>None</dd><dt>Training on your data</dt><dd>Never</dd></dl></section>
      <section class="card pad"><div class="sh"><h2>Test it yourself</h2><span class="meta">${done.length} of ${steps.length} done</span></div>
        <ol class="tc-steps">${steps.map((s, i) => `<li><label><input type="checkbox" data-step="${i}" ${done.includes(i) ? 'checked' : ''}><span>${esc(s)}</span></label></li>`).join('')}</ol></section>
    </div>
    <div class="tc-grid">
      <section class="card pad"><div class="sh"><h2>What we never keep</h2></div><ul class="tc-never">${NEVER.map((n) => `<li>${icon('x', 's')}<span>${esc(n)}</span></li>`).join('')}</ul></section>
      <section class="card pad"><div class="sh"><h2>Files that back it</h2></div>
        <div class="tc-files">
          ${cloud ? '' : `<button class="btn" data-dl="rule">${icon('down', 's')}Firewall rule (PowerShell)</button>`}
          ${cloud ? `<button class="btn" data-dl="attest">${icon('down', 's')}Attestation report (example)</button>` : ''}
          <button class="btn" data-dl="facts">${icon('down', 's')}Privacy facts (JSON)</button>
        </div>
        <p class="note-line" style="margin-top:12px">${icon('info', 's')}${cloud ? 'The example report shows the fields the real one carries; it is not a real attestation.' : 'The rule blocks outbound traffic for the harness and model server programs. Run it in an administrator PowerShell; the paths assume the default install folder.'}</p></section>
    </div>
    <section class="card" style="margin-top:16px"><div class="sh" style="padding:14px 16px 0"><h2>Proof pack</h2><span class="meta">Produced as each gate passes</span></div>
      <table class="tbl pl-tbl" style="margin:6px 0 0"><thead><tr><th>Proof</th><th>Gate</th><th>Status</th></tr></thead><tbody>${PROOFS.map(([p, g]) => `<tr><td>${esc(p)}</td><td class="mono">${esc(g)}</td><td><span class="tag">${icon('clock')}Not yet produced</span></td></tr>`).join('')}</tbody></table></section>
  </div>`;
}

function onChange(e) {
  const c = e.target.closest('[data-step]');
  if (!c) return;
  const all = store.get('trustchecks', {}), ed = settings.edition, list = new Set(all[ed] || []);
  c.checked ? list.add(+c.dataset.step) : list.delete(+c.dataset.step);
  all[ed] = [...list]; store.set('trustchecks', all); render();
}

const RULE = `# Resolute AI: block outbound traffic for the harness and the model server.
# Run in PowerShell as administrator. Adjust the paths if you installed elsewhere.
New-NetFirewallRule -DisplayName "Resolute AI harness: block outbound" -Direction Outbound -Program "C:\\Program Files\\Resolute AI\\harness\\rq-harness.exe" -Action Block -Profile Any
New-NetFirewallRule -DisplayName "Resolute AI model server: block outbound" -Direction Outbound -Program "C:\\Program Files\\Resolute AI\\models\\llama-server.exe" -Action Block -Profile Any
# Check: Get-NetFirewallRule -DisplayName "Resolute AI*" | Format-Table DisplayName, Enabled, Direction, Action
`;
async function onClick(e) {
  const b = e.target.closest('[data-dl]');
  if (!b) return;
  const k = b.dataset.dl;
  if (k === 'rule') await saveFile('resolute-ai-firewall-rule.ps1', RULE, 'text/plain');
  if (k === 'facts') await saveFile('resolute-ai-privacy-facts.json', JSON.stringify({ edition: EDITIONS[settings.edition].name, promise: EDITIONS[settings.edition].line, never_kept: NEVER, content_logs: 'none', training_on_customer_data: 'never', audit_log: 'metadata only: time, desk, model, sources read, figure check, tokens', status: 'prototype: readings are examples until the harness serves them' }, null, 2));
  if (k === 'attest') await saveFile('resolute-ai-attestation-EXAMPLE.json', JSON.stringify({ EXAMPLE_ONLY: 'Not a real attestation. Shows the fields the real report carries.', gpu: 'H100-class, confidential computing mode', measurement: '<hash of the loaded software, published for comparison>', nonce: '<fresh value from the app for this session>', verdict: '<checked by the app before sending a question>' }, null, 2));
  toast('File offered for download');
}
