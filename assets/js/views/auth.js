// Sign in, create account, reset password and two-step code. Prototype: no account server.
// Nothing typed into a password or code field is stored or sent; it is checked for format only.
import { esc, icon, toast } from '../lib/dom.js';
import { mandalaSVG } from '../ui/mandala.js';
import { EMAIL_RE, signIn, createAccount, startGuest, passwordScore, settings } from '../services/account.js';
import { CURRENCIES, codeForCountry, setHome, homeCode } from '../services/currency.js';
import { cityCountry, COUNTRIES, citiesIn } from '../services/rewards.js';
import { mountOk, OK_FONT } from '../ui/originkit.js';

let host = null, done = null, mode = 'signin', pending = null, lastEmail = '';

export function showAuth(onDone, start = 'signin') {
  done = onDone; mode = start;
  if (!host) {
    host = document.createElement('div');
    host.id = 'auth';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.setAttribute('aria-labelledby', 'auH');
    document.body.appendChild(host);
    host.addEventListener('submit', onSubmit);
    host.addEventListener('click', onClick);
    host.addEventListener('input', onInput); host.addEventListener('change', (e) => { if (e.target.id === 'ccy') e.target.dataset.touched = '1'; });
    host.addEventListener('keydown', onKey);
    host.addEventListener('paste', onPaste);
  }
  document.querySelector('#app').inert = true;
  render();
}

function close() {
  host?.remove(); host = null;
  document.querySelector('#app').inert = false;
  done?.();
}

const brand = () => `<aside class="au-brand" aria-hidden="true">
    <div class="au-md">${mandalaSVG({ size: 900, r0: 104, topo: true, id: 'au' })}<img src="assets/brand/emblem-512.png" alt="" width="168" height="168"><span class="boot-cap au-cap">Powered by Resolute Quant</span></div>
    <div class="au-word"><div class="au-name">RESOLUTE <span>AI</span></div><div class="au-tag"><i></i>INTELLIGENCE WITH PURPOSE<i></i></div></div>
    <p class="au-by">Powered by the RQ models from Resolute Quant</p>
  </aside>`;

const field = ({ id, label, type = 'text', auto, value = '', hint = '', extra = '', list = '' }) => `<div class="field">
    <label for="${id}">${label}</label>
    <div class="au-inp">${`<input class="input" id="${id}" name="${id}" type="${type}" autocomplete="${auto}" value="${esc(value)}" ${list ? `list="${list}"` : ''} ${hint ? `aria-describedby="${id}-h"` : ''} spellcheck="false" ${type === 'email' ? 'inputmode="email" autocapitalize="off"' : ''}>`}${type === 'password' ? `<button type="button" class="ib sm au-eye" data-eye="${id}" aria-label="Show password" aria-pressed="false">${icon('eye', 's')}</button>` : ''}</div>
    ${extra}
    <div class="au-err" id="${id}-e" role="alert"></div>${hint ? `<div class="au-hint" id="${id}-h">${hint}</div>` : ''}
  </div>`;

// Suggestions for the home-city field: cities in Nepal and the UK, where Resolute starts. Any city can
// be typed; only cities with a card design unlock one.
const CITIES = ['Kathmandu', 'Pokhara', 'Lalitpur', 'Bhaktapur', 'Biratnagar', 'Bharatpur', 'Birgunj', 'Butwal', 'Dharan', 'Itahari', 'Hetauda', 'Janakpur', 'Nepalgunj', 'Dhangadhi',
  'London', 'Manchester', 'Birmingham', 'Leeds', 'Liverpool', 'Bristol', 'Reading', 'Aldershot', 'Glasgow', 'Edinburgh', 'Cardiff', 'Belfast'];

const note = `<p class="au-note">${icon('flask', 's')}<span>Prototype: there is no account server yet. Passwords and codes are checked for format only and are never stored or sent.</span></p>`;

