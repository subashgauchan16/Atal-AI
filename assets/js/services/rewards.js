// ResPoints: demo points with no cash value. They are earned only for everyday actions that really
// happen in this app (a completed profile, savings goals, a statement, two-step sign-in), never for
// trading or for how often anyone trades. Spending them unlocks card design collections.
import { store } from '../lib/dom.js';
import { isGuest, displayName, settings, homeCity } from './account.js';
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
// Each design names its artwork (`art`, drawn in ui/cardart.js) and its colours (`c`). For the three
// collections c[0] is the ground, which also tints the card's reverse, and c[1] is the metal.
//   Himal    art 'plate': a flat picture file in assets/cards. Replace the file to change the scene.
//   Dhaka    art 'dhaka': [ground, gold thread, dark thread, bright thread]
//   Mandala  art 'mandala': [ground, metal, metal in shade]
// Design ids are what a person's choice is saved under, so they stay as they were. Names are Nepali,
// written in English letters; `en` is the meaning, shown beside the name.
export const COLLECTIONS = [
  // Gaun: a painted Nepali hill village under the Himal. AI-generated in Higgsfield from the project's
  // own brief, then cropped to the card and given one smooth fade from the left in code.
  { id: 'gaun', name: 'Gaun', sub: 'Village life under the Himal', price: 0, designs: [
    { id: 'gaun', name: 'Gaun', en: 'village', art: 'plate', src: 'assets/cards/gaun-village.webp', c: ['#0b0a08', '#e3b46a', '#050404'] }] },
  { id: 'himal', name: 'Himal', sub: 'Sagarmatha at four hours of the day', price: 0, designs: [
    { id: 'sagarmatha', name: 'Sagarmatha', en: 'Everest at last light', art: 'plate', src: 'assets/cards/himal-sagarmatha.webp', c: ['#1a1226', '#e0b070', '#08060d'] },
    { id: 'dawn', name: 'Bihani', en: 'first light', art: 'plate', src: 'assets/cards/himal-dawn.webp', c: ['#141a30', '#e2c2b0', '#070912'] },
    { id: 'night', name: 'Raat', en: 'night', art: 'plate', src: 'assets/cards/himal-night.webp', c: ['#0a1230', '#9fb4e0', '#04060f'] },
    { id: 'glacier', name: 'Hiun', en: 'snow', art: 'plate', src: 'assets/cards/himal-glacier.webp', c: ['#16222e', '#c2d2de', '#0a1016'] }] },
  { id: 'dhaka', name: 'Dhaka', sub: 'Woven in the manner of Nepal’s dhaka cloth', price: 0, designs: [
    { id: 'crimson', name: 'Rato', en: 'red', art: 'dhaka', c: ['#5c1119', '#c9a45e', '#1b0a0c', '#a5262f'] },
    { id: 'ivory', name: 'Lalupate', en: 'poinsettia red', art: 'dhaka', c: ['#33101b', '#c9a45e', '#12080b', '#7d2334'] },
    { id: 'graphite', name: 'Kalo', en: 'black', art: 'dhaka', c: ['#161514', '#cdae74', '#2d2a27', '#7b1d25'] }] },
  { id: 'mandala', name: 'Mandala', sub: 'The Resolute mandala, drawn in fine gold line', price: 500, designs: [
    { id: 'gold', name: 'Sunaulo', en: 'golden', art: 'mandala', c: ['#0c0b09', '#dfbd74', '#8d6d33'] },
    { id: 'lapis', name: 'Nilo', en: 'blue', art: 'mandala', c: ['#0a1126', '#e4cf9c', '#8e7946'] },
    { id: 'ivorym', name: 'Koila', en: 'charcoal', art: 'mandala', c: ['#1e1d1b', '#eadfc4', '#978a69'] }] },
  // Cities: one collection per city. A person's home city (given at sign-up) is free; any other city
  // unlocks with ResPoints. More cities join as their paintings are made, in Nepal and wherever
  // Resolute runs.
  { id: 'pokhara', name: 'Pokhara', city: 'Pokhara', country: 'Nepal', sub: 'Phewa lake under the Annapurnas · free if Pokhara is your home city', price: 200, designs: [
    { id: 'pokhara', name: 'Pokhara', en: 'Phewa lake from the hill', art: 'plate', src: 'assets/cards/city-pokhara.webp', c: ['#1a1418', '#e8c08c', '#08060a'] },
    { id: 'pokhara-tal', name: 'Phewa Tal', en: 'lakeside at sunset', art: 'plate', src: 'assets/cards/city-pokhara-tal.webp', c: ['#1a1418', '#e8c08c', '#08060a'] }] },
  { id: 'kathmandu', name: 'Kathmandu', city: 'Kathmandu', country: 'Nepal', sub: 'An old Newar lane at golden hour · free if Kathmandu is your home city', price: 200, designs: [
    { id: 'kathmandu', name: 'Kathmandu', en: 'old Newar lane', art: 'plate', src: 'assets/cards/city-kathmandu.webp', c: ['#1a0e08', '#e7b071', '#080403'] }] },
  { id: 'monsoon', name: 'Barkha', sub: 'Monsoon: fluid colour, like rain over the valley', price: 300, designs: [
    { id: 'teal', name: 'Taal', en: 'lake', art: 'fluid', c: ['#0f3b3a', '#2fb8a5', '#a3e4d0'] },
    { id: 'indigo', name: 'Aakash', en: 'sky', art: 'fluid', c: ['#1b1440', '#6e5bd6', '#e0a3ff'] },
    { id: 'ember', name: 'Aago', en: 'fire', art: 'fluid', c: ['#2a0f0a', '#e0633a', '#ffcf7a'] }] },
];
/** Every design with its collection attached, in carousel order. */
export const DESIGNS = COLLECTIONS.flatMap((c) => c.designs.map((d) => ({ ...d, col: c })));
export const designById = (id) => DESIGNS.find((d) => d.id === id) || DESIGNS[0];
/** A city's card is free for someone whose home city it is. */
export const isHomeCity = (col) => !!col.city && col.city.toLowerCase() === homeCity().toLowerCase();
export const unlocked = (col) => col.price === 0 || isHomeCity(col) || store.get('unlocked', []).includes(col.id);
export function unlock(col) { if (unlocked(col) || !spend(col.price)) return false; store.set('unlocked', [...store.get('unlocked', []), col.id]); return true; }
export const chosen = () => store.get('carddesign', 'gaun');
export const choose = (id) => store.set('carddesign', id);

// ── Sample partner offers: invented merchants with monogram logos, no real companies ──
export const PARTNERS = [
  ['A', 'Groceries', 2], ['B', 'Coffee', 5, true], ['C', 'Books', 3], ['D', 'Travel', 4], ['E', 'Pharmacy', 2], ['F', 'Cinema', 10, true],
  ['G', 'Fitness', 3], ['H', 'Bakery', 6], ['I', 'Hardware', 2], ['J', 'Music', 15, true], ['K', 'Florist', 4], ['L', 'Stationery', 3],
].map(([l, cat, x, boost]) => ({ id: l, name: `Partner ${l}`, cat, x, boost: !!boost }));
