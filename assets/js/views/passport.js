// Resolute Passport: a private record of the places a customer lives in and uses their card in.
// The book opens on the holder's page; below it, a world map of stamped places, collection progress,
// the stamps themselves (each can be hidden or removed), the privileges earned so far, and the places
// that can be earned next. Activity is counted in separate days, never in amounts.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { MAP } from '../ui/worldmap.js';
import { stampSVG, stampDate, haptic } from '../ui/stamp.js';
import { playUnlock } from '../ui/unlock.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { openAsk } from '../ui/asksheet.js';
import { openRecap } from '../ui/recap.js';
import { reducedMotion } from '../ui/spring.js';
import { cardHTML } from '../ui/cardart.js';
import { displayName, initials, isGuest, homeCity } from '../services/account.js';
import { COLLECTIONS, COUNTRIES, COMING, DAYS, stamps, privileges, placeOf, placeName, daysIn, daysOf, earnedOn, placeEarned, addDemoDay, hideStamp, removeStamp,
  passportPublic, setPassportPublic, memberSince, homeCountry, unlocked, kindOf, PRIVILEGE_NOTE } from '../services/rewards.js';

const COUNTRY_OF = (place) => (place.length === 2 ? place : COUNTRIES.find((c) => c.name === COLLECTIONS.find((x) => x.id === place)?.country)?.id || 'np');
let focus = '';

export function mount(root) {
  renderTop({ left: '<b>Passport</b>', finance: true });
  focus = focus || homeCountry().id;
  const draw = (opening = false) => {
    root.innerHTML = page(opening && !reducedMotion());
    bindMap(root);
    if (opening && !reducedMotion()) openBook(root);
  };
  draw(true);
  root.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-focus]'); if (f) { focus = f.dataset.focus; root.querySelectorAll('[data-focus]').forEach((b) => b.setAttribute('aria-pressed', String(b === f))); zoom(root, focus); return; }
    const s = e.target.closest('[data-stamp]'); if (s) { stampSheet(s.dataset.stamp, () => draw()); return; }
    if (e.target.closest('[data-pp-ask]')) { openAsk(); return; }
    if (e.target.closest('[data-recap]')) { openRecap(); return; }
    const d = e.target.closest('[data-day]');
    if (d) {
      const place = d.dataset.day, was = placeEarned(place); addDemoDay(place);
      if (!was && placeEarned(place)) {
        const col = COLLECTIONS.find((c) => c.kind === 'passport' && placeOf(c) === place);
        await playUnlock({ design: { ...col.designs[0], col }, place });
      } else toast(`Demo day recorded in ${placeName(place)} · ${Math.min(daysIn(place), DAYS)} of ${DAYS}`);
      draw(); return;
    }
    const pv = e.target.closest('[data-public]'); if (pv) { setPassportPublic(pv.checked); toast(pv.checked ? 'Sharing allowed. Hidden stamps are never shared.' : 'Passport is private'); }
  });
  return {};
}

