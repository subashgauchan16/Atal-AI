// Account and settings for the prototype. There is no account server yet: a "session" is a note in
// this browser's storage that someone signed in, with their name and email. Passwords and codes are
// checked for format only and are never stored or sent anywhere.
import { store } from '../lib/dom.js';

export const SETTINGS_DEFAULTS = {
  edition: 'cloud', retention: '90', cap: 'stop',
  twoStep: false, loginAlerts: true,
  answerLength: 'balanced',
  motion: 'system', intro: true, crest: true,
  notifyAlerts: true, notifyForecasts: true, digest: false,
  analytics: false,
  currency: 'GBP', aiPlan: 'free',
};

export const settings = { ...SETTINGS_DEFAULTS, ...store.get('settings', {}) };
export function setSetting(k, v) { settings[k] = v; store.set('settings', settings); applySettings(); }

export function applySettings() {
  const quiet = settings.motion === 'reduce';
  document.documentElement.toggleAttribute('data-reduce-motion', quiet);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const session = () => store.get('session', null);
export const isGuest = () => !!session()?.guest;
export const signedIn = () => !!session();

const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
const nameFromEmail = (email) => titleCase(email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim()) || 'there';

/** Accounts known to this browser: email → name. No passwords. */
const accounts = () => store.get('accounts', {});
export function createAccount({ name, email, city = '', country = '' }) {
  const a = accounts(); a[email.toLowerCase()] = { name: name.trim(), city: city.trim(), country }; store.set('accounts', a);
  return startSession({ name: name.trim(), email, city: city.trim(), country });
}
export function signIn({ email }) {
  const known = accounts()[email.toLowerCase()];
  return startSession({ name: known?.name || nameFromEmail(email), email, city: known?.city || '', country: known?.country || '' });
}
export function startGuest() { return startSession({ name: '', email: '', guest: true }); }
function startSession(s) { const v = { ...s, at: Date.now() }; store.set('session', v); return v; }
export function updateProfile({ name }) {
  const s = session(); if (!s || s.guest) return;
  s.name = name.trim(); store.set('session', s);
  const a = accounts(); if (a[s.email.toLowerCase()]) { a[s.email.toLowerCase()].name = s.name; store.set('accounts', a); }
}
export function signOut() { store.set('session', null); }

/** The home city given at sign-up, if any. Its city card is free (services/rewards.js). */
export const homeCity = () => (session()?.guest ? '' : session()?.city || '');
/** The country chosen at sign-up ('Nepal' or 'United Kingdom'), if any. Its card line-up comes first. */
export const homeCountryName = () => (session()?.guest ? '' : session()?.country || '');

export const displayName = () => { const s = session(); return s?.guest ? 'Guest' : s?.name || ''; };
export const firstName = () => (session()?.guest ? '' : (session()?.name || '').split(/\s+/)[0]);
export const initials = () => { const n = session()?.name; if (!n) return '·'; return n.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase(); };

/** Rough strength, 0–4, from length and variety. Shown to help, never stored. */
export function passwordScore(p) {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 12) s++;
  if (p.length >= 16) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return Math.min(4, s);
}
