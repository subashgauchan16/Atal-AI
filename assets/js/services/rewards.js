// Rewards, in three layers that never mix:
//   Passport   regional cards, EARNED by living somewhere or using the card there on separate days.
//              They cannot be bought. Each brings local privileges (illustrative partner offers).
//   Design     artistic cards (Himal, Mandala, Barkha), unlocked with ResPoints.
//   Signature  exclusive designs for long-term loyalty milestones.
// ResPoints are demo points with no cash value, earned for everyday actions in this app, never for
// trading. There are no spending targets anywhere: activity counts in separate days, not amounts.
import { store } from '../lib/dom.js';
import { isGuest, displayName, settings, homeCity, homeCountryName } from './account.js';
import { homeCode, fmtIn } from './currency.js';

/** The spend that would earn one point, in the account's currency (Rs 100 is about £0.55; a planned rule). */
const POINT_UNIT = { NPR: 100, INR: 100, AED: 5, QAR: 5 };
export const pointUnitText = () => fmtIn(homeCode(), POINT_UNIT[homeCode()] || 1, { dp: 0 });
import { getFlow, goals } from '../views/cashflow.js';

export const EARN = [
  { id: 'profile', label: 'Complete your profile', pts: 150, icon: 'user', done: () => !isGuest() && !!displayName(), go: '#settings-account' },
  { id: 'statement', label: 'Load a statement and see your insights', pts: 100, icon: 'file', done: () => { if (getFlow()) store.set('everflow', true); return store.get('everflow', false); }, go: '#insights' },
  { id: 'goals', label: 'Set savings goals', pts: 50, per: 'goal', max: 3, icon: 'target', count: () => Math.min(3, goals().length), go: '#insights-goals' },
  { id: 'twostep', label: 'Turn on two-step sign-in', pts: 100, icon: 'lock', done: () => !!settings.twoStep, go: '#settings-security' },
  { id: 'learn', label: 'Finish a learning module', pts: 75, icon: 'guide', planned: true },
  { id: 'card', label: 'Spend with a Resolute card', pts: 0, get rate() { return `1 point per ${pointUnitText()}`; }, icon: 'card', planned: true },
];
export const NEVER = 'Points are never given for trading, or for how often you trade.';

export function earned() {
  return EARN.reduce((t, e) => t + (e.planned ? 0 : e.max ? e.count() * e.pts : e.done() ? e.pts : 0), 0);
}
export const spent = () => store.get('pts_spent', 0);
export const balance = () => Math.max(0, earned() - spent());
export function spend(n) { if (balance() < n) return false; store.set('pts_spent', spent() + n); return true; }