function page(cover = false) {
  const st = stamps(), visible = st.filter((s) => !s.hidden), pv = privileges(), kinds = ['passport', 'design', 'signature'];
  const prog = kinds.map((k) => { const cols = COLLECTIONS.filter((c) => c.kind === k); return [k, cols.filter((c) => unlocked(c)).length, cols.length]; });
  const name = isGuest() ? 'Guest' : displayName() || 'Card holder', home = homeCountry();
  const next = COLLECTIONS.filter((c) => c.kind === 'passport' && !placeEarned(placeOf(c)) && (c.country === COUNTRIES.find((x) => x.id === focus)?.name || !c.city))
    .filter((c, i, a) => a.findIndex((x) => placeOf(x) === placeOf(c)) === i).slice(0, 6);
  return `<div class="page pp">
    <section class="pp-book" aria-label="Your Passport">
      <div class="pp-inner">
        <div class="pp-guil" aria-hidden="true"></div>
        <div class="pp-hd"><span>Resolute Passport</span><span class="pp-priv">${icon('lock', 's')}${passportPublic() ? 'Sharing allowed' : 'Private'}</span></div>
        <div class="pp-holder">
          <span class="pp-photo" aria-hidden="true">${esc(isGuest() ? 'R' : initials() || 'R')}</span>
          <dl>
            <div><dt>Holder</dt><dd>${esc(name)}</dd></div>
            <div><dt>Home</dt><dd>${esc([homeCity(), home.name].filter(Boolean).join(', '))}</dd></div>
            <div><dt>Member since</dt><dd>${esc(stampDate(memberSince()))}</dd></div>
            <div><dt>Stamps</dt><dd>${st.length}${st.length - visible.length ? ` <small>(${st.length - visible.length} hidden)</small>` : ''}</dd></div>
          </dl>
        </div>
        <p class="pp-mrz" aria-hidden="true">P&lt;RES&lt;${esc(name.toUpperCase().replace(/[^A-Z]/g, '<').slice(0, 18))}&lt;&lt;${String(st.length).padStart(2, '0')}&lt;&lt;&lt;&lt;&lt;&lt;&lt;</p>
      </div>
      ${cover ? '<div class="pp-cover" aria-hidden="true"><div class="pp-cv-in"><img src="assets/brand/emblem-256.png" alt="" width="92" height="92"><b>RESOLUTE</b><span>PASSPORT</span></div></div>' : ''}
    </section>

    <button type="button" class="pp-recap" data-recap><span class="ic">${icon('star', 's')}</span><span><b>Your ${esc(new Date().toLocaleDateString('en-GB', { month: 'long' }))} recap</b><small>Places, stamps and transfers this month. Private to you.</small></span>${icon('chevr', 's')}</button>
    <section class="pp-sec pp-map" aria-labelledby="ppMapH">
      <div class="sec-h"><h2 id="ppMapH">Your map</h2><span class="tag">${visible.length} place${visible.length === 1 ? '' : 's'}</span></div>
      <div class="pp-mapbox">${mapSVG(visible)}</div>
      <div class="pp-cty" role="group" aria-label="Zoom to a country">
        <button type="button" class="chip" data-focus="world" aria-pressed="${focus === 'world'}">World</button>
        ${COUNTRIES.map((c) => `<button type="button" class="chip" data-focus="${c.id}" aria-pressed="${focus === c.id}">${esc(c.name)}</button>`).join('')}
        ${COMING.map((c) => `<button type="button" class="chip pp-soon" data-focus="${c.id}" aria-pressed="${focus === c.id}">${esc(c.name)} <small>soon</small></button>`).join('')}
      </div>
      <p class="pp-cap" data-cap>${esc(caption(focus))}</p>
    </section>

    <section class="pp-sec" aria-labelledby="ppProgH">
      <div class="sec-h"><h2 id="ppProgH">Collections</h2><a class="sec-a" href="#cards-all">All cards ${icon('chevr', 's')}</a></div>
      <div class="pp-prog">${prog.map(([k, a, b]) => { const kd = COLLECTIONS.find((c) => c.kind === k) && kindOf({ kind: k }); return `<div class="pp-pr"><div><b>${esc(kd.name)}</b><small>${esc(kd.how)}</small></div><span class="num">${a}<small>/${b}</small></span><span class="pp-bar"><i style="width:${(a / b * 100).toFixed(1)}%"></i></span></div>`; }).join('')}</div>
    </section>

    <section class="pp-sec" aria-labelledby="ppStH">
      <div class="sec-h"><h2 id="ppStH">Stamps</h2><button type="button" class="chip pp-ask" data-pp-ask>${icon('chats', 's')}Ask about my Passport</button></div><p class="pp-tip">Tap a stamp to see its story, hide it or remove it.</p>
      ${st.length ? `<div class="pp-stamps">${st.map((s) => `<button type="button" class="pp-st ${s.hidden ? 'hid' : ''}" data-stamp="${esc(s.place)}" aria-label="${esc(s.name)}${s.hidden ? ', hidden' : ''}">${stampSVG({ place: s.place, country: COUNTRY_OF(s.place), name: s.name, sub: s.city ? s.country : 'Country', date: s.date, note: s.resident ? 'Resident' : s.earned ? 'Card earned' : `${Math.min(s.days, DAYS)} of ${DAYS} days`, size: 132 })}${s.hidden ? `<span class="pp-hid">${icon('eye', 's')}Hidden</span>` : ''}</button>`).join('')}</div>`
        : `<div class="empty-s"><span class="empty-i">${icon('globe')}</span><b>No stamps yet</b><p>Your home appears here once you add it to your profile, and places you use your card in join it.</p></div>`}
    </section>

    <section class="pp-sec" aria-labelledby="ppPvH">
      <div class="sec-h"><h2 id="ppPvH">Your privileges</h2><span class="tag sim">Illustrative</span></div>
      ${pv.length ? `<div class="pp-pv">${pv.map((p) => `<div class="pp-pvc"><b>${esc(p.name)}</b><ul>${p.perks.map((x) => `<li>${icon('check', 's')}<span>${esc(x)}</span></li>`).join('')}</ul></div>`).join('')}</div>`
        : '<p class="pp-fine">Earn a Passport card to see its local privileges here.</p>'}
      <p class="pp-fine">${icon('info', 's')}They stay yours whichever card design you use. ${esc(PRIVILEGE_NOTE)}</p>
    </section>

    ${next.length ? `<section class="pp-sec" aria-labelledby="ppNxH">
      <div class="sec-h"><h2 id="ppNxH">Earn next</h2><span class="tag sim">Demo days</span></div>
      <div class="pp-next">${next.map((c) => { const p = placeOf(c), n = Math.min(daysIn(p), DAYS); return `<div class="pp-nx"><span class="pp-nxa">${cardHTML(c.designs[0], { label: false, lite: true, locked: true })}</span>
        <div class="pp-nxb"><b>${esc(placeName(p))}</b><small>${c.city ? esc(c.country) : esc(COUNTRIES.find((x) => x.id === p)?.collection || '')} · ${n} of ${DAYS} days</small><span class="cst-days">${Array.from({ length: DAYS }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span></div>
        <button type="button" class="btn sm ghost" data-day="${esc(p)}" aria-label="Record a demo day in ${esc(placeName(p))}">${icon('plus', 's')}Demo day</button></div>`; }).join('')}</div>
      <p class="pp-fine">${icon('info', 's')}Demo: the card is not live, so a button records a pretend day of card use. Any amount counts, even one coffee, and there is nothing to spend to reach.</p>
    </section>` : ''}

    <section class="pp-sec" aria-labelledby="ppPrH">
      <div class="sec-h"><h2 id="ppPrH">Privacy</h2></div>
      <div class="list-c"><label class="act pp-sw"><span class="tx-t"><b>Allow sharing my Passport</b><small>Off by default. Sharing comes later; hidden stamps are never shared.</small></span><span class="switch"><input type="checkbox" data-public ${passportPublic() ? 'checked' : ''}><span class="tr"></span></span></label></div>
      <p class="pp-fine">${icon('lock', 's')}Your Passport is kept in this browser in the prototype. Removing a stamp deletes its record of days; a card you earned stays yours.</p>
    </section>
  </div>`;
}

