// ResPoints: demo points with no cash value. They are earned only for everyday actions that really
// happen in this app (a completed profile, savings goals, a statement, two-step sign-in), never for
// trading or for how often anyone trades. Spending them unlocks card design collections.
import { store } from '../lib/dom.js';
import { isGuest, displayName, settings, homeCity, homeCountryName } from './account.js';
import { homeCode, fmtIn } from './currency.js';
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

// ── City cards ────────────────────────────────────────────────────────
// One collection per city, painted in the same style as Gaun: everyday life, no religious symbols, a
// smooth fade from the left. A person's home city (given at sign-up) is free; any other city unlocks
// with ResPoints. `aka` lists other names the same city goes by. Add a city by adding a line here and
// its picture at assets/cards/city-<id>.webp.
const CITY_PRICE = 200;
const CITIES = [
  // Nepal
  ['kathmandu', 'Kathmandu', 'Nepal', 'old Newar lane', 'An old Newar lane at golden hour'],
  ['pokhara', 'Pokhara', 'Nepal', 'Phewa lake from the hill', 'Phewa lake under the Annapurnas', [['pokhara-tal', 'Phewa Tal', 'lakeside at sunset']]],
  ['lalitpur', 'Lalitpur', 'Nepal', 'metalworkers’ courtyard', 'Brass and copper craft in an old courtyard', null, ['Patan']],
  ['bhaktapur', 'Bhaktapur', 'Nepal', 'Pottery Square', 'Potters at work among drying clay pots'],
  ['chitwan', 'Bharatpur', 'Nepal', 'Chitwan, Rapti river', 'Dawn on the Rapti, a rhino in the grass', null, ['Chitwan']],
  ['biratnagar', 'Biratnagar', 'Nepal', 'Terai market', 'A Terai market street and rice fields'],
  ['dharan', 'Dharan', 'Nepal', 'town under the hills', 'The town at the foot of the eastern hills'],
  ['janakpur', 'Janakpur', 'Nepal', 'Mithila art', 'Mithila painted walls by a lotus pond'],
  ['butwal', 'Butwal', 'Nepal', 'Tinau river', 'The Tinau leaving the hills for the plains'],
  ['birgunj', 'Birgunj', 'Nepal', 'gateway town', 'Tongas, rickshaws and trucks on the plains'],
  ['hetauda', 'Hetauda', 'Nepal', 'Rapti valley', 'Morning mist in the Rapti valley'],
  ['nepalgunj', 'Nepalgunj', 'Nepal', 'old bazaar', 'An old bazaar of tongas and sweet shops'],
  ['dhangadhi', 'Dhangadhi', 'Nepal', 'Tharu village', 'A Tharu village by Ghodaghodi lake'],
  ['itahari', 'Itahari', 'Nepal', 'crossroads town', 'The crossroads town of the eastern Terai'],
  // United Kingdom
  ['london', 'London', 'United Kingdom', 'the Thames', 'Tower Bridge and the Thames at golden hour'],
  ['manchester', 'Manchester', 'United Kingdom', 'Castlefield canals', 'Mills and viaducts over the canals'],
  ['birmingham', 'Birmingham', 'United Kingdom', 'canal basin', 'Narrowboats in the canal basin'],
  ['liverpool', 'Liverpool', 'United Kingdom', 'Royal Albert Dock', 'The docks and the Mersey'],
  ['leeds', 'Leeds', 'United Kingdom', 'Victorian arcades', 'A Victorian street and its arcade'],
  ['bristol', 'Bristol', 'United Kingdom', 'harbourside', 'Painted houses above the harbour'],
  ['reading', 'Reading', 'United Kingdom', 'the Thames towpath', 'Willows and rowers on the Thames'],
  ['aldershot', 'Aldershot', 'United Kingdom', 'a family picnic', 'A Nepali-British family picnic in the park'],
  ['glasgow', 'Glasgow', 'United Kingdom', 'the Clyde', 'The Finnieston crane on the Clyde'],
  ['edinburgh', 'Edinburgh', 'United Kingdom', 'castle rock', 'The castle above the gardens'],
  ['cardiff', 'Cardiff', 'United Kingdom', 'Cardiff Bay', 'The waterfront of Cardiff Bay'],
  ['belfast', 'Belfast', 'United Kingdom', 'shipyard cranes', 'The shipyard cranes over the Lagan'],
];
const CITY_COLOURS = ['#17120f', '#e6bd84', '#070504'];
const CITY_COLLECTIONS = CITIES.map(([id, city, country, en, sub, extra, aka]) => ({
  id, name: city, city, country, aka: aka || [], price: CITY_PRICE, tier: 'plus',
  story: `${sub}. Everyday life in ${city}, painted in the same warm style as Gaun.`,
  why: `Free if ${city} is your home city. Otherwise ${CITY_PRICE} ResPoints, to carry a place you love: where you grew up, studied or work now.`,
  sub: `${sub} · free if ${city} is your home city`,
  designs: [{ id, name: city, en, art: 'plate', src: `assets/cards/city-${id}.webp`, c: CITY_COLOURS },
    ...(extra || []).map(([xid, name, xen]) => ({ id: xid, name, en: xen, art: 'plate', src: `assets/cards/city-${xid}.webp`, c: CITY_COLOURS }))],
}));
/** Cities that have a card, for the sign-up suggestions. */
export const CARD_CITIES = CITIES.map(([, city]) => city);
/** The country of a city we know, by any of its names; '' if unknown. */
export const cityCountry = (name) => { const n = String(name || '').trim().toLowerCase(); const c = CITIES.find(([, city, , , , , aka]) => [city, ...(aka || [])].some((x) => x.toLowerCase() === n)); return c ? c[2] : ''; };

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
  { id: 'gaun', country: 'Nepal', name: 'Gaun', sub: 'Village life under the Himal', price: 0, tier: 'standard',
    story: 'A hill village in warm oil paint. Terraced fields, a woman in a red sari with a phuli leading white cows home, and the Himal standing behind them.',
    why: 'The Nepal many people grew up in, or grew up hearing about. Every account starts with it, free.', designs: [
    { id: 'gaun', name: 'Gaun', en: 'village', art: 'plate', src: 'assets/cards/gaun-village.webp', c: ['#0b0a08', '#e3b46a', '#050404'] }] },
  { id: 'himal', country: 'Nepal', name: 'Himal', sub: 'Sagarmatha at four hours of the day', price: 0, tier: 'standard',
    story: 'One mountain in four moods. Sagarmatha at last light, first light, by night and under fresh snow, each held in still water below.',
    why: 'Choose the hour that feels like you. All four are free.', designs: [
    { id: 'sagarmatha', name: 'Sagarmatha', en: 'Everest at last light', art: 'plate', src: 'assets/cards/himal-sagarmatha.webp', c: ['#1a1226', '#e0b070', '#08060d'] },
    { id: 'dawn', name: 'Bihani', en: 'first light', art: 'plate', src: 'assets/cards/himal-dawn.webp', c: ['#141a30', '#e2c2b0', '#070912'] },
    { id: 'night', name: 'Raat', en: 'night', art: 'plate', src: 'assets/cards/himal-night.webp', c: ['#0a1230', '#9fb4e0', '#04060f'] },
    { id: 'glacier', name: 'Hiun', en: 'snow', art: 'plate', src: 'assets/cards/himal-glacier.webp', c: ['#16222e', '#c2d2de', '#0a1016'] }] },
  { id: 'dhaka', country: 'Nepal', name: 'Dhaka', sub: 'Woven in the manner of Nepal’s dhaka cloth', price: 0, tier: 'standard',
    story: 'The diamond pattern of dhaka, the handwoven cloth of the topi and the shawl, redrawn thread by thread over a deep ground.',
    why: 'Heritage you can carry, in three colours. Free.', designs: [
    { id: 'crimson', name: 'Rato', en: 'red', art: 'dhaka', c: ['#5c1119', '#c9a45e', '#1b0a0c', '#a5262f'] },
    { id: 'ivory', name: 'Lalupate', en: 'poinsettia red', art: 'dhaka', c: ['#33101b', '#c9a45e', '#12080b', '#7d2334'] },
    { id: 'graphite', name: 'Kalo', en: 'black', art: 'dhaka', c: ['#161514', '#cdae74', '#2d2a27', '#7b1d25'] }] },
  { id: 'mandala', country: 'Nepal', name: 'Mandala', sub: 'The Resolute mandala, drawn in fine gold line', price: 500, tier: 'premium',
    story: 'The Resolute seal grown into rings of fine gold line, on black, deep blue or charcoal. The most detailed drawing in the set.',
    why: 'For a card that feels like an heirloom, with Premium benefits: no monthly cap on fee-free transfers abroad.', designs: [
    { id: 'gold', name: 'Sunaulo', en: 'golden', art: 'mandala', c: ['#0c0b09', '#dfbd74', '#8d6d33'] },
    { id: 'lapis', name: 'Nilo', en: 'blue', art: 'mandala', c: ['#0a1126', '#e4cf9c', '#8e7946'] },
    { id: 'ivorym', name: 'Koila', en: 'charcoal', art: 'mandala', c: ['#1e1d1b', '#eadfc4', '#978a69'] }] },
  ...CITY_COLLECTIONS,
  { id: 'monsoon', country: 'Nepal', name: 'Barkha', sub: 'Monsoon: fluid colour, like rain over the valley', price: 300, tier: 'plus',
    story: 'Colour that runs like monsoon rain over the valley. Lake, sky and fire, poured rather than painted.',
    why: 'For people who like their card abstract and alive.', designs: [
    { id: 'teal', name: 'Taal', en: 'lake', art: 'fluid', c: ['#0f3b3a', '#2fb8a5', '#a3e4d0'] },
    { id: 'indigo', name: 'Aakash', en: 'sky', art: 'fluid', c: ['#1b1440', '#6e5bd6', '#e0a3ff'] },
    { id: 'ember', name: 'Aago', en: 'fire', art: 'fluid', c: ['#2a0f0a', '#e0633a', '#ffcf7a'] }] },
];
// ── Tiers ─────────────────────────────────────────────────────────────
// Standard, Plus and Premium: each design belongs to a tier, and the tier carries the money benefits
// (fee-free transfers abroad, exchange, cash abroad). These are a DEMO plan, shown as illustrative:
// nothing here moves money, and real figures would come from a licensed payments partner.
export const TIERS = [
  { id: 'standard', name: 'Standard', price: 'Free', line: 'Fee-free transfers abroad to start' },
  { id: 'plus', name: 'Plus', price: '200–300 pts', line: 'More sent abroad, same-day to Nepal' },
  { id: 'premium', name: 'Premium', price: '500 pts', line: 'No cap on fee-free transfers' },
];
export const tierOf = (col) => TIERS.find((t) => t.id === col.tier) || TIERS[0];
/** Rows for the comparison table: [feature, standard, plus, premium]; true and false show as a tick or a dash. */
export const TIER_ROWS = [
  ['Unlock with', 'Free', '200–300 ResPoints', '500 ResPoints'],
  ['Designs', 'Gaun, Himal, Dhaka', `${CITIES.length} cities, Barkha`, 'Mandala'],
  ['Send abroad with 0% fee', '£1,000 a month', '£5,000 a month', 'No monthly cap'],
  ['Exchange at the mid-market rate', '£1,000 a month', '£5,000 a month', 'No monthly cap'],
  ['Free cash withdrawals abroad', '£200 a month', '£400 a month', '£800 a month'],
  ['Transfers to Nepal arrive', '1–2 working days', 'Same day', 'In minutes'],
  ['Priority help', false, false, true],
];
export const TIER_NOTE = 'Demo plan: these benefits are illustrative and not live. No money moves in this app. A real version would run through a licensed payments partner, who would set the fees, rates and limits. Amounts are shown in pounds or the same value in your currency. ResPoints are demo points with no cash value.';