// ── City cards ────────────────────────────────────────────────────────
// One Passport collection per city, painted in the same style as Gaun: everyday life, no religious
// symbols, a smooth fade from the left. A person's home city (given at sign-up) is theirs from day one;
// any other city is earned by using the card there on separate days. `aka` lists other names the same city goes by. Add a city by adding a line here and
// its picture at assets/cards/city-<id>.webp.
export const DAYS = 3; // separate days of card use that earn a place's card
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
  id, name: city, city, country, aka: aka || [], kind: 'passport',
  story: `${sub}. Everyday life in ${city}, painted in the same warm style as Gaun.`,
  why: `Earned, never bought: yours if ${city} is your home, or once you have used your card there on ${DAYS} separate days.`,
  perks: country === 'Nepal'
    ? [`Member rates at partner stays and homestays in ${city}`, `Offers with local merchants in ${city}`, `One fee-free cash withdrawal a month in ${city}`]
    : [`Dining offers with partner restaurants in ${city}`, `Offers with local shops in ${city}`, `A fee-free transfer home each month while you live in ${city}`],
  sub: `${sub}`,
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
  { id: 'gaun', country: 'Nepal', kind: 'passport', name: 'Gaun', sub: 'Village life under the Himal', perks: ['Hotel privileges with partner stays across Nepal', 'Offers with merchants across Nepal', 'Remittance benefits on eligible transfers to Nepal'],
    story: 'A hill village in warm oil paint. Terraced fields, a woman in a red sari with a phuli leading white cows home, and the Himal standing behind them.',
    why: `Part of Nepal’s Heritage Collection: yours if you live in Nepal, or once you have used your card in Nepal on ${DAYS} separate days.`, designs: [
    { id: 'gaun', name: 'Gaun', en: 'village', art: 'plate', src: 'assets/cards/gaun-village.webp', c: ['#0b0a08', '#e3b46a', '#050404'] }] },
  { id: 'himal', kind: 'design', name: 'Himal', sub: 'Sagarmatha at four hours of the day', price: 0,
    story: 'One mountain in four moods. Sagarmatha at last light, first light, by night and under fresh snow, each held in still water below.',
    why: 'Choose the hour that feels like you. A Design card, free for everyone.', designs: [
    { id: 'sagarmatha', name: 'Sagarmatha', en: 'Everest at last light', art: 'plate', src: 'assets/cards/himal-sagarmatha.webp', c: ['#1a1226', '#e0b070', '#08060d'] },
    { id: 'dawn', name: 'Bihani', en: 'first light', art: 'plate', src: 'assets/cards/himal-dawn.webp', c: ['#141a30', '#e2c2b0', '#070912'] },
    { id: 'night', name: 'Raat', en: 'night', art: 'plate', src: 'assets/cards/himal-night.webp', c: ['#0a1230', '#9fb4e0', '#04060f'] },
    { id: 'glacier', name: 'Hiun', en: 'snow', art: 'plate', src: 'assets/cards/himal-glacier.webp', c: ['#16222e', '#c2d2de', '#0a1016'] }] },
  { id: 'dhaka', country: 'Nepal', kind: 'passport', name: 'Dhaka', sub: 'Woven in the manner of Nepal’s dhaka cloth', perks: ['Hotel privileges with partner stays across Nepal', 'Offers with merchants across Nepal', 'Remittance benefits on eligible transfers to Nepal'],
    story: 'The diamond pattern of dhaka, the handwoven cloth of the topi and the shawl, redrawn thread by thread over a deep ground.',
    why: `Nepal’s Heritage Collection, in three colours: yours if you live in Nepal, or once you have used your card in Nepal on ${DAYS} separate days.`, designs: [
    { id: 'crimson', name: 'Rato', en: 'red', art: 'dhaka', c: ['#5c1119', '#c9a45e', '#1b0a0c', '#a5262f'] },
    { id: 'ivory', name: 'Lalupate', en: 'poinsettia red', art: 'dhaka', c: ['#33101b', '#c9a45e', '#12080b', '#7d2334'] },
    { id: 'graphite', name: 'Kalo', en: 'black', art: 'dhaka', c: ['#161514', '#cdae74', '#2d2a27', '#7b1d25'] }] },
  { id: 'mandala', kind: 'design', name: 'Mandala', sub: 'The Resolute mandala, drawn in fine gold line', price: 500,
    story: 'The Resolute seal grown into rings of fine gold line, on black, deep blue or charcoal. The most detailed drawing in the set.',
    why: 'For a card that feels like an heirloom. A Design card, unlocked with ResPoints.', designs: [
    { id: 'gold', name: 'Sunaulo', en: 'golden', art: 'mandala', c: ['#0c0b09', '#dfbd74', '#8d6d33'] },
    { id: 'lapis', name: 'Nilo', en: 'blue', art: 'mandala', c: ['#0a1126', '#e4cf9c', '#8e7946'] },
    { id: 'ivorym', name: 'Koila', en: 'charcoal', art: 'mandala', c: ['#1e1d1b', '#eadfc4', '#978a69'] }] },
  ...CITY_COLLECTIONS,
  { id: 'monsoon', kind: 'design', name: 'Barkha', sub: 'Monsoon: fluid colour, like rain over the valley', price: 300,
    story: 'Colour that runs like monsoon rain over the valley. Lake, sky and fire, poured rather than painted.',
    why: 'For people who like their card abstract and alive. A Design card, unlocked with ResPoints.', designs: [
    { id: 'teal', name: 'Taal', en: 'lake', art: 'fluid', c: ['#0f3b3a', '#2fb8a5', '#a3e4d0'] },
    { id: 'indigo', name: 'Aakash', en: 'sky', art: 'fluid', c: ['#1b1440', '#6e5bd6', '#e0a3ff'] },
    { id: 'ember', name: 'Aago', en: 'fire', art: 'fluid', c: ['#2a0f0a', '#e0633a', '#ffcf7a'] }] },
  // Signature: exclusive designs for loyalty milestones. Time and good habits, never amounts spent.
  { id: 'ek-barsa', kind: 'signature', name: 'Chandi', sub: 'Silver line for a year together', milestone: 'year',
    story: 'The Resolute seal drawn in fine silver line on deep graphite: the card for a whole year with Resolute.',
    why: 'Earned after one year with Resolute. It cannot be bought.', designs: [
    { id: 'chandi', name: 'Chandi', en: 'silver', art: 'mandala', c: ['#121417', '#d9dee6', '#7c838e'] }] },
  { id: 'yatri', kind: 'signature', name: 'Yatri', sub: 'Woven for the traveller', milestone: 'stamps',
    story: 'Dhaka weave in forest green and old gold, for someone whose passport is filling up.',
    why: 'Earned with five Passport stamps. It cannot be bought.', designs: [
    { id: 'yatri', name: 'Yatri', en: 'traveller', art: 'dhaka', c: ['#0f2a22', '#d8c27a', '#06110d', '#2f7a5c'] }] },
  { id: 'bachat', kind: 'signature', name: 'Bachat', sub: 'Rose gold for steady saving', milestone: 'saving',
    story: 'The seal in rose gold on deep plum, for keeping a savings goal going month after month.',
    why: 'Earned by keeping a savings goal for six months. It cannot be bought.', designs: [
    { id: 'bachat', name: 'Bachat', en: 'savings', art: 'mandala', c: ['#1b0f14', '#e8b9a2', '#8c5a49'] }] },
];
// ── Collections ───────────────────────────────────────────────────────
export const KINDS = [
  { id: 'passport', name: 'Passport', line: 'Earned where you live and travel', how: 'Earned, never bought' },
  { id: 'design', name: 'Design', line: 'Artistic cards for everyone', how: 'Unlocked with ResPoints' },
  { id: 'signature', name: 'Signature', line: 'For long-term loyalty', how: 'Earned with milestones' },
];
export const kindOf = (col) => KINDS.find((k) => k.id === col.kind) || KINDS[1];
export const PRIVILEGE_NOTE = 'Illustrative: partner privileges are proposed, not confirmed. Real offers depend on partners, the issuing partner and regulatory permissions.';