function caption(f) {
  if (f === 'world') return 'Gold: places in your Passport. Outlined: countries Resolute covers. Dotted: coming next.';
  const c = COUNTRIES.find((x) => x.id === f); if (c) return `${c.name} · ${c.collection}. Pins show its cities: gold where you have a stamp.`;
  const s = COMING.find((x) => x.id === f); return s ? `${s.name} · ${s.collection} (working title). ${s.line}. Coming later; its privileges are not set yet.` : '';
}

function mapSVG(st) {
  const have = new Set(st.map((s) => s.place)), countries = new Set(st.map((s) => COUNTRY_OF(s.place)));
  const cities = COLLECTIONS.filter((c) => c.city);
  return `<svg class="pp-svg" viewBox="0 0 ${MAP.W} ${MAP.H}" role="img" aria-label="World map. ${countries.size ? `Stamped: ${[...countries].map((c) => COUNTRIES.find((x) => x.id === c)?.name).filter(Boolean).join(', ')}.` : 'No stamps yet.'}">
    <g class="pp-z">
      <path class="pp-w" d="${MAP.world}"/>
      ${COUNTRIES.map((c) => `<path class="pp-c ${countries.has(c.id) ? 'on' : ''}" d="${MAP.detail[c.id]}"/>`).join('')}
      ${COMING.map((c) => `<path class="pp-c soon" d="${MAP.detail[c.id]}"/>`).join('')}
      <g class="pp-pins">${cities.map((c) => { const p = MAP.pins[c.id]; return p ? `<circle class="pp-pin ${have.has(c.id) ? 'on' : ''}" cx="${p[0]}" cy="${p[1]}" r="1.6"><title>${esc(c.city)}</title></circle>` : ''; }).join('')}</g>
    </g></svg>`;
}