/** Every design with its collection attached, in carousel order. */
export const DESIGNS = COLLECTIONS.flatMap((c) => c.designs.map((d) => ({ ...d, col: c })));
export const designById = (id) => DESIGNS.find((d) => d.id === id) || DESIGNS[0];
/** A city's card is free for someone whose home city it is. */
export const isHomeCity = (col) => { const h = homeCity().trim().toLowerCase(); return !!h && !!col.city && [col.city, ...(col.aka || [])].some((n) => n.toLowerCase() === h); };

// ── Countries ─────────────────────────────────────────────────────────
// Each country has its own line-up of cards. A person sees their country's line-up first, and their
// card starts as their home city's card (free) or, without one, the country's own default card.
export const COUNTRIES = [
  { id: 'np', name: 'Nepal', ccy: 'NPR', def: 'gaun' },
  { id: 'uk', name: 'United Kingdom', ccy: 'GBP', def: 'london' },
];
export const countryBy = (name) => COUNTRIES.find((c) => c.name === name || c.id === name) || COUNTRIES[0];
/** Cities with a card in a country, for the sign-up suggestions. */
export const citiesIn = (country) => CITIES.filter((c) => c[2] === countryBy(country).name).map((c) => c[1]);
/** The person's country: as chosen at sign-up, else their home city's, else their currency's. */
export function homeCountry() {
  const n = homeCountryName() || cityCountry(homeCity());
  if (n) return countryBy(n);
  return homeCode() === 'GBP' ? countryBy('uk') : countryBy('np');
}
const homeCol = () => COLLECTIONS.find((c) => isHomeCity(c));
/** The card a person starts with: their home city's, or their country's default. */
export const defaultDesign = () => homeCol()?.designs[0].id || homeCountry().def;
/** A country's line-up, home city first. */
export function lineup(country = homeCountry().name) {
  const n = countryBy(country).name, h = homeCol();
  return DESIGNS.filter((d) => d.col.country === n).sort((a, b) => (b.col === h) - (a.col === h));
}