function view() {
  if (mode === 'signin') return `<h1 id="auH">Welcome back</h1><p class="au-sub">Sign in to Resolute AI.</p>
    <form class="au-form" data-form="signin" novalidate>
      ${field({ id: 'email', label: 'Email', type: 'email', auto: 'username', value: lastEmail })}
      ${field({ id: 'password', label: 'Password', type: 'password', auto: 'current-password', extra: '<button type="button" class="au-link au-forgot" data-go="reset">Forgot password?</button>' })}
      <button class="btn gilt au-go" type="submit">Sign in</button>
    </form>
    <div class="au-or"><span>or</span></div>
    <button class="btn au-alt" type="button" data-act="passkey">${icon('lock', 's')}Sign in with a passkey</button>
    <button class="btn au-alt" type="button" data-go="sso">${icon('server', 's')}Sign in with your company</button>
    <p class="au-swap">New to Resolute AI? <button class="au-link" data-go="signup">Create an account</button></p>
    <p class="au-swap"><button class="au-link quiet" data-act="guest">Explore the demo without an account</button></p>${note}`;
  if (mode === 'signup') return `<h1 id="auH">Create your account</h1><p class="au-sub">Research markets and your money with the RQ models.</p>
    <form class="au-form" data-form="signup" novalidate>
      ${field({ id: 'name', label: 'Full name', auto: 'name' })}
      ${field({ id: 'email', label: 'Email', type: 'email', auto: 'email', value: lastEmail })}
      <div class="field"><label for="country">Country</label><select class="input select au-sel" id="country" name="country" aria-describedby="country-h">${COUNTRIES.map((c, i) => `<option value="${esc(c.name)}" ${i === 0 ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><div class="au-hint" id="country-h">You get this country’s card line-up, and its currency.</div></div>
      ${field({ id: 'city', label: 'Home city (optional)', auto: 'address-level2', list: 'au-cities', hint: 'Your home goes in your Passport, and its card is yours from day one. Other places are earned by using your card there.' })}
      <datalist id="au-cities">${citiesIn(COUNTRIES[0].name).map((c) => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="field"><label for="ccy">Your currency</label><select class="input select au-sel" id="ccy" name="ccy" aria-describedby="ccy-h">${CURRENCIES.map((c) => `<option value="${c.code}" ${c.code === homeCode() ? 'selected' : ''}>${esc(c.name)} (${c.code}, ${esc(c.sym.trim())})</option>`).join('')}</select><div class="au-hint" id="ccy-h">The currency of your account and payments. You can change it later in Settings.</div></div>
      ${field({ id: 'password', label: 'Password', type: 'password', auto: 'new-password', hint: 'At least 12 characters. A short phrase is easier to remember.', extra: '<div class="au-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="au-strength" id="pwS" aria-live="polite"></div>' })}
      <label class="au-check"><input type="checkbox" name="terms"><span>I agree to the <button type="button" class="au-link" data-act="terms">Terms</button> and <button type="button" class="au-link" data-act="terms">Privacy Policy</button>.</span></label>
      <label class="au-check"><input type="checkbox" name="advice"><span>I understand Resolute AI gives research and education, not personal financial advice.</span></label>
      <div class="au-err" id="checks-e" role="alert"></div>
      <button class="btn gilt au-go" type="submit">Create account</button>
    </form>
    <p class="au-swap">Already have an account? <button class="au-link" data-go="signin">Sign in</button></p>${note}`;
  if (mode === 'sso') return `<button class="au-back au-link" data-go="signin">${icon('chevl', 's')}Back to sign in</button>
    <h1 id="auH">Sign in with your company</h1><p class="au-sub">Use your work email. We send you to your firm’s own sign-in page (Microsoft Entra, Okta or Google Workspace).</p>
    <form class="au-form" data-form="sso" novalidate>
      ${field({ id: 'email', label: 'Work email', type: 'email', auto: 'username', value: lastEmail })}
      <button class="btn gilt au-go" type="submit">Continue</button>
    </form>
    <p class="au-note">${icon('flask', 's')}<span>Prototype: no company sign-in is connected, so this continues as that email. In the Company edition your firm controls who can sign in.</span></p>`;
  if (mode === 'reset') return `<button class="au-back au-link" data-go="signin">${icon('chevl', 's')}Back to sign in</button>
    <h1 id="auH">Reset your password</h1><p class="au-sub">Enter your email and we will send a link to choose a new password.</p>
    <form class="au-form" data-form="reset" novalidate>
      ${field({ id: 'email', label: 'Email', type: 'email', auto: 'email', value: lastEmail })}
      <button class="btn gilt au-go" type="submit">Send reset link</button>
    </form>${note}`;
  if (mode === 'sent') return `<div class="au-ok">${icon('check')}</div><h1 id="auH">Check your email</h1>
    <p class="au-sub">If an account exists for <b>${esc(lastEmail)}</b>, a reset link is on its way. The link expires in 30 minutes.</p>
    <p class="au-note">${icon('flask', 's')}<span>Prototype: no email is actually sent.</span></p>
    <button class="btn au-alt" data-go="signin">Back to sign in</button>`;
  if (mode === 'code') return `<button class="au-back au-link" data-go="signin">${icon('chevl', 's')}Back</button>
    <h1 id="auH">Two-step verification</h1><p class="au-sub">Enter the 6-digit code from your authenticator app for <b>${esc(lastEmail)}</b>.</p>
    <form class="au-form" data-form="code" novalidate>
      <div class="au-code" role="group" aria-label="6-digit code">${[0, 1, 2, 3, 4, 5].map((k) => `<input class="input" inputmode="numeric" maxlength="1" pattern="[0-9]" ${k === 0 ? 'autocomplete="one-time-code"' : 'autocomplete="off"'} aria-label="Digit ${k + 1}" data-d="${k}">`).join('')}</div>
      <div class="au-err" id="code-e" role="alert"></div>
      <button class="btn gilt au-go" type="submit">Verify</button>
    </form>
    <p class="au-note">${icon('flask', 's')}<span>Prototype: any 6 digits are accepted. Two-step verification is switched on in Settings › Security.</span></p>`;
  return '';
}

function render() {
  host.innerHTML = `${brand()}<main class="au-main"><div class="au-card">
    <div class="au-mark"><img src="assets/brand/emblem-96.png" alt="" width="40" height="40"><span>Resolute <b>AI</b><small class="au-pw">Powered by Resolute Quant</small></span></div>
    ${view()}</div>
    <footer class="au-foot">Resolute AI by Resolute Quant · Research and education, not financial advice</footer></main>`;
  if (mode === 'code') enhanceCode();
  if (matchMedia('(pointer: coarse)').matches) return;
  setTimeout(() => { const f = host?.querySelector('[data-d="0"]') || [...(host?.querySelectorAll('.au-form input.input') || [])].find((i) => !i.value) || host?.querySelector('.au-form input'); f?.focus({ preventScroll: true }); }, 30);
}

// The code boxes become Originkit's One Time Code (Resolute copy) once it loads; the six plain
// boxes stay underneath as the form's fields, so submitting and the fallback work exactly as before.
// The capsule says "Accepted (demo)", not "Verified": the prototype checks the format only.
function enhanceCode() {
  const box = host.querySelector('.au-code'); if (!box) return;
  const slot = document.createElement('div'); slot.className = 'au-otc'; slot.hidden = true; box.after(slot);
  mountOk('otc', slot, {
    length: '6', answer: 'accept', code: '', theme: 'dark', background: 'transparent', okText: 'Accepted (demo)',
    corner: 12, gap: 8, cellWidth: 42, cellHeight: 52, scale: 100,
    font: { fontFamily: OK_FONT, fontWeight: 600, fontSize: 22, lineHeight: '1em', letterSpacing: '0em' },
    interaction: { autoFocus: !matchMedia('(pointer: coarse)').matches, pressReset: true, shake: 5, checkTime: 0.42 },
    onComplete: (code) => {
      [...code].forEach((d, k) => { const i = host.querySelector(`[data-d="${k}"]`); if (i) i.value = d; });
      host.querySelector('#code-e').textContent = '';
      setTimeout(() => host.querySelector('[data-form="code"]')?.requestSubmit(), 700);
    },
  }).then((h) => { if (!h) { slot.remove(); return; } box.hidden = true; slot.hidden = false; });
}

const val = (id) => host.querySelector('#' + id)?.value.trim() || '';
function err(id, msg) {
  const e = host.querySelector(`#${id}-e`), i = host.querySelector('#' + id);
  if (e) e.textContent = msg || '';
  if (i) { i.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) i.setAttribute('aria-errormessage', `${id}-e`); }
  return !msg;
}

function onSubmit(ev) {
  ev.preventDefault();
  const f = ev.target.dataset.form;
  const go = ev.target.querySelector('.au-go');
  if (f === 'signin') {
    const email = val('email'), pw = host.querySelector('#password').value;
    const ok = [err('email', !email ? 'Enter your email.' : !EMAIL_RE.test(email) ? 'Enter an email like name@example.com.' : ''), err('password', pw ? '' : 'Enter your password.')].every(Boolean);
    if (!ok) { host.querySelector('[aria-invalid="true"]')?.focus(); return; }
    lastEmail = email;
    busy(go, 'Signing in…', () => { if (settings.twoStep) { pending = { email }; mode = 'code'; render(); } else { signIn({ email }); finish('Signed in'); } });
  }
  if (f === 'signup') {
    const name = val('name'), email = val('email'), pw = host.querySelector('#password').value;
    const terms = host.querySelector('[name="terms"]').checked, advice = host.querySelector('[name="advice"]').checked;
    const ok = [
      err('name', name ? '' : 'Enter your name.'),
      err('email', !email ? 'Enter your email.' : !EMAIL_RE.test(email) ? 'Enter an email like name@example.com.' : ''),
      err('password', pw.length < 12 ? `Use at least 12 characters (${pw.length} so far).` : ''),
    ].every(Boolean);
    const c = host.querySelector('#checks-e'); c.textContent = terms && advice ? '' : 'Tick both boxes to continue.';
    if (!ok || !terms || !advice) { (host.querySelector('[aria-invalid="true"]') || host.querySelector('[name="terms"]'))?.focus(); return; }
    lastEmail = email;
    const city = val('city'), ccy = host.querySelector('#ccy')?.value || 'GBP', country = host.querySelector('#country')?.value || '';
    busy(go, 'Creating account…', () => { createAccount({ name, email, city, country: cityCountry(city) || country }); setHome(ccy); finish(`Welcome to Resolute AI, ${name.split(/\s+/)[0]}`); });
  }
  if (f === 'sso') {
    const email = val('email');
    if (!err('email', !email ? 'Enter your work email.' : !EMAIL_RE.test(email) ? 'Enter an email like name@yourfirm.com.' : '')) { host.querySelector('#email').focus(); return; }
    lastEmail = email;
    busy(go, 'Finding your company…', () => { signIn({ email }); finish(`Signed in through ${email.split('@')[1]}`); });
  }
  if (f === 'reset') {
    const email = val('email');
    if (!err('email', !email ? 'Enter your email.' : !EMAIL_RE.test(email) ? 'Enter an email like name@example.com.' : '')) { host.querySelector('#email').focus(); return; }
    lastEmail = email;
    busy(go, 'Sending…', () => { mode = 'sent'; render(); });
  }
  if (f === 'code') {
    const code = [...host.querySelectorAll('[data-d]')].map((i) => i.value).join('');
    if (!/^\d{6}$/.test(code)) { host.querySelector('#code-e').textContent = 'Enter all 6 digits.'; host.querySelector('[data-d]:placeholder-shown, [data-d]')?.focus(); return; }
    busy(go, 'Signing in…', () => { signIn({ email: pending.email }); finish('Signed in'); });
  }
}

function busy(btn, label, then) {
  btn.disabled = true; btn.innerHTML = `<span class="au-spin" aria-hidden="true"></span>${label}`;
  setTimeout(then, 650);
}
function finish(msg) { close(); toast(msg); }

function onClick(e) {
  const g = e.target.closest('[data-go]');
  if (g) { const em = host.querySelector('#email'); if (em) lastEmail = em.value.trim(); mode = g.dataset.go; render(); return; }
  const eye = e.target.closest('[data-eye]');
  if (eye) { const i = host.querySelector('#' + eye.dataset.eye); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show)); eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); i.focus(); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  if (a.dataset.act === 'guest') { startGuest(); finish('Exploring the demo. Sign in any time from the menu.'); }
  if (a.dataset.act === 'passkey') toast('Passkeys are planned for when the account server is live');
  if (a.dataset.act === 'terms') toast('Terms and Privacy Policy are being drafted');
}