/** Every design with its collection attached, in carousel order. */
export const DESIGNS = COLLECTIONS.flatMap((c) => c.designs.map((d) => ({ ...d, col: c })));
export const designById = (id) => DESIGNS.find((d) => d.id === id) || DESIGNS[0];
/** A city's card is free for someone whose home city it is. */
export const isHomeCity = (col) => { const h = homeCity().trim().toLowerCase(); return !!h && !!col.city && [col.city, ...(col.aka || [])].some((n) => n.toLowerCase() === h); };

// ── Countries ─────────────────────────────────────────────────────────
// Each country has its own line-up of cards. A person sees their country's line-up first, and their
// card starts as their home city's card (free) or, without one, the country's own default card.
export const COUNTRIES = [
  { id: 'np', name: 'Nepal', ccy: 'NPR', def: 'gaun', collection: 'Heritage Collection' },
  { id: 'uk', name: 'United Kingdom', ccy: 'GBP', def: 'sagarmatha', collection: 'Isles Collection' },
];
/** Countries planned for the Passport, shown on the map as coming. Names are working titles. */
export const COMING = [
  { id: 'jp', name: 'Japan', collection: 'Sakura Collection', line: 'Japanese geometric artwork' },
  { id: 'ch', name: 'Switzerland', collection: 'Alpine Collection', line: 'Minimal mountain artwork' },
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
export const defaultDesign = () => { const h = homeCol(); if (h) return h.designs[0].id; const d = homeCountry().def; return unlocked(designById(d).col) ? d : 'sagarmatha'; };
/** A country's line-up: its Passport cards (home city first), then every Design and Signature card. */
export function lineup(country = homeCountry().name) {
  const n = countryBy(country).name, h = homeCol();
  const pass = DESIGNS.filter((d) => d.col.kind === 'passport' && d.col.country === n).sort((a, b) => (b.col === h) - (a.col === h));
  return [...pass, ...DESIGNS.filter((d) => d.col.kind === 'design'), ...DESIGNS.filter((d) => d.col.kind === 'signature')];
}

// ── Passport: earned by genuine activity ──────────────────────────────
// A place is a city (its card) or a country (its heritage cards). It is earned by living there (from
// sign-up) or by using the card there on DAYS separate days. No amounts, no targets to chase.
// DEMO: the card is not live, so days come only from the labelled demo button.
export const placeOf = (col) => (col.city ? col.id : countryBy(col.country).id);
export const placeName = (place) => { const c = COLLECTIONS.find((x) => x.city && x.id === place); return c ? c.city : countryBy(place).name; };
const dayLog = () => store.get('pp_days', {});
export const daysIn = (place) => (dayLog()[place] || []).length;
export const firstDay = (place) => (dayLog()[place] || [])[0] || '';
/** The recorded days in a place, oldest first (ISO dates). */
export const daysOf = (place) => [...(dayLog()[place] || [])].sort();
/** Record one more day of (demo) card use in a place; returns the new count. A city day also counts for its country. */
export function addDemoDay(place) {
  const m = dayLog(), add = (k) => { const l = m[k] || []; const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - l.length * 2); const iso = d.toISOString().slice(0, 10); if (!l.includes(iso)) l.unshift(iso); m[k] = l; };
  add(place); const city = COLLECTIONS.find((x) => x.city && x.id === place); if (city) add(countryBy(city.country).id);
  store.set('pp_days', m); unremove(place); if (city) unremove(countryBy(city.country).id);
  return (m[place] || []).length;
}
export const residentOf = (place) => { const c = COLLECTIONS.find((x) => x.city && x.id === place); return c ? isHomeCity(c) : (homeCountry().id === place && (!!homeCountryName() || !!homeCity())); };
const earnedLog = () => store.get('pp_earned', {});
/** Earned for good: once a place is earned it stays earned, even if its stamp is later removed. */
export function placeEarned(place) {
  const e = earnedLog(); if (e[place]) return true;
  if (residentOf(place) || daysIn(place) >= DAYS) { e[place] = new Date().toISOString().slice(0, 10); store.set('pp_earned', e); return true; }
  return false;
}
export const earnedOn = (place) => earnedLog()[place] || '';
/** Every recorded day and every earned date, keyed by place: for the monthly recap. */
export const dayRecord = () => ({ ...dayLog() });
export const earnedRecord = () => ({ ...earnedLog() });

