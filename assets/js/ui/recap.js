// Monthly recap: a short set of story slides about one month, made in this browser from the person's
// own records (Passport days and stamps, demo payments). Private: nothing leaves the device, and the
// only way to pass it on is copying a plain-text summary the person can read before sending.
// It celebrates places and habits, never amounts spent, and suggests nothing to buy.
import { esc, icon, toast } from '../lib/dom.js';
import { stampSVG, stampDate } from './stamp.js';
import { stamps, dayRecord, earnedRecord, placeName, COLLECTIONS, COUNTRIES, DAYS } from '../services/rewards.js';
import { activity, recAmt } from '../services/payments.js';
import { firstName } from '../services/account.js';

const SLIDE_MS = 5200;
const COUNTRY_OF = (place) => (place.length === 2 ? place : COUNTRIES.find((c) => c.name === COLLECTIONS.find((x) => x.id === place)?.country)?.id || 'np');
const monthKey = (d) => d.toISOString().slice(0, 7);
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-reduce-motion');

/** What happened in a month (default: this one). */
export function monthStory(when = new Date()) {
  const key = monthKey(when), label = when.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const days = dayRecord(), earned = earnedRecord(), st = stamps();
  // Days per place this month. A city day also counts for its country, so countries are shown only
  // when no city of theirs was visited, to avoid counting one day twice.
  const placeDays = Object.entries(days).map(([p, l]) => [p, l.filter((d) => d.startsWith(key)).length]).filter(([, n]) => n);
  const cities = placeDays.filter(([p]) => p.length > 2);
  const shown = cities.length ? cities : placeDays;
  const dayCount = new Set(Object.entries(days).filter(([p]) => (cities.length ? p.length > 2 : true)).flatMap(([, l]) => l.filter((d) => d.startsWith(key)))).size;
  const newly = Object.entries(earned).filter(([p, d]) => d.startsWith(key) && st.some((s) => s.place === p && !s.resident));
  const pay = activity().filter((r) => monthKey(new Date(r.at)) === key);
  const sent = pay.filter((r) => r.kind === 'send'), abroad = sent.filter((r) => r.toCcy && r.toCcy !== r.ccy);
  const people = new Set(sent.map((r) => r.name)).size;
  return { key, label, month: when.toLocaleDateString('en-GB', { month: 'long' }), places: shown, dayCount, newly, sent, abroad, people, stampsTotal: st.length, hidden: st.filter((s) => s.hidden).length };
}

function slides(m) {
  const name = firstName();
  const out = [{ cls: 'rc-cover', html: `<small>${esc(m.label)}</small><h2>${name ? `${esc(name)}’s` : 'Your'} ${esc(m.month)}</h2><p>A look back, made from what is recorded in this browser. Only you can see it.</p>` }];
  if (m.places.length) {
    const top = [...m.places].sort((a, b) => b[1] - a[1]);
    out.push({ cls: 'rc-places', html: `<small>Where your card went</small><h2><b class="num">${m.dayCount}</b> day${m.dayCount === 1 ? '' : 's'} in <b class="num">${top.length}</b> place${top.length === 1 ? '' : 's'}</h2>
      <ul class="rc-pl">${top.slice(0, 4).map(([p, n]) => `<li><span>${esc(placeName(p))}</span><b class="num">${n} day${n === 1 ? '' : 's'}</b></li>`).join('')}</ul><p>Days are counted, never amounts.</p>` });
  } else out.push({ cls: 'rc-places', html: `<small>Where your card went</small><h2>A quiet month</h2><p>No card days were recorded. Places join your Passport the first day you use your card there.</p>` });
  if (m.newly.length) {
    const [p, d] = m.newly[0], col = COLLECTIONS.find((c) => c.kind === 'passport' && (c.city ? c.id === p : false));
    out.push({ cls: 'rc-stamp', html: `<small>New in your Passport</small><div class="rc-st">${stampSVG({ place: p, country: COUNTRY_OF(p), name: placeName(p), sub: p.length > 2 ? 'Card earned' : 'Country', date: d, note: 'Card earned', size: 168 })}</div>
      <h2>${esc(placeName(p))}</h2><p>${col ? `The ${esc(col.designs[0].name)} card is yours, earned on ${esc(stampDate(d))}.` : `Earned on ${esc(stampDate(d))}.`}${m.newly.length > 1 ? ` And ${m.newly.length - 1} more.` : ''}</p>` });
  } else {
    const st = stamps().filter((s) => !s.earned && !s.resident && s.days > 0).sort((a, b) => b.days - a.days)[0];
    if (st) out.push({ cls: 'rc-stamp', html: `<small>On its way</small><div class="rc-st">${stampSVG({ place: st.place, country: COUNTRY_OF(st.place), name: st.name, sub: st.city ? st.country : 'Country', date: st.date, note: `${st.days} of ${DAYS} days`, size: 168 })}</div><h2>${esc(st.name)}</h2><p>${st.days} of ${DAYS} days. No rush: any day you are there counts.</p>` });
  }
  if (m.sent.length) {
    out.push({ cls: 'rc-money', html: `<small>Money you sent <span class="tag">Demo</span></small><h2><b class="num">${m.sent.length}</b> transfer${m.sent.length === 1 ? '' : 's'} to <b class="num">${m.people}</b> ${m.people === 1 ? 'person' : 'people'}</h2>
      ${m.abroad.length ? `<p>${m.abroad.length} went abroad, with no transfer fee under the proposed Resolute pricing (illustrative).</p>` : ''}
      <ul class="rc-pl">${m.sent.slice(0, 3).map((r) => `<li><span>${esc(r.name)}</span><b class="num">${esc(recAmt(r))}</b></li>`).join('')}</ul><p>Demo records: no money moved.</p>` });
  }
  out.push({ cls: 'rc-end', html: `<small>${esc(m.label)}</small><h2>That was ${esc(m.month)}</h2><p>${m.stampsTotal} stamp${m.stampsTotal === 1 ? '' : 's'} in your Passport${m.hidden ? `, ${m.hidden} hidden` : ''}. This recap stays private; copy a summary only if you want to pass it on.</p>
    <div class="rc-acts"><button type="button" class="btn lg gilt" data-rc-copy>${icon('copy', 's')}Copy a summary</button><button type="button" class="btn lg ghost" data-rc-close>Close</button></div>` });
  return out;
}

