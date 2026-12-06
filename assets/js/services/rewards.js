// ResPoints: demo points with no cash value. They are earned only for everyday actions that really
// happen in this app (a completed profile, savings goals, a statement, two-step sign-in), never for
// trading or for how often anyone trades. Spending them unlocks card design collections.
import { store } from '../lib/dom.js';
import { isGuest, displayName, settings } from './account.js';
import { getFlow, goals } from '../views/cashflow.js';

export const EARN = [
  { id: 'profile', label: 'Complete your profile', pts: 150, icon: 'user', done: () => !isGuest() && !!displayName(), go: '#settings-account' },
  { id: 'statement', label: 'Load a statement and see your insights', pts: 100, icon: 'file', done: () => { if (getFlow()) store.set('everflow', true); return store.get('everflow', false); }, go: '#insights' },
  { id: 'goals', label: 'Set savings goals', pts: 50, per: 'goal', max: 3, icon: 'target', count: () => Math.min(3, goals().length), go: '#insights-goals' },
  { id: 'twostep', label: 'Turn on two-step sign-in', pts: 100, icon: 'lock', done: () => !!settings.twoStep, go: '#settings-security' },
  { id: 'learn', label: 'Finish a learning module', pts: 75, icon: 'guide', planned: true },
  { id: 'card', label: 'Spend with a Resolute card', pts: 0, rate: '1 point per £1', icon: 'card', planned: true },
];
export const NEVER = 'Points are never given for trading, or for how often you trade.';

export function earned() {
  return EARN.reduce((t, e) => t + (e.planned ? 0 : e.max ? e.count() * e.pts : e.done() ? e.pts : 0), 0);
}
export const spent = () => store.get('pts_spent', 0);
export const balance = () => Math.max(0, earned() - spent());
export function spend(n) { if (balance() < n) return false; store.set('pts_spent', spent() + n); return true; }

// ── Card design collections ───────────────────────────────────────────
export const COLLECTIONS = [
  { id: 'himal', name: 'Himal', sub: 'Ridgelines at three hours of the day', price: 0, designs: [
    { id: 'dawn', name: 'Dawn', art: 'ridge', c: ['#f3c98b', '#c4553f', '#2a1a1c'] },
    { id: 'night', name: 'Night', art: 'ridge', c: ['#4a5aa8', '#141a3c', '#070912'] },
    { id: 'glacier', name: 'Glacier', art: 'ridge', c: ['#dfeef5', '#7aa6bf', '#233c52'] }] },
  { id: 'dhaka', name: 'Dhaka', sub: 'Woven patterns from Nepal’s dhaka cloth', price: 0, designs: [
    { id: 'crimson', name: 'Crimson', art: 'dhaka', c: ['#8e1f24', '#e9c46a', '#f4ead6'] },
    { id: 'ivory', name: 'Ivory', art: 'dhaka', c: ['#efe6d2', '#b8433a', '#1d1a16'] },
    { id: 'graphite', name: 'Graphite', art: 'dhaka', c: ['#1a1916', '#cdae74', '#6b665b'] }] },
  { id: 'mandala', name: 'Mandala', sub: 'The Resolute mandala, drawn in fine line', price: 500, designs: [
    { id: 'gold', name: 'Gold on black', art: 'mandala', c: ['#0d0c0a', '#d9b46a', '#5b4522'] },
    { id: 'lapis', name: 'Lapis', art: 'mandala', c: ['#12224a', '#e6d2a4', '#3a5aa0'] },
    { id: 'ivorym', name: 'Ivory', art: 'mandala', c: ['#f1e8d6', '#8a6a35', '#cdb38a'] }] },
  { id: 'monsoon', name: 'Monsoon', sub: 'Fluid colour, like rain over the valley', price: 300, designs: [
    { id: 'teal', name: 'Teal', art: 'fluid', c: ['#0f3b3a', '#2fb8a5', '#a3e4d0'] },
    { id: 'indigo', name: 'Indigo', art: 'fluid', c: ['#1b1440', '#6e5bd6', '#e0a3ff'] },
    { id: 'ember', name: 'Ember', art: 'fluid', c: ['#2a0f0a', '#e0633a', '#ffcf7a'] }] },
];
export const unlocked = (col) => col.price === 0 || store.get('unlocked', []).includes(col.id);
export function unlock(col) { if (unlocked(col) || !spend(col.price)) return false; store.set('unlocked', [...store.get('unlocked', []), col.id]); return true; }
export const chosen = () => store.get('carddesign', 'dawn');
export const choose = (id) => store.set('carddesign', id);

// ── Sample partner offers: invented merchants with monogram logos, no real companies ──
export const PARTNERS = [
  ['A', 'Groceries', 2], ['B', 'Coffee', 5, true], ['C', 'Books', 3], ['D', 'Travel', 4], ['E', 'Pharmacy', 2], ['F', 'Cinema', 10, true],
  ['G', 'Fitness', 3], ['H', 'Bakery', 6], ['I', 'Hardware', 2], ['J', 'Music', 15, true], ['K', 'Florist', 4], ['L', 'Stationery', 3],
].map(([l, cat, x, boost]) => ({ id: l, name: `Partner ${l}`, cat, x, boost: !!boost }));
