// Rewards: ResPoints balance, how points are earned (only for everyday actions, never for trading),
// sample partner offers, the way into the Passport, and a Design collection points can unlock.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { pointUnitText, EARN, NEVER, earned, spent, balance, PARTNERS, COLLECTIONS, unlocked } from '../services/rewards.js';
import { cardHTML } from '../ui/cardart.js';
import { openSheet } from '../ui/sheet.js';
import { store } from '../lib/dom.js';
import { mountOk } from '../ui/originkit.js';

export function mount(root) {
  renderTop({ left: '<b>Rewards</b>', finance: true });
  const feat = COLLECTIONS.find((c) => c.id === 'mandala'), bal = balance();
  const pages = []; for (let i = 0; i < PARTNERS.length; i += 9) pages.push(PARTNERS.slice(i, i + 9));
  root.innerHTML = `<div class="page rw">
    <header class="rw-hd">
      <span class="rw-k">ResPoints</span>
      <b class="rw-bal num" data-rw-bal><span class="rw-bal-t">${bal.toLocaleString('en-GB')}</span></b>
      <span class="rw-s">${earned()} earned · ${spent()} spent · <span class="tag sim">Demo points, no cash value</span></span>
    </header>

    <a class="cd-pass rw-pass" href="#passport"><span class="cd-pass-i">${icon('globe')}</span><span><b>Resolute Passport</b><small>Earn regional cards where you live and travel. They cannot be bought.</small></span>${icon('chevr', 's')}</a>

    <section class="rw-feat" aria-labelledby="ftT">
      <div class="rw-fa">${cardHTML(feat.designs[0], { label: false })}${cardHTML(feat.designs[1], { label: false })}</div>
      <div class="rw-fb"><span class="rw-k">Design collection</span><h2 id="ftT">${esc(feat.name)}</h2><p>${esc(feat.sub)}. Three virtual card designs. ResPoints unlock Design cards only; Passport and Signature cards are earned.</p>
        ${unlocked(feat) ? '<span class="tag ok">Unlocked</span>' : `<div class="rw-prog" role="img" aria-label="${Math.min(bal, feat.price)} of ${feat.price} points"><i style="--p:${Math.min(100, bal / feat.price * 100).toFixed(1)}%"></i></div><small>${bal >= feat.price ? 'You have enough points.' : `${feat.price - bal} more points to go`}</small>`}
        <a class="btn gilt" href="#cards-${feat.designs[0].id}">${unlocked(feat) ? 'View designs' : `Unlock for ${feat.price} ResPoints`}</a></div>
    </section>

    <section class="rw-sec" aria-labelledby="ptT"><div class="sec-h"><h2 id="ptT">Partner offers</h2><span class="tag sim">Sample partners</span></div>
      <div class="rw-pages" tabindex="0" aria-label="Partner offers, swipe for more">${pages.map((p, k) => `<div class="rw-page" aria-label="Page ${k + 1} of ${pages.length}">${p.map((o) => `<button class="rw-of ${o.boost ? 'boost' : ''}" data-of="${o.id}"><span class="rw-lg" aria-hidden="true">${o.id}</span><b>${esc(o.name)}</b><small>${esc(o.cat)}</small><span class="rw-x">${o.x}x</span></button>`).join('')}</div>`).join('')}</div>
      <div class="rw-dots" aria-hidden="true">${pages.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div>
      <p class="rw-n">Invented merchants for this prototype. Real partners and their offers come later.</p></section>

    <section class="rw-sec" aria-labelledby="erT"><div class="sec-h"><h2 id="erT">How you earn points</h2></div>
      <div class="list-c rw-earn">${EARN.map((e) => { const n = e.max ? e.count() : 0, done = e.planned ? false : e.max ? n >= e.max : e.done();
        const right = e.planned ? '<span class="tag">Planned</span>' : done ? `<span class="tag ok">${icon('check', 's')}+${e.max ? e.max * e.pts : e.pts}</span>` : `<span class="rw-pts">+${e.pts}${e.per ? ` per ${e.per}` : ''}</span>`;
        const sub = e.planned ? (e.rate || `${e.pts} points`) : e.max ? `${n} of ${e.max} done` : done ? 'Done' : 'Not done yet';
        return `<${e.go && !done && !e.planned ? `a href="${e.go}"` : 'div'} class="act rw-e"><span class="tx-ic">${icon(e.icon)}</span><span class="tx-t"><b>${esc(e.label)}</b><small>${esc(sub)}</small></span>${right}</${e.go && !done && !e.planned ? 'a' : 'div'}>`; }).join('')}</div>
      <p class="rw-never">${icon('shield', 's')}${esc(NEVER)}</p></section>
  </div>`;
  const pg = root.querySelector('.rw-pages');
  pg.addEventListener('scroll', () => { const k = Math.round(pg.scrollLeft / pg.clientWidth); root.querySelectorAll('.rw-dots i').forEach((d, i) => d.classList.toggle('on', i === k)); }, { passive: true });
  rollBalance(root, bal);
  root.addEventListener('click', (e) => {
    const o = e.target.closest('[data-of]'); if (!o) return;
    const p = PARTNERS.find((x) => x.id === o.dataset.of);
    openSheet({ label: p.name, html: `<div class="cf-dlg"><div class="rw-ofd"><span class="rw-lg lg">${p.id}</span><div><h2 tabindex="-1" data-sh-focus>${esc(p.name)}</h2><small>${esc(p.cat)} · sample partner</small></div><span class="rw-x ${p.boost ? 'boost' : ''}">${p.x}x points</span></div>
      <p>This is an invented merchant for the prototype. With real partners, paying with a Resolute card would earn ${p.x} points for every ${esc(pointUnitText())} spent here${p.boost ? ', a boosted offer for a limited time' : ''}.</p>
      <div class="fl-go"><button class="btn lg" data-sh-close>Close</button></div></div>` });
  });
  return {};
}

// The balance rolls like an odometer (Originkit's Rolling Counter, Resolute display copy) from the
// figure last seen here to the figure now. The plain number stays until the counter is ready.
function rollBalance(root, bal) {
  const el = root.querySelector('[data-rw-bal]'); if (!el) return;
  const from = Math.max(0, +store.get('rw_seen', 0) || 0), cs = getComputedStyle(el);
  const slot = document.createElement('span'); slot.className = 'rw-bal-ok'; slot.hidden = true; el.append(slot);
  const count = (value) => ({ value, min: 0, max: 999999999 });
  mountOk('counter', slot, {
    display: true, places: String(Math.max(bal, from, 1)).length, label: `${bal.toLocaleString('en-GB')} ResPoints`,
    count: count(from), theme: 'dark', textColor: cs.color, scale: 100, corner: 0, sound: false, soundVolume: 0, onChange() {},
    font: { fontFamily: 'Red Hat Display', fontWeight: 700, fontSize: parseFloat(cs.fontSize), letterSpacing: '-0.03em' },
    motion: { bounce: 40, stagger: 70, blur: 50 },
  }).then((h) => {
    if (!h) { slot.remove(); return; }
    el.querySelector('.rw-bal-t').hidden = true; slot.hidden = false; store.set('rw_seen', bal);
    if (from !== bal) setTimeout(() => h.update({ count: count(bal) }), 300);
  });
}