function bindMap(root) { requestAnimationFrame(() => zoom(root, focus, true)); }
function zoom(root, f, instant = false) {
  const g = root.querySelector('.pp-z'); if (!g) return;
  let s = 1, tx = 0, ty = 0;
  if (f !== 'world' && MAP.box[f]) {
    const [x0, y0, x1, y1] = MAP.box[f], pad = f === 'np' ? 1.0 : 0.55, bw = (x1 - x0) * (1 + pad * 2), bh = (y1 - y0) * (1 + pad * 2);
    s = Math.min(MAP.W / bw, MAP.H / bh); tx = MAP.W / 2 - ((x0 + x1) / 2) * s; ty = MAP.H / 2 - ((y0 + y1) / 2) * s;
  }
  g.style.transition = instant || reducedMotion() ? 'none' : 'transform .9s cubic-bezier(.3,.8,.2,1)';
  g.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  g.style.setProperty('--z', s);
  root.querySelectorAll('.pp-pin').forEach((c) => c.setAttribute('r', (Math.max(1.6, 4.2 / s)).toFixed(2)));
  root.querySelector('.pp-svg')?.style.setProperty('--sw', (1 / s).toFixed(4));
  const cap = root.querySelector('[data-cap]'); if (cap) cap.textContent = caption(f);
}

