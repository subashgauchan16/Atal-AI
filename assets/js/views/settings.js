// Settings: account, security, assistant defaults, appearance, notifications, data and privacy.
// Each control says plainly when it only takes effect once the account server or RQ models are live.
import { enhanceSegs } from '../ui/okseg.js';
import { $, esc, icon, toast, store, saveFile } from '../lib/dom.js';
import { state, allAgents, saveComposer, emit } from '../state.js';
import { RQ_MODELS, rqLabel, EFFORT, RISK_PROFILES, EDITIONS, READS } from '../services/sample-data.js';
import { summary, statement, PLAN } from '../services/usage.js';
import { renderTop } from '../ui/shell.js';
import { settings, setSetting, session, isGuest, displayName, initials, updateProfile, signOut } from '../services/account.js';
import { CURRENCIES, homeCode } from '../services/currency.js';
import { AI_PLANS, aiPlan, setAiPlan, AI_NOTE } from '../services/aiplan.js';

const SECTIONS = [
  ['account', 'Account', 'user'], ['plan', 'AI plan and usage', 'coin'], ['org', 'Organisation', 'agents'], ['security', 'Security', 'lock'], ['assistant', 'Assistant', 'models'],
  ['appearance', 'Appearance', 'eye'], ['notifications', 'Notifications', 'bell'], ['privacy', 'Data and privacy', 'shield'], ['about', 'About', 'info'],
];
let root, sec = 'account', armDelete = false;

export function mount(host, arg) {
  root = host;
  try { sec = sessionStorage.getItem('rqai2:settab') || 'account'; } catch { sec = 'account'; }
  if (SECTIONS.some(([k]) => k === arg)) sec = arg;
  render();
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('submit', onSubmit);
  return {};
}