function summary(m) {
  const lines = [`My ${m.label} with Resolute (prototype)`];
  if (m.places.length) lines.push(`${m.dayCount} card day${m.dayCount === 1 ? '' : 's'} in ${m.places.map(([p]) => placeName(p)).join(', ')}`);
  if (m.newly.length) lines.push(`New stamp: ${m.newly.map(([p]) => placeName(p)).join(', ')}`);
  return lines.join('\n');
}

export function openRecap(when = new Date()) {
  const m = monthStory(when), list = slides(m), back = document.activeElement;
  const el = document.createElement('div');
  el.className = 'rc'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${m.label} recap`);
  el.innerHTML = `<div class="rc-bars">${list.map(() => '<i><b></b></i>').join('')}</div>
    <button type="button" class="rc-x" data-rc-close aria-label="Close recap">${icon('x')}</button>
    <div class="rc-stage">${list.map((s, i) => `<section class="rc-s ${s.cls}" aria-hidden="${i ? 'true' : 'false'}" aria-roledescription="slide" aria-label="${i + 1} of ${list.length}">${s.html}</section>`).join('')}</div>
    <button type="button" class="rc-nav prev" aria-label="Previous"></button><button type="button" class="rc-nav next" aria-label="Next"></button>`;
  document.body.append(el);
  let i = -1, timer = 0, startX = 0, swiped = false;
  const bars = [...el.querySelectorAll('.rc-bars b')], secs = [...el.querySelectorAll('.rc-s')];
  const go = (n) => {
    if (n < 0) n = 0;
    if (n >= list.length) { close(); return; }
    i = n; clearTimeout(timer);
    secs.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
    bars.forEach((b, k) => { b.style.animation = 'none'; b.style.width = k < i ? '100%' : '0%'; });
    const last = i === list.length - 1;
    if (!reduce() && !last) { void bars[i].offsetWidth; bars[i].style.animation = `rc-fill ${SLIDE_MS}ms linear forwards`; timer = setTimeout(() => go(i + 1), SLIDE_MS); }
    else bars[i].style.width = '100%';
  };
  const close = () => { clearTimeout(timer); document.removeEventListener('keydown', key); el.classList.add('out'); setTimeout(() => el.remove(), reduce() ? 0 : 260); back?.focus?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(i + 1); else if (e.key === 'ArrowLeft') go(i - 1); };
  document.addEventListener('keydown', key);
  el.addEventListener('click', async (e) => {
    if (swiped) { swiped = false; return; }
    if (e.target.closest('[data-rc-close]')) { close(); return; }
    if (e.target.closest('[data-rc-copy]')) { try { await navigator.clipboard.writeText(summary(m)); toast('Summary copied. Nothing was shared.'); } catch { toast('Copying is blocked here'); } return; }
    if (e.target.closest('.rc-nav.next')) go(i + 1); else if (e.target.closest('.rc-nav.prev')) go(i - 1);
  });
  el.addEventListener('pointerdown', (e) => { startX = e.clientX; });
  el.addEventListener('pointerup', (e) => { const dx = e.clientX - startX; if (Math.abs(dx) > 50) { swiped = true; go(i + (dx < 0 ? 1 : -1)); } });
  requestAnimationFrame(() => { el.classList.add('in'); go(0); el.querySelector('.rc-x').focus(); });
}