function openBook(root) {
  const cover = root.querySelector('.pp-cover'), inner = root.querySelector('.pp-inner');
  if (!cover) return;
  cover.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(0deg)', offset: 0.25 }, { transform: 'rotateY(-168deg)' }], { duration: 1300, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' })
    .finished.then(() => { cover.style.visibility = 'hidden'; }, () => {});
  inner.animate([{ opacity: 0.4, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: 500, easing: 'ease-out', fill: 'backwards' });
  root.querySelectorAll('.pp-sec').forEach((el, j) => el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 500, delay: 900 + j * 80, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}

// A stamp's story: the stamp pressed onto the page, the design behind it, the days that earned it
// and what it gives, then the controls to hide or remove it. Nothing here asks for spending: days are
// counted, never amounts, and privileges are marked illustrative until partners confirm them.
function stampSheet(place, redraw) {
  const s = stamps().find((x) => x.place === place); if (!s) return;
  const col = COLLECTIONS.find((c) => c.kind === 'passport' && placeOf(c) === place);
  const d0 = col?.designs[0], days = daysOf(place), perks = col?.perks || [];
  const art = d0?.src ? `<img src="${esc(d0.src.replace('assets/cards/', 'assets/cards/thumb/'))}" alt="" class="pp-art" loading="lazy">` : '';
  const steps = [];
  if (s.resident) steps.push({ on: true, t: 'Home', d: `Your home from sign-up${memberSince() ? `, ${stampDate(memberSince())}` : ''}` });
  days.forEach((iso, k) => steps.push({ on: true, t: `Day ${k + 1}`, d: `Card used here · ${stampDate(iso)} <small class="tag">Demo day</small>` }));
  if (!s.resident && !s.earned) for (let k = days.length; k < DAYS; k++) steps.push({ on: false, t: `Day ${k + 1}`, d: 'Any day you use the card here. Any amount counts.' });
  if (s.earned) steps.push({ on: true, gold: true, t: 'Earned', d: `${d0 ? `The ${esc(d0.name)} card is yours` : 'Earned'}${earnedOn(place) ? ` · ${stampDate(earnedOn(place))}` : ''}` });
  openSheet({ label: `${s.name} stamp`, html: `<div class="cf-dlg pp-sh">
    <div class="pp-shs pp-press">${stampSVG({ place: s.place, country: COUNTRY_OF(s.place), name: s.name, sub: s.city ? s.country : 'Country', date: s.date, note: s.resident ? 'Resident' : s.earned ? 'Card earned' : `${Math.min(s.days, DAYS)} of ${DAYS} days`, size: 190 })}</div>
    <h2 tabindex="-1" data-sh-focus>${esc(s.name)}</h2>
    <p class="pp-sub">${esc(s.city ? s.country : 'Country stamp')}${col?.collection ? ` · ${esc(col.collection)}` : ''}</p>
    ${col?.story ? `<section class="pp-story">${art}<div><h3>The design</h3><p>${esc(col.story)}</p></div></section>` : ''}
    <section class="pp-jr" aria-label="How this stamp was earned"><h3>Your days here</h3>
      <ol>${steps.map((x) => `<li class="${x.on ? 'on' : ''}${x.gold ? ' gold' : ''}"><b>${esc(x.t)}</b><span>${x.d}</span></li>`).join('')}</ol></section>
    ${perks.length ? `<section class="pp-pk"><h3>What it gives <span class="tag">Illustrative</span></h3>
      <ul>${perks.map((k) => `<li class="${s.earned ? 'on' : ''}">${icon(s.earned ? 'check' : 'lock', 's')}${esc(k)}</li>`).join('')}</ul>
      <p class="pp-fine">${s.earned ? 'Yours while you hold this stamp' : 'Opens once the stamp is earned'}. Proposed benefits, not confirmed with partners; they never depend on your AI plan.</p></section>` : ''}
    <div class="fl-go">
      ${col ? `<a class="btn lg gilt" href="#cards-${esc(d0.id)}" data-sh-close>See the card</a>` : ''}
      <button class="btn lg ghost" data-hide>${s.hidden ? 'Show this stamp' : 'Hide this stamp'}</button>
      ${s.resident ? '' : '<button class="btn lg ghost pp-rm" data-rm>Remove this stamp</button>'}
    </div>
    <p class="pp-fine">${s.resident ? 'A home stamp follows your profile. Change your home city in your profile to change it.' : 'Removing deletes the record of days in this place. A card you earned stays yours.'}</p></div>`,
    onMount(b) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) haptic();
      b.querySelector('[data-hide]')?.addEventListener('click', () => { hideStamp(place, !s.hidden); closeSheet(); toast(s.hidden ? 'Stamp shown' : 'Stamp hidden'); redraw(); });
      const rm = b.querySelector('[data-rm]');
      rm?.addEventListener('click', () => {
        if (!rm.dataset.armed) { rm.dataset.armed = '1'; rm.textContent = 'Tap again to remove it'; rm.classList.add('danger'); return; }
        removeStamp(place); closeSheet(); toast(`${s.name} stamp removed`); redraw();
      });
    } });
}