// ── Unlock by spending there ──────────────────────────────────────────
// Besides ResPoints, a collection can be unlocked by spending a minimum with the card: in that city for
// a city card, anywhere in the country for the others. Amounts are in the country's currency.
// DEMO: no card is live, so progress comes only from the demo button in the showcase.
const SPEND = { city: { NPR: 5000, GBP: 50 }, monsoon: { NPR: 10000 }, mandala: { NPR: 25000 } };
export function spendRule(col) {
  if (!col.price) return null;
  const ccy = countryBy(col.country).ccy, t = (col.city ? SPEND.city : SPEND[col.id])?.[ccy];
  if (!t) return null;
  return { ccy, target: t, where: col.city ? `in ${col.city}` : `anywhere in ${col.country}`, done: spentIn(col), fmt: (v) => fmtIn(ccy, v, { dp: 0 }) };
}
export const spentIn = (col) => store.get('spend_unlock', {})[col.id] || 0;
export function addDemoSpend(col, amount) { const m = store.get('spend_unlock', {}); m[col.id] = Math.round((m[col.id] || 0) + amount); store.set('spend_unlock', m); }
const spendDone = (col) => { const r = spendRule(col); return !!r && r.done >= r.target; };

export const unlocked = (col) => col.price === 0 || isHomeCity(col) || col.designs.some((d) => d.id === homeCountry().def && !homeCol()) || store.get('unlocked', []).includes(col.id) || spendDone(col);
export function unlock(col) { if (unlocked(col) || !spend(col.price)) return false; store.set('unlocked', [...store.get('unlocked', []), col.id]); return true; }
export const chosen = () => store.get('carddesign', '') || defaultDesign();
export const choose = (id) => store.set('carddesign', id);

// ── Sample partner offers: invented merchants with monogram logos, no real companies ──
export const PARTNERS = [
  ['A', 'Groceries', 2], ['B', 'Coffee', 5, true], ['C', 'Books', 3], ['D', 'Travel', 4], ['E', 'Pharmacy', 2], ['F', 'Cinema', 10, true],
  ['G', 'Fitness', 3], ['H', 'Bakery', 6], ['I', 'Hardware', 2], ['J', 'Music', 15, true], ['K', 'Florist', 4], ['L', 'Stationery', 3],
].map(([l, cat, x, boost]) => ({ id: l, name: `Partner ${l}`, cat, x, boost: !!boost }));