const sw = (k, on, label, dis = false) => `<label class="switch"><span class="sr">${esc(label)}</span><input type="checkbox" data-set="${k}" ${on ? 'checked' : ''} ${dis ? 'disabled' : ''}><span class="tr"></span></label>`;
const seg = (k, opts, v, label) => `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${opts.map(([id, l, dis]) => `<button type="button" role="radio" data-seg="${k}" data-v="${id}" aria-checked="${v === id}" ${dis ? 'disabled title="Coming soon"' : ''}>${esc(l)}</button>`).join('')}</div>`;
const sel = (k, opts, v, label) => `<select class="select st-sel" data-set="${k}" aria-label="${esc(label)}">${opts.map(([id, l]) => `<option value="${esc(id)}" ${v === id ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const row = (title, desc, ctl, extra = '') => `<div class="st-row${extra}"><div class="st-t"><b>${title}</b>${desc ? `<span>${desc}</span>` : ''}</div><div class="st-c">${ctl}</div></div>`;
const card = (title, body, foot = '') => `<section class="card st-card"><h3>${title}</h3>${body}${foot ? `<p class="st-foot">${foot}</p>` : ''}</section>`;
const later = (t) => `<span class="tag">${icon('clock')}${t}</span>`;

function body() {
  const s = session(), guest = isGuest(), c = state.composer;
  if (sec === 'account') return guest
    ? card('You are exploring the demo', `<p class="st-p">Create an account to keep your research, watchlist and settings under your name.</p><button class="btn gilt" data-act="signup">${icon('user', 's')}Create an account</button> <button class="btn" data-act="signin">Sign in</button>`)
    : card('Profile', `<form class="st-form" data-form="profile" novalidate>
        <div class="st-prof"><span class="av lg">${esc(initials())}</span><div><b>${esc(displayName())}</b><span>${esc(s.email)}</span></div></div>
        <div class="field"><label for="stName">Full name</label><input class="input" id="stName" autocomplete="name" value="${esc(s.name)}"></div>
        <div class="field"><label for="stEmail">Email</label><input class="input" id="stEmail" value="${esc(s.email)}" readonly aria-describedby="stEmailH"><div class="au-hint" id="stEmailH">Changing your email needs the account server, which is planned.</div></div>
        <div><button class="btn gilt" type="submit">Save changes</button></div></form>`)
      + card('Setup', row('Run setup again', 'Goals, the three risk questions, your money and your starting model.', `<button class="btn" data-act="setup">${icon('target', 's')}Run setup</button>`))
      + card('Password', row('Password', 'Last changed when you created the account.', `<button class="btn" data-act="pw">Change password</button>`))
      + card('Delete account', row('Delete your account', 'Removes your profile, research history, watchlist and settings from this browser. This cannot be undone.', `<button class="btn ${armDelete ? 'danger-solid' : 'danger'}" data-act="delete">${armDelete ? 'Click again to delete' : 'Delete account'}</button>`), '', ' st-danger');
  if (sec === 'plan') return planBody();
  if (sec === 'org') return orgBody();
  if (sec === 'security') return card('Signing in',
      row('Two-step verification', 'Ask for a 6-digit code from an authenticator app after your password.', sw('twoStep', settings.twoStep, 'Two-step verification', guest))
      + row('Passkeys', 'Sign in with Face ID, Touch ID, Windows Hello or a security key instead of a password.', `<button class="btn" data-act="passkey">${icon('plus', 's')}Add a passkey</button>`)
      + row('Sign-in alerts', 'Email me when my account is signed in on a new device.', sw('loginAlerts', settings.loginAlerts, 'Sign-in alerts', guest)),
      guest ? 'Create an account to use these.' : 'Prototype: the 6-digit step runs in this browser and accepts any digits. Passkeys and alert emails need the account server.')
    + card('Where you are signed in', `<div class="st-dev">${icon('laptop')}<div><b>${esc(device())}</b><span>This browser · signed in ${esc(since(s?.at))}</span></div><span class="tag ok">${icon('check')}Current</span></div>`
      + row('Sign out', 'End the session in this browser.', `<button class="btn" data-act="signout">${icon('out', 's')}Sign out</button>`));
  if (sec === 'assistant') return card('Defaults for new research',
      row('Model', 'Higher numbers are planned as larger models with more knowledge.', sel('model', RQ_MODELS.map((m) => [m.id, `${rqLabel(m)} · ${m.purpose}`]), c.model, 'Default model'))
      + row('Agent', 'The analyst lens new questions start with.', sel('agent', allAgents().map((a) => [a.id, a.name]), c.agent, 'Default agent'))
      + row('Reasoning effort', 'Higher effort gives deeper, better-checked answers and takes longer.', sel('effort', EFFORT.map((e) => [e.id, `${e.label} · ${e.time}`]), c.effort, 'Reasoning effort'))
      + row('Extended thinking', 'Plan before answering.', sw('think', c.think, 'Extended thinking'))
      + row('Risk profile', 'Frames answers to your situation.', sel('risk', RISK_PROFILES.map((r) => [r.id, r.label]), c.risk, 'Risk profile'))
      + row('Memory', 'Let answers use your risk profile, watchlist and portfolio.', sw('memory', c.memory, 'Memory')),
      'These also change the controls under the message box.')
    + card('Answer style', row('Length', 'How much detail answers give by default.', seg('answerLength', [['brief', 'Brief'], ['balanced', 'Balanced'], ['detailed', 'Detailed']], settings.answerLength, 'Answer length')),
      'Saved now; it takes effect when the RQ models serve. The scripted preview has one length.');
  if (sec === 'appearance') return card('Look and motion',
      row('Theme', 'Resolute AI is designed dark first.', seg('theme', [['dark', 'Dark'], ['light', 'Light', true]], 'dark', 'Theme'))
      + row('Motion', 'Reduce turns off the turning rings and other animation.', seg('motion', [['system', 'Follow system'], ['reduce', 'Reduce']], settings.motion, 'Motion'))
      + row('Opening animation', 'The mandala that assembles around the logo when you open the app.', sw('intro', settings.intro, 'Opening animation'))
      + row('Home crest', 'The emblem and mandala above the greeting.', sw('crest', settings.crest, 'Home crest')))
    + card('Language and region',
      row('Language', 'Turn on the Nepali language pack in Plugins to show menus and greetings in Nepali. Answers stay in English for now.', `<a class="btn" href="#plugins">${icon('grid', 's')}Language pack</a>`)
      + row('Your currency', 'The currency of your account: balances, your statement, payments you send and card limits. Amounts are shown in it, not converted. Investments keep their own currencies and are valued in pounds.', sel('currency', CURRENCIES.map((c) => [c.code, `${c.name} (${c.code}, ${c.sym.trim()})`]), homeCode(), 'Your currency')));
  if (sec === 'notifications') return card('In the app',
      row('Price alerts', 'Show a notice when an alert you set is triggered.', sw('notifyAlerts', settings.notifyAlerts, 'Price alerts'))
      + row('Forecast results', 'Show a notice when a tracked forecast comes true or misses.', sw('notifyForecasts', settings.notifyForecasts, 'Forecast results')))
    + card('By email', row('Weekly digest', 'A Monday summary of your watchlist and forecasts.', later('Planned')));
  if (sec === 'privacy') return card('Your data',
      row('Market data', 'This build uses a simulated feed. Live data will come from your own data-provider account.', `<span class="tag sim">${icon('flask')}Simulated</span>`)
      + row('Data-provider keys', 'Keys will go straight into an encrypted vault that no model or agent can read. Live market data stays on your device and is only read by a local model.', later('Not in the prototype'))
      + row('Usage analytics', 'Share anonymous usage to help improve Resolute AI. Nothing is collected in the prototype.', sw('analytics', settings.analytics, 'Usage analytics')))
    + card('Chats and memory',
      row('Keep saved chats', 'Chats older than this are deleted from this device. Unsaved runs are never written down.', seg('retention', [['30', '30 days'], ['90', '90 days'], ['365', '1 year'], ['never', 'Don’t save']], settings.retention, 'Keep saved chats'))
      + row('Delete all chats', 'Removes every research thread from this device now.', `<button class="btn danger" data-act="delchats">${icon('trash', 's')}Delete all</button>`)
      + row('Encryption at rest', settings.edition === 'cloud' ? 'Chats and memory are encrypted on your device with your key; the server stores ciphertext only.' : 'Stores and chats sit on an encrypted volume; keys live in the operating system’s vault.', `<span class="tag">${icon('lock')}${settings.edition === 'cloud' ? 'Your key' : 'Encrypted volume'} · planned</span>`))
    + card('Audit log', auditTable(), 'Metadata only: when, which desk and model, which sources were read, the figure check and the token count. Never your question or the answer.')
    + card('Export and clear', row('Export your data', 'Download your research history, watchlist, portfolio and settings as a JSON file.', `<button class="btn" data-act="export">${icon('down', 's')}Export</button>`)
      + row('Clear data on this device', 'Removes everything Resolute AI keeps in this browser and signs you out.', `<button class="btn danger" data-act="clear">Clear data</button>`));
  if (sec === 'about') return card('Edition', row('Preview the app as', 'The same app ships in three editions. Switch to see how the privacy panel, sign-in and plan screens change.', seg('edition', Object.values(EDITIONS).map((e) => [e.id, e.name]), settings.edition, 'Edition')), 'Prototype control: a real installation is one edition, fixed when it is installed.')
    + card('Resolute AI', `<dl class="kv">
      <dt>Version</dt><dd class="mono">0.6.0-preview</dd><dt>Made by</dt><dd>Resolute Quant</dd><dt>Edition</dt><dd>${esc(EDITIONS[settings.edition].name)}</dd><dt>Models</dt><dd>RQ-Gyan 2.0 to RQ-Bodhi 4.0 (in development)</dd><dt>Answers today</dt><dd>Scripted preview over simulated data</dd></dl>
      <div class="st-links"><a class="btn" href="#models">${icon('models', 's')}About the models</a><a class="btn" href="#diagnostics">${icon('pulse', 's')}Diagnostics</a><button class="btn" data-act="what">${icon('info', 's')}What’s real</button></div>`,
      'Resolute AI gives research and education, not personal financial advice.');
  return '';
}

function render() {
  renderTop({ ruled: true, left: '<b>Settings</b>' });
  root.innerHTML = `<div class="page settings-pg">
    <div class="ph"><div><h1>Settings</h1><p>${isGuest() ? 'You are exploring the demo without an account.' : `Signed in as ${esc(session()?.email || '')}.`}</p></div></div>
    <div class="st-grid">
      <nav class="st-nav" aria-label="Settings sections">${SECTIONS.map(([id, l, ic]) => `<button type="button" data-sec="${id}" ${sec === id ? 'aria-current="page"' : ''}>${icon(ic, 's')}<span>${l}</span></button>`).join('')}</nav>
      <div class="st-body">${body()}</div>
    </div></div>`;
  enhanceSegs(root);
}

function device() {
  const u = navigator.userAgent;
  const b = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : 'Browser';
  const o = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Mac OS X/.test(u) ? 'macOS' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : '';
  return o ? `${b} on ${o}` : b;
}
function since(t) { if (!t) return 'just now'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }

const COMPOSER = new Set(['model', 'agent', 'effort', 'think', 'risk', 'memory']);
function onChange(e) {
  const t = e.target.closest('[data-set]');
  if (!t) return;
  const k = t.dataset.set, v = t.type === 'checkbox' ? t.checked : t.value;
  if (COMPOSER.has(k)) { state.composer[k] = v; saveComposer(); emit('composer'); toast('Saved'); return; }
  setSetting(k, v);
  if (k === 'currency') { emit('all'); toast(`Currency set to ${v}`); return; }
  toast('Saved');
}

function onSubmit(e) {
  e.preventDefault();
  if (e.target.dataset.form === 'profile') {
    const n = $('#stName').value.trim();
    if (!n) { toast('Enter your name', 'err'); $('#stName').focus(); return; }
    updateProfile({ name: n }); emit('profile'); render(); toast('Profile saved');
  }
}

function onClick(e) {
  const s = e.target.closest('[data-sec]');
  if (s) { sec = s.dataset.sec; armDelete = false; try { sessionStorage.setItem('rqai2:settab', sec); } catch { /* ignore */ } render(); root.querySelector(`[data-sec="${sec}"]`)?.focus(); return; }
  const g = e.target.closest('[data-seg]');
  if (g && !g.disabled) { setSetting(g.dataset.seg, g.dataset.v); if (g.dataset.seg === 'aiPlan') { if (g.dataset.v === 'free' && state.composer.model !== 'gyan') { state.composer.model = 'gyan'; saveComposer(); } toast(g.dataset.v === 'plus' ? 'AI Plus on (demo). Nothing was charged.' : 'Back on AI Free'); } if (g.dataset.seg === 'edition') { emit('all'); toast(`Previewing the ${EDITIONS[g.dataset.v].name} edition`); return; } render(); toast('Saved'); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const k = a.dataset.act;
  if (k === 'pw') toast('Password changes need the account server, which is planned');
  if (k === 'passkey') toast('Passkeys are planned for when the account server is live');
  if (k === 'signout') { window.dispatchEvent(new CustomEvent('rq:signout')); }
  if (k === 'signin' || k === 'signup') window.dispatchEvent(new CustomEvent('rq:signin', { detail: k }));
  if (k === 'what') document.querySelector('#top [data-act="what"]')?.click();
  if (k === 'export') exportData();
  if (k === 'delete') {
    if (!armDelete) { armDelete = true; render(); setTimeout(() => { if (armDelete) { armDelete = false; if (sec === 'account' && root.isConnected) render(); } }, 5000); return; }
    wipe(); toast('Account deleted from this browser');
  }
  if (k === 'clear') wipe();
  if (k === 'delchats') { state.convs.splice(0); emit('convs'); render(); toast('All chats deleted from this device'); }
  if (k === 'topup') toast('Top-ups go through the payment provider once billing is live');
  if (k === 'licence') toast('Prototype: licence files are checked offline against Resolute Quant’s public key in the real build');
  if (k === 'statement') { download(`resolute-usage-statement-${statement().period}.json`, statement()); toast('Statement downloaded: counts only'); }
  if (k === 'setup') window.dispatchEvent(new CustomEvent('rq:setup'));
  if (k === 'audit') { const rows = AUDIT(); saveFile(`resolute-audit-${new Date().toISOString().slice(0, 10)}.csv`, 'when,team,person,desk,model,sources,tokens,credits\n' + rows.map((r) => r.join(',')).join('\n'), 'text/csv'); toast('Audit log downloaded: counts and names only, no questions or answers'); }
  if (k === 'sso') toast('Company sign-in connects to your firm’s own login once the account server is live');
}

function download(name, obj) { return saveFile(name, JSON.stringify(obj, null, 2)); }

const cr = (n) => n.toLocaleString('en-GB', { maximumFractionDigits: 1 });
function planBody() {
  const s = summary(), cloud = settings.edition === 'cloud', pct = Math.min(100, s.used / s.allowance * 100);
  const max = Math.max(1, ...s.byModel.map((m) => m.credits));
  const meter = `<div class="pl-meter"><div class="pl-top"><div><b>${cr(s.left)}</b><span> credits left of ${cr(s.allowance)}</span></div><span class="ink3">${cr(s.used)} used this month · renews on the 1st</span></div><div class="pl-bar"><i style="width:${pct}%"></i></div></div>`;
  const models = `<table class="tbl pl-tbl"><thead><tr><th>Model</th><th>Multiplier</th><th>Answers</th><th>Tokens</th><th style="text-align:left;width:34%">Credits this month</th></tr></thead><tbody>${s.byModel.map((m) => `<tr><td><b>${esc(m.name)} ${esc(m.version)}</b></td><td class="mono">${m.mult}×</td><td class="mono">${m.answers}</td><td class="mono">${m.tokens.toLocaleString('en-GB')}</td><td style="text-align:left"><span class="pl-row"><i style="width:${m.credits / max * 100}%"></i><span class="mono">${cr(m.credits)}</span></span></td></tr>`).join('')}</tbody></table>`;
  const head = card(cloud ? `AI plan · ${PLAN.name}` : `${EDITIONS[settings.edition].name} licence · ${PLAN.name}`, row('Your AI plan', `Sets the RQ model and monthly credits. ${AI_NOTE}`, seg('aiPlan', AI_PLANS.map((p) => [p.id, p.name]), aiPlan().id, 'AI plan')) + meter
    + row('How credits are spent', 'Each answer spends its tokens ÷ 1,000 × the model’s multiplier. The meter keeps counts only, never your words.', `<span class="tag">Illustrative rates</span>`)
    + (cloud
      ? row('Top up', 'Add credits for this month. Payment goes through the payment provider; card details never reach Resolute Quant.', `<button class="btn" data-act="topup">${icon('plus', 's')}Top up</button>`)
        + row('At the limit', 'What happens when credits run out.', seg('cap', [['stop', 'Stop'], ['ask', 'Ask me'], ['topup', 'Auto top-up']], settings.cap, 'At the limit'))
      : row('Licence file', 'Credits arrive as a file signed by Resolute Quant and are checked offline. Nothing connects out.', `<button class="btn" data-act="licence">${icon('file', 's')}Load licence file</button>`)
        + row('Monthly statement', 'A signed file of counts (tokens, model, credits) that your admin reviews and sends. It holds no questions or answers.', `<button class="btn" data-act="statement">${icon('down', 's')}Export statement</button>`)),
    'Usage history before today is invented sample data for the prototype.') + `<div style="margin:-4px 0 16px"><a class="btn" href="#plans">${icon('coin', 's')}Compare AI plans</a></div>`;
  return head + card('Usage by model, this month', models) + (cloud ? card('Invoices', `<p class="st-p">No invoices yet. They appear here once billing is live.</p>`) : '');
}

function orgBody() {
  if (settings.edition !== 'firm') return card('Organisation', `<p class="st-p">Organisation settings belong to the Company edition, installed on a firm’s own servers.</p><button class="btn" data-seg="edition" data-v="firm">Preview the Company edition</button>`);
  const people = [['Example Admin', 'IT and security', 'Admin'], ['Example Analyst', 'Equity research', 'Member'], ['Example Quant', 'Quant research', 'Member'], ['Example Risk Lead', 'Risk', 'Member']];
  const teams = [['Equity research', 'Book, Risk, Filings, Macro', 'Gyan to Pragya', '4,000'], ['Quant research', 'Book, Risk, Models, Broker', 'Tarka, Pragya', '6,000'], ['Risk', 'Book, Risk, Models', 'Gyan, Jyoti', '2,000']];
  return adminDash() + card('Sign-in', row('Company sign-in', 'Staff sign in with the firm’s own login: Microsoft Entra, Okta or Google Workspace (OIDC or SAML).', `<button class="btn" data-act="sso">${icon('lock', 's')}Connect sign-in</button>`), 'Planned: connects when the account server is live.')
    + card('People', `<table class="tbl pl-tbl"><thead><tr><th>Name</th><th>Team</th><th>Role</th></tr></thead><tbody>${people.map(([n, t, r]) => `<tr><td><b>${n}</b></td><td>${t}</td><td>${r}</td></tr>`).join('')}</tbody></table>`, 'Invented example people.')
    + card('Teams: sources, models and budgets', `<table class="tbl pl-tbl"><thead><tr><th>Team</th><th>May read</th><th>Models</th><th>Credits a month</th></tr></thead><tbody>${teams.map(([t, r, m, b]) => `<tr><td><b>${t}</b></td><td>${r}</td><td>${m}</td><td class="mono">${b}</td></tr>`).join('')}</tbody></table>`, 'The policy gate enforces each team’s sources on every tool call.')
    + card('Firm policy', row('Chat retention', 'Applies to everyone in the firm.', seg('retention', [['30', '30 days'], ['90', '90 days'], ['365', '1 year'], ['never', 'Don’t save']], settings.retention, 'Firm retention'))
      + row('Updates', 'Signed offline packages, checked and installed by your IT team. No remote access unless you grant it.', `<span class="tag">${icon('server')}Offline updates</span>`));
}

function auditTable() {
  const runs = state.convs.flatMap((c) => c.msgs.filter((m) => m.role === 'ai' && m.meta?.at).map((m) => m)).sort((a, b) => +new Date(b.meta.at) - +new Date(a.meta.at)).slice(0, 8);
  if (!runs.length) return '<p class="st-p">No runs yet.</p>';
  const agentName = (id) => allAgents().find((a) => a.id === id)?.name || id;
  return `<div class="scrollx"><table class="tbl pl-tbl"><thead><tr><th>When</th><th>Desk</th><th>Model</th><th>Sources read</th><th>Figures</th><th>Tokens</th></tr></thead><tbody>${runs.map((m) => `<tr><td class="mono">${new Date(m.meta.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td><td>${esc(agentName(m.meta.agent))}</td><td>${esc(rqLabel(RQ_MODELS.find((x) => x.id === m.meta.model) || RQ_MODELS[0]))}</td><td>${m.meta.sources?.length || 0}</td><td class="mono">${m.meta.check ? `${m.meta.check.matched}/${m.meta.check.figures}` : '—'}</td><td class="mono">${m.meta.tokens ? m.meta.tokens.toLocaleString('en-GB') : '—'}</td></tr>`).join('')}</tbody></table></div>`;
}

function exportData() {
  const data = { app: 'Resolute AI', version: '0.6.0-preview', exported: new Date().toISOString(), profile: isGuest() ? null : { name: session()?.name, email: session()?.email },
    settings, composer: (({ model, agent, effort, think, risk, memory }) => ({ model, agent, effort, think, risk, memory }))(state.composer),
    watchlist: state.watchlist, portfolio: store.get('holdings', null),
    research: state.convs.map((c) => ({ title: c.title, saved: !!c.saved, messages: c.msgs.map((m) => ({ role: m.role, at: m.at || m.meta?.at, text: m.role === 'user' ? m.text : undefined, blocks: m.role === 'ai' ? m.blocks?.length : undefined })) })) };
  saveFile(`resolute-ai-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2));
  toast('Export downloaded');
}

function wipe() {
  try { Object.keys(localStorage).filter((k) => k.startsWith('rqai2:')).forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
  signOut();
  location.hash = 'home';
  location.reload();
}

// Company admin: credits by team against budget, warnings, and an audit export. Invented example figures.
const TEAMS = [['Equity research', 4000, 3120], ['Quant research', 6000, 5710], ['Risk', 2000, 840]];
const AUDIT = () => {
  const people = ['Example Analyst', 'Example Quant', 'Example Risk Lead'], teams = ['Equity research', 'Quant research', 'Risk'], desks = ['Equity analyst', 'Quant desk', 'Risk desk'], mods = [['RQ-Jyoti 2.5', 1.25], ['RQ-Tarka 3.0', 3], ['RQ-Pragya 3.5', 3.5]];
  return Array.from({ length: 24 }, (_, i) => { const k = i % 3, tok = 1800 + ((i * 937) % 4200), [m, x] = mods[(i + k) % 3]; return [new Date(Date.now() - i * 3.7e6).toISOString(), teams[k], people[k], desks[k], m, k === 1 ? 'book;risk;models;broker' : 'book;risk;filings', tok, (tok / 1000 * x).toFixed(1)]; });
};
function adminDash() {
  const tot = TEAMS.reduce((a, t) => a + t[2], 0), bud = TEAMS.reduce((a, t) => a + t[1], 0);
  const warn = TEAMS.filter(([, b, u]) => u / b >= 0.85);
  return card('Usage this month', `<div class="adm-k"><div><span class="lbl">Credits used</span><b class="num">${tot.toLocaleString('en-GB')}</b><small class="ink4">of ${bud.toLocaleString('en-GB')} budgeted</small></div><div><span class="lbl">Active people</span><b class="num">4</b><small class="ink4">of 4 seats</small></div><div><span class="lbl">Runs</span><b class="num">1,284</b><small class="ink4">all on your servers</small></div></div>
    <div class="adm-bars" role="list">${TEAMS.map(([t, b, u]) => { const p = Math.min(100, u / b * 100); return `<div class="adm-r" role="listitem"><span>${esc(t)}</span><div class="pl-bar adm-bar"><i style="width:${p}%;${p >= 85 ? 'background:var(--warn)' : ''}"></i></div><span class="num ink3">${u.toLocaleString('en-GB')} / ${b.toLocaleString('en-GB')}</span></div>`; }).join('')}</div>
    ${warn.map(([t, b, u]) => `<div class="callout warn" style="margin-top:10px">${icon('alert', 's')}<div><strong>${esc(t)} has used ${Math.round(u / b * 100)}% of its budget</strong>At this rate it runs out before the month ends. Raise the budget or let the team lead approve overruns.</div></div>`).join('')}`
    + row('Audit log', 'Who ran which desk, with which model, reading which sources, and how many tokens. No questions or answers are kept.', `<button class="btn" data-act="audit">${icon('down', 's')}Export CSV</button>`),
    'Invented example figures. The real dashboard reads the firm’s own usage meter on its servers.');
}