function onInput(e) {
  const t = e.target;
  if (t.id && t.getAttribute('aria-invalid') === 'true') err(t.id, '');
  if (t.id === 'ccy') t.dataset.touched = '1';
  if (t.id === 'city') { const sel = host.querySelector('#ccy'), country = cityCountry(t.value); if (sel && !sel.dataset.touched && country) sel.value = codeForCountry(country); }
  if (t.id === 'country') { const sel = host.querySelector('#ccy'); if (sel && !sel.dataset.touched) sel.value = codeForCountry(t.value); const dl = host.querySelector('#au-cities'); if (dl) dl.innerHTML = citiesIn(t.value).map((c) => `<option value="${esc(c)}">`).join(''); }
  if (t.id === 'password' && mode === 'signup') {
    const s = passwordScore(t.value), words = ['', 'Weak', 'Fair', 'Good', 'Strong'];
    host.querySelector('.au-meter').dataset.s = t.value.length < 12 ? Math.min(s, 1) : s;
    host.querySelector('#pwS').textContent = t.value ? (t.value.length < 12 ? `${12 - t.value.length} more characters` : words[s] || 'Weak') : '';
  }
  if (t.dataset.d !== undefined) {
    t.value = t.value.replace(/\D/g, '').slice(-1);
    host.querySelector('#code-e').textContent = '';
    if (t.value) host.querySelector(`[data-d="${+t.dataset.d + 1}"]`)?.focus();
  }
}
function onKey(e) {
  const t = e.target;
  if (t.dataset?.d !== undefined && e.key === 'Backspace' && !t.value) host.querySelector(`[data-d="${+t.dataset.d - 1}"]`)?.focus();
}
function onPaste(e) {
  const t = e.target;
  if (t.dataset?.d === undefined) return;
  const digits = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
  if (!digits) return;
  e.preventDefault();
  host.querySelectorAll('[data-d]').forEach((i, k) => { i.value = digits[k] || ''; });
  host.querySelector(`[data-d="${Math.min(digits.length, 5)}"]`)?.focus();
}