// ── Passport stamps and privacy ───────────────────────────────────────
// A stamp marks a place you live in or have used the card in. The passport is private by default; any
// stamp can be hidden, or removed (which deletes its day record; an earned card stays yours).
const removedSet = () => store.get('pp_removed', []);
function unremove(place) { const r = removedSet(); if (r.includes(place)) store.set('pp_removed', r.filter((x) => x !== place)); }
export function stamps() {
  const places = new Set(['np', 'uk', ...COLLECTIONS.filter((c) => c.city).map((c) => c.id)]), out = [], rm = removedSet(), hid = store.get('pp_hidden', []);
  for (const p of places) {
    if (rm.includes(p)) continue;
    const res = residentOf(p), n = daysIn(p);
    if (!res && !n) continue;
    out.push({ place: p, name: placeName(p), country: COLLECTIONS.find((x) => x.city && x.id === p)?.country || countryBy(p).name, city: COLLECTIONS.some((x) => x.city && x.id === p),
      resident: res, days: n, date: earnedOn(p) || firstDay(p) || '', earned: placeEarned(p), hidden: hid.includes(p) });
  }
  return out.sort((a, b) => (a.city - b.city) || (b.resident - a.resident) || a.name.localeCompare(b.name));
}
export const hideStamp = (place, on = true) => { const h = store.get('pp_hidden', []).filter((x) => x !== place); if (on) h.push(place); store.set('pp_hidden', h); };
export function removeStamp(place) { const m = dayLog(); delete m[place]; store.set('pp_days', m); store.set('pp_removed', [...new Set([...removedSet(), place])]); }
export const passportPublic = () => !!store.get('pp_public', false);
export const setPassportPublic = (on) => store.set('pp_public', !!on);
export function memberSince() { let s = store.get('member_since', ''); if (!s) { s = new Date().toISOString().slice(0, 10); store.set('member_since', s); } return s; }

// ── Signature milestones ──────────────────────────────────────────────
// progress → [now, goal, unit]. DEMO: a labelled button can mark a milestone reached, to preview it.
export const MILESTONES = {
  year: { label: 'One year with Resolute', progress: () => [Math.min(365, Math.floor((Date.now() - Date.parse(memberSince())) / 864e5)), 365, 'days'] },
  stamps: { label: 'Five Passport stamps', progress: () => [Math.min(5, stamps().length), 5, 'stamps'] },
  saving: { label: 'A savings goal kept for six months', progress: () => [0, 6, 'months'] },
};
const demoMet = () => store.get('sig_demo', []);
export const markMilestoneDemo = (col) => store.set('sig_demo', [...new Set([...demoMet(), col.id])]);
export const milestoneMet = (col) => { const [a, b] = MILESTONES[col.milestone].progress(); return a >= b || demoMet().includes(col.id); };

export function unlocked(col) {
  if (col.kind === 'passport') return placeEarned(placeOf(col));
  if (col.kind === 'signature') return milestoneMet(col);
  return col.price === 0 || store.get('unlocked', []).includes(col.id);
}
/** Only Design cards can be unlocked with ResPoints. */
export function unlock(col) { if (col.kind !== 'design' || unlocked(col) || !spend(col.price)) return false; store.set('unlocked', [...store.get('unlocked', []), col.id]); return true; }
export const chosen = () => { const id = store.get('carddesign', ''); const d = id && DESIGNS.find((x) => x.id === id); return d && unlocked(d.col) ? id : defaultDesign(); };
export const choose = (id) => store.set('carddesign', id);
/** A short status for a collection, for labels: { text, cls }. */
export function statusOf(col) {
  if (col.kind === 'passport') { const p = placeOf(col); return residentOf(p) ? { text: 'Your home', cls: 'free' } : unlocked(col) ? { text: 'Earned', cls: 'own' } : { text: `${Math.min(daysIn(p), DAYS)} of ${DAYS} days`, cls: '' }; }
  if (col.kind === 'signature') return unlocked(col) ? { text: 'Earned', cls: 'own' } : { text: 'Milestone', cls: '' };
  return col.price === 0 ? { text: 'Free', cls: 'free' } : unlocked(col) ? { text: 'Unlocked', cls: 'own' } : { text: `${col.price} ResPoints`, cls: '' };
}
/** Privileges from every earned place, whichever design is in use. */
export function privileges() {
  const seen = new Set(), out = [];
  for (const c of COLLECTIONS) { if (c.kind !== 'passport' || !c.perks) continue; const p = placeOf(c); if (seen.has(p) || !placeEarned(p)) continue; seen.add(p); out.push({ place: p, name: placeName(p), perks: c.perks }); }
  return out;
}

// ── Sample partner offers: invented merchants with monogram logos, no real companies ──
export const PARTNERS = [
  ['A', 'Groceries', 2], ['B', 'Coffee', 5, true], ['C', 'Books', 3], ['D', 'Travel', 4], ['E', 'Pharmacy', 2], ['F', 'Cinema', 10, true],
  ['G', 'Fitness', 3], ['H', 'Bakery', 6], ['I', 'Hardware', 2], ['J', 'Music', 15, true], ['K', 'Florist', 4], ['L', 'Stationery', 3],
].map(([l, cat, x, boost]) => ({ id: l, name: `Partner ${l}`, cat, x, boost: !!boost }));
