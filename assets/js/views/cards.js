// Cards. Two screens share this view:
//
//   #cards             Your card: the selected card, and what you would do with a real one. Freeze it,
//                      look at its details, set a monthly limit, switch kinds of payment on and off,
//                      and see the everyday payments in your statement.
//   #cards-customise   The design studio: every design on a drum you can drag or swipe, and the gallery
//   #cards-<design>    of collections. A design id opens the studio on that card.
//
// What is real and what is not. No card has been issued and no provider is connected. Freezing, the
// limit and the payment switches are a simulation saved in this browser (services/cards.js), and the
// screen says so next to each of them. The payments listed come from the statement the person loaded;
// they are never described as payments made with this card.
import { esc, icon, toast } from '../lib/dom.js';
import { renderTop } from '../ui/shell.js';
import { COLLECTIONS, DESIGNS as ALL, designById, unlocked, unlock, chosen, choose, balance, COUNTRIES, countryBy, homeCountry, lineup, KINDS, kindOf, statusOf, stamps } from '../services/rewards.js';
import { openStory, collectionsHTML } from './cardstory.js';
import { cardState, setCard, cardRows, cardSpend, limitOptions, CONTROLS } from '../services/cards.js';
import { cardHTML, setFrozen, setDetails, setLocked } from '../ui/cardart.js';
import { attachLight, setStreak, REST } from '../ui/cardlight.js';
import { goWithCard } from '../ui/cardnav.js';
import { springTo, reducedMotion } from '../ui/spring.js';
import { openSheet, closeSheet } from '../ui/sheet.js';
import { money, txRow, openTxn, sourceTag } from '../ui/money.js';
import { loadSample } from './cashflow.js';

/** Thumbnails use small copies of the paintings (480 px), so the gallery does not hold 40 full-size images in memory. */
const thumb = (h) => h.replace(/assets\/cards\/([\w-]+)\.webp/g, 'assets/cards/thumb/$1.webp');
const N = ALL.length;
const mod = (i) => ((i % N) + N) % N;
const HIDE_AFTER = 30000;

export function mount(root, arg) {
  return arg ? studio(root, arg) : manage(root);
}

// ═════ Your card ═════════════════════════════════════════════════════════
function manage(root) {
  renderTop({ left: '<b>Cards</b>', finance: true });
  const d = designById(chosen());
  let st = cardState(), flipped = false, shown = false, hideT = 0, revealT = 0, txs = [];

  root.innerHTML = `<div class="page cards-pg cm">
    <section class="cm-hero" aria-labelledby="cmH">
      <div class="cm-stage${st.frozen ? ' ice' : ''}" data-stage tabindex="0" role="button">${cardHTML(d, { label: false, live: true, frozen: st.frozen })}</div>
      <div class="cm-id"><h1 id="cmH">${esc(d.name)}</h1><p>${d.en ? `${esc(d.en)} · ` : ''}${esc(d.col.name)} collection · virtual</p><div class="cm-tags" data-tags></div></div>
      <div class="qx cm-acts" role="group" aria-label="Card actions" data-acts></div>
      <p class="cm-note">${icon('info', 's')}<span>Demonstration card. No card has been issued, so freezing, limits and controls here are simulated and saved only in this browser.</span></p>
    </section>
    <div class="cm-panels">
      <section class="pn cm-limit" aria-labelledby="lmH" data-pn="limit"></section>
      <section class="pn cm-ctl" aria-labelledby="ctH" data-pn="ctl"></section>
      <section class="pn cm-tx" aria-labelledby="cxH" data-pn="tx"></section>
    </div>
  </div>`;

  const stage = root.querySelector('[data-stage]'), vc = stage.querySelector('.vc');
  const pn = (k) => root.querySelector(`[data-pn="${k}"]`);
  const light = attachLight(stage, () => vc);

  const label = () => stage.setAttribute('aria-label', `${d.name} card, ${st.frozen ? 'frozen' : 'active'}, showing the ${flipped ? 'back' : 'front'}. Demonstration card. Press Enter to turn it over`);
  const tags = () => { root.querySelector('[data-tags]').innerHTML = `${st.frozen ? `<span class="tag ice">${icon('snow', 's')}Frozen</span>` : '<span class="tag ok">Active</span>'}<span class="tag sim">Demo card · simulated</span>`; };
  const acts = () => {
    const host = root.querySelector('[data-acts]'), had = host.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    host.innerHTML = [
      ['freeze', 'snow', st.frozen ? 'Unfreeze' : 'Freeze', st.frozen],
      ['details', shown ? 'eyeoff' : 'eye', shown ? 'Hide details' : 'Details', shown],
      ['limit', 'sliders', 'Limit', null],
      ['customise', 'pen', 'Customise', null],
    ].map(([k, ic, l, on]) => `<button class="qx-b" data-act="${k}" ${on == null ? '' : `aria-pressed="${on}"`}><span class="qx-i">${icon(ic)}</span><span>${l}</span></button>`).join('');
    if (had) host.querySelector(`[data-act="${had}"]`)?.focus({ preventScroll: true });
  };

  const limit = () => {
    const sp = cardSpend(), L = st.limit, head = `<div class="sec-h"><h2 id="lmH">Monthly limit</h2><button class="sec-a" data-act="limit">Change ${icon('chevr', 's')}</button></div>`;
    if (!sp) {
      pn('limit').innerHTML = `${head}<div class="lm-top"><b class="lm-v num">${money(L, { dp: 0 })}</b><span>a month</span></div>
        <div class="lm-bar" aria-hidden="true"></div>
        <p class="lm-n">Load a statement to see how your everyday spending compares with this limit. Simulated: nothing is blocked.</p>
        <div class="empty-a"><button class="btn sm" data-sample>Try an invented statement</button></div>`;
      return;
    }
    const p = sp.total / L, over = sp.total > L;
    pn('limit').innerHTML = `${head}<div class="lm-top"><b class="lm-v num">${money(sp.total, { dp: 0 })}</b><span>of ${money(L, { dp: 0 })} · ${esc(sp.monthName)}</span></div>
      <div class="lm-bar${over ? ' over' : ''}" role="img" aria-label="${Math.round(p * 100)}% of the monthly limit"><i style="--p:${Math.min(100, p * 100).toFixed(1)}%"></i></div>
      <p class="lm-n">${over ? `<b>${money(sp.total - L, { dp: 0 })} over.</b> With this limit, a real card would have declined some of these payments.` : `${money(L - sp.total, { dp: 0 })} left.`} Measured against ${sp.count} everyday payment${sp.count === 1 ? '' : 's'} in your statement for ${esc(sp.monthName)}. Simulated: nothing is blocked.</p>`;
    requestAnimationFrame(() => pn('limit').querySelector('.lm-bar')?.classList.add('on'));
  };
  const ctl = () => {
    const sp = cardSpend();
    pn('ctl').classList.toggle('off', st.frozen);
    pn('ctl').innerHTML = `<div class="sec-h"><h2 id="ctH">Payment controls</h2><span class="tag sim">Simulated</span></div>
      <div class="ct-l">${CONTROLS.map((c) => `<label class="ct-r"><span class="ct-i">${icon(c.icon)}</span>
        <span class="ct-t"><b>${esc(c.label)}</b><small>${c.id === 'atm' && sp?.atm ? `${sp.atm} cash withdrawal${sp.atm === 1 ? '' : 's'} in your statement for ${esc(sp.monthName)}` : esc(c.sub)}</small></span>
        <span class="switch"><input type="checkbox" role="switch" data-ctl="${c.id}" ${st[c.id] ? 'checked' : ''} ${st.frozen ? 'disabled' : ''} aria-label="${esc(c.label)}"><span class="tr"></span></span></label>`).join('')}</div>
      ${st.frozen ? `<p class="ct-n ice">${icon('snow', 's')}<span>Frozen. With a real card, every payment would be declined until you unfreeze it.</span></p>`
        : `<p class="ct-n">${icon('info', 's')}<span>These switches are saved in this browser. No card provider is connected, so they change nothing outside this app.</span></p>`}`;
  };
  const tx = () => {
    txs = cardRows(6);
    pn('tx').innerHTML = `<div class="sec-h"><h2 id="cxH">Everyday payments</h2>${txs.length ? sourceTag() : ''}</div>
      ${txs.length ? `<div class="list-c">${txs.map((r, i) => txRow(r, i)).join('')}</div>
          <p class="ct-n">${icon('info', 's')}<span>From your statement: the kinds of payment a card usually makes. This demonstration card has made none.</span></p>`
        : `<div class="empty-s sm"><span class="empty-i">${icon('card')}</span><b>No card payments</b><p>This demonstration card has made no payments. Load a statement to see your everyday spending here.</p>
          <div class="empty-a"><a class="btn sm gilt" href="#insights">Add a statement</a><button class="btn sm" data-sample>Try an invented one</button></div></div>`}`;
  };

  const setFlip = (on) => { flipped = on; vc.classList.toggle('flipped', on); label(); };
  const details = (on, quiet = false) => {
    shown = on; clearTimeout(hideT); clearTimeout(revealT);
    setFlip(on);
    revealT = setTimeout(() => setDetails(vc, on), on && !reducedMotion() ? 280 : 0);
    if (on) { hideT = setTimeout(() => details(false), HIDE_AFTER); if (!quiet) toast('Details shown for 30 seconds'); }
    acts();
  };
  const freeze = () => {
    const on = !st.frozen;
    setCard({ frozen: on });
    toast(on ? 'Card frozen (simulated)' : 'Card unfrozen (simulated)');
    if (!on) setTimeout(() => light.sweep(), 520);
  };

  root.addEventListener('click', (e) => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const k = a.dataset.act;
      if (k === 'freeze') freeze();
      else if (k === 'details') details(!shown);
      else if (k === 'limit') limitSheet();
      else if (k === 'customise') goWithCard('#cards-customise', flipped ? null : vc, '.cd-card[aria-selected="true"] .vc');
      return;
    }
    if (e.target.closest('[data-stage]')) { if (shown) details(false); else setFlip(!flipped); return; }
    if (e.target.closest('[data-sample]')) { loadSample(); return; }
    const t = e.target.closest('[data-tx]'); if (t) openTxn(txs[+t.dataset.tx]);
  });
  stage.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (shown) details(false); else setFlip(!flipped); } });
  root.addEventListener('change', (e) => {
    const c = e.target.closest('[data-ctl]'); if (!c) return;
    const def = CONTROLS.find((x) => x.id === c.dataset.ctl);
    setCard({ [def.id]: c.checked });
    toast(`${def.label} ${c.checked ? 'on' : 'off'} (simulated)`);
  });

  tags(); acts(); limit(); ctl(); tx(); label();
  const hello = setTimeout(() => light.sweep(), 420);

  return {
    update(what) {
      if (what === 'cards') {
        const was = st; st = cardState();
        if (was.frozen !== st.frozen) { setFrozen(vc, st.frozen); stage.classList.toggle('ice', st.frozen); tags(); acts(); ctl(); label(); }
        if (was.limit !== st.limit) limit();
      } else if (what === 'flow') { limit(); ctl(); tx(); }
    },
    unmount() { light.destroy(); clearTimeout(hideT); clearTimeout(revealT); clearTimeout(hello); clearInterval(vc._scr); },
  };
}

function limitSheet() {
  const st = cardState(), sp = cardSpend(); let pick = st.limit;
  openSheet({ label: 'Monthly limit', html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Monthly limit</h2>
    <p>The most this card could spend in a month. This is a simulation: no card has been issued, so nothing is blocked.</p>
    <div class="lm-opts" role="radiogroup" aria-label="Monthly limit">${limitOptions().map((v) => `<button type="button" class="lm-o" role="radio" aria-checked="${v === pick}" data-v="${v}"><b class="num">${money(v, { dp: 0 })}</b><small>${sp ? `${Math.round((sp.total / v) * 100)}% used in ${esc(sp.monthName)}` : 'a month'}</small></button>`).join('')}</div>
    <div class="fl-go"><button class="btn lg gilt" data-save>Set limit</button><button class="btn lg ghost" data-sh-close>Cancel</button></div></div>`,
    onMount(b) {
      const opts = [...b.querySelectorAll('.lm-o')];
      const sel = (v) => { pick = v; opts.forEach((o) => { const on = +o.dataset.v === v; o.setAttribute('aria-checked', String(on)); o.tabIndex = on ? 0 : -1; }); };
      sel(pick);
      b.addEventListener('click', (e) => {
        const o = e.target.closest('.lm-o'); if (o) { sel(+o.dataset.v); return; }
        if (e.target.closest('[data-save]')) { closeSheet(); if (pick !== st.limit) { setCard({ limit: pick }); toast(`Monthly limit set to ${money(pick, { dp: 0 })} (simulated)`); } }
      });
      b.querySelector('.lm-opts').addEventListener('keydown', (e) => {
        const i = opts.findIndex((o) => +o.dataset.v === pick), step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (!step) return; e.preventDefault();
        const n = opts[(i + step + opts.length) % opts.length]; sel(+n.dataset.v); n.focus();
      });
    } });
}

// ═════ Design studio ═════════════════════════════════════════════════════
// Every design on a drum. It wraps round, so there is always a card either side of the centre and the
// composition stays balanced at any width. Drag or swipe with momentum; cards turn about their
// vertical axis as they leave the centre and snap into place on a spring. The light crosses each
// card's face as it passes the centre.
function studio(root, arg) {
  // One country's line-up at a time: #cards-in-np, #cards-in-uk, or a design id (its own country).
  const country = /^in-/.test(arg) ? countryBy(arg.slice(3)) : countryBy(designById(arg === 'all' ? chosen() : arg)?.col.country || homeCountry().name);
  const ALL = lineup(country.name), N = ALL.length, mod = (i) => ((i % N) + N) % N;
  const COLS = [...new Set(ALL.map((d) => d.col))];
  const want = ALL.findIndex((d) => d.id === arg);
  let idx = want >= 0 ? want : Math.max(0, ALL.findIndex((d) => d.id === chosen()));
  if (idx >= N) idx = 0;
  renderTop({ left: '<b>Cards</b>', finance: true });
  root.innerHTML = `<div class="page cards-pg cs">
    <div class="cs-bar"><a class="cs-back" href="#cards" data-back>${icon('chevl', 's')}Your card</a><span class="tag sim">Designs only</span></div>
    <nav class="cs-ctry" aria-label="Country line-up">${COUNTRIES.map((c) => `<a href="#cards-in-${c.id}" class="${c.id === country.id ? 'on' : ''}" ${c.id === country.id ? 'aria-current="page"' : ''}>${esc(c.name)}${c.id === homeCountry().id ? ' <small>yours</small>' : ''}</a>`).join('')}</nav>
    <div class="cd-head">
      <span class="cd-k">Card designs</span>
      <div class="cd-xf" aria-live="polite"><div class="cd-l on"></div><div class="cd-l"></div></div>
    </div>
    <div class="cd-stage" tabindex="0" role="listbox" aria-label="Card designs. Use the arrow keys to move, Enter to turn the card over" aria-roledescription="carousel">
      <div class="cd-track">${ALL.map((d, i) => `<div class="cd-card" role="option" id="cd-${d.id}" data-i="${i}" aria-label="${esc(d.name)}, ${esc(d.col.name)} collection${unlocked(d.col) ? '' : ', locked'}" aria-selected="${i === idx}">${cardHTML(d, { label: false, locked: !unlocked(d.col) })}<i class="cd-dim" aria-hidden="true"></i></div>`).join('')}</div>
    </div>
    <div class="cd-dots" aria-hidden="true">${COLS.map((c) => `<span class="cd-dg">${c.designs.map((d) => `<i data-dot="${d.id}"></i>`).join('')}</span>`).join('')}</div>
    <div class="cd-acts"></div>
    <p class="cd-note">${icon('info', 's')}Designs for a demonstration card. No card has been issued, and the back shows placeholders, never a real number.</p>
    <a class="cd-pass" href="#passport"><span class="cd-pass-i">${icon('globe')}</span><span><b>Resolute Passport</b><small>${stamps().length} stamp${stamps().length === 1 ? '' : 's'} · private</small></span>${icon('chevr', 's')}</a>
    ${KINDS.map((k) => { const cols = COLS.filter((c) => c.kind === k.id); if (!cols.length) return ''; return `<section class="cd-gal" aria-labelledby="gal-${k.id}">
      <div class="cd-kh"><h2 id="gal-${k.id}">${esc(k.name)} collection${k.id === 'passport' ? ` <small>${esc(country.name)} · ${esc(country.collection)}</small>` : ''}</h2><p>${esc(k.line)}. ${esc(k.how)}.</p></div>
      ${cols.map((c) => { const st = statusOf(c); return `<div class="cg" data-col="${c.id}"><div class="cg-h"><b>${esc(c.name)}</b><span class="cg-p ${st.cls}">${esc(st.text)}</span></div><small>${esc(c.sub)}</small>
        <div class="cg-row">${c.designs.map((d) => `<button class="cg-c" data-open="${d.id}" aria-label="${esc(d.name)}, ${esc(c.name)}, ${esc(k.name)} collection">${thumb(cardHTML(d, { label: false, lite: true, locked: !unlocked(c) }))}<span>${esc(d.name)}</span></button>`).join('')}</div></div>`; }).join('')}
    </section>`; }).join('')}
    <section class="cd-tiers" aria-labelledby="tierT"><h2 id="tierT">Three collections</h2><p>Loyalty earns privileges. Experience builds identity.</p>${collectionsHTML()}    </section>
  </div>`;

  const stage = root.querySelector('.cd-stage'), cards = [...root.querySelectorAll('.cd-card')];
  // x is the carousel position in cards. It is not bounded: card i sits at every x ≡ i (mod N).
  let x = idx, cancel = () => {}, W = 280, lastCol = null, flipped = false, busy = false;
  const rel = (i) => { let d = mod(i - x); if (d > N / 2) d -= N; return d; };
  const centre = () => cards[idx].querySelector('.vc');
  const light = attachLight(stage, centre, { paused: () => busy, maxX: 5, maxY: 8 });
  const measure = () => { W = cards[0].offsetWidth || 280; };
  // PERFORMANCE: a frame of carousel movement only ever changes transform and opacity, on layers the
  // browser has already drawn, and only writes a value when it has changed. No custom properties are
  // set (they would restyle every element inside each card), and nothing repaints.
  const dims = cards.map((c) => c.querySelector('.cd-dim')), vcs = cards.map((c) => c.firstElementChild), memo = cards.map(() => ({}));
  // MEMORY: only the cards near the centre hold their painting. On iPhone, 40 decoded full-size
  // paintings forced Safari to throw images away and decode them again mid-swipe, which is what made
  // the slide stutter. A card far from the centre is taken out of the render entirely (display: none).
  const plates = cards.map((c) => [...c.querySelectorAll('image')].filter((im) => /\.webp$/.test(im.getAttribute('href') || '')).map((im) => { im.dataset.src = im.getAttribute('href'); im.removeAttribute('href'); return im; }));
  const art = (i, on) => put(i, 'a', on ? '1' : '', (v) => { for (const im of plates[i]) v ? im.setAttribute('href', im.dataset.src) : im.removeAttribute('href'); });
  const put = (i, k, v, write) => { if (memo[i][k] !== v) { memo[i][k] = v; write(v); } };
  /** Where a card sits when it is `d` cards from the centre: its transform, opacity, stacking and shade. */
  const frame = (d) => {
    const a = Math.abs(d);
    // the outer edge recedes, like cards on a drum: side cards turn away from the centre
    const rot = Math.sign(d) * (Math.min(a, 1) * 42 + Math.max(0, Math.min(a, 2) - 1) * 14), sc = 1 - Math.min(a, 2) * 0.12;
    const off = Math.sign(d) * (Math.min(a, 1) * 0.62 + Math.max(0, Math.min(a, 2) - 1) * 0.33 + Math.max(0, a - 2) * 0.2);
    // depth stands in for scale(): the same size on screen, but a pure move in 3D, which Safari
    // composites without redrawing the card at each new size
    const z = 1100 - (1100 + Math.min(a, 3) * 95) / sc;
    return {
      t: `translate(-50%, -50%) perspective(1100px) translate3d(${(off * W / sc).toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${rot.toFixed(2)}deg)`,
      o: Math.max(0, Math.min(1, (2.45 - a) / 0.9)).toFixed(3), z: String(100 - Math.round(a * 10)), dim: (Math.min(1, a * 0.7) * 0.55).toFixed(3),
    };
  };
  const paint = () => {
    const rm = reducedMotion();
    cards.forEach((el, i) => {
      const d = rel(i), a = Math.abs(d);
      if (rm) {
        art(i, a < 1.5);
        put(i, 't', 'translate(-50%, -50%)', (v) => { el.style.transform = v; });
        put(i, 'o', a < 0.5 ? '1' : '0', (v) => { el.style.opacity = v; });
        put(i, 'z', a < 0.5 ? '2' : '1', (v) => { el.style.zIndex = v; });
        return;
      }
      const show = a <= 2.5;
      if (a <= 3.5) art(i, true); else if (a > 5) art(i, false);
      put(i, 'v', show ? '' : 'none', (v) => { el.style.display = v; });
      if (!show) return;
      const f = frame(d);
      put(i, 't', f.t, (v) => { el.style.transform = v; });
      put(i, 'o', f.o, (v) => { el.style.opacity = v; });
      put(i, 'z', f.z, (v) => { el.style.zIndex = v; });
      put(i, 'd', f.dim, (v) => { dims[i].style.opacity = v; });
      // light: the streak crosses the face as the card passes the centre, and rests where the hero's does
      if ((busy || i !== idx) && a < 1.6) setStreak(vcs[i], Math.max(-0.4, Math.min(1.4, REST.lx - d * 0.75)), Math.max(0, 1 - a) * (REST.lit + (1 - REST.lit) * Math.min(1, a * 3)));
    });
  };
  const settle = (i) => {
    const prev = idx; idx = mod(i);
    if (prev !== idx && flipped) { cards[prev].querySelector('.vc').classList.remove('flipped'); flipped = false; }
    cards.forEach((c, k) => c.setAttribute('aria-selected', String(k === idx)));
    stage.setAttribute('aria-activedescendant', cards[idx].id);
    root.querySelectorAll('[data-dot]').forEach((d) => d.classList.toggle('on', d.dataset.dot === ALL[idx].id));
    root.querySelectorAll('[data-open]').forEach((g) => g.toggleAttribute('aria-current', false));
    root.querySelector(`[data-open="${ALL[idx].id}"]`)?.setAttribute('aria-current', 'true');
    head(); actions();
  };
  /** Go to carousel position `t` (any integer; the card shown is t mod N).
   *  SMOOTHNESS: the glide is worked out in advance (the same spring, sampled every 1/60 s) and handed
   *  to the browser as Web Animations on transform and opacity. Safari then runs it on its compositor
   *  at the screen's own rate, even where it holds JavaScript frames to 30 a second (inside an
   *  embedded page, or in Low Power Mode), which is what made the slide feel like 20–30 fps. */
  const go = (t, v = 0) => {
    cancel(); light.release(); busy = true; settle(t);
    if (reducedMotion() || !cards[0].animate) {
      cancel = springTo({ from: x, to: t, v, k: 230, c: 24, onUpdate: (n) => { x = n; paint(); }, onDone: () => { busy = false; x = mod(x); paint(); } });
      return;
    }
    const x0 = x, pts = [[0, x0]], dt = 1 / 240; let p = x0, vel = v, time = 0;
    while (time < 1.6) {
      for (let s = 0; s < 4; s++) { vel += (-230 * (p - t) - 24 * vel) * dt; p += vel * dt; }
      time += 4 * dt; pts.push([time, p]);
      if (Math.abs(p - t) < 0.002 && Math.abs(vel) < 0.02) break;
    }
    pts[pts.length - 1][1] = t;
    const T = time, anims = [], timers = [], opts = { duration: T * 1000, easing: 'linear', fill: 'forwards' };
    cards.forEach((el, i) => {
      const d0 = rel(i), ds = pts.map(([, q]) => d0 - (q - x0));
      if (ds.every((d) => Math.abs(d) > 2.5)) { put(i, 'v', 'none', (v2) => { el.style.display = v2; }); return; }
      art(i, true); put(i, 'v', '', (v2) => { el.style.display = v2; });
      const fr = ds.map(frame), off = (j) => pts[j][0] / T;
      anims.push(el.animate(fr.map((f, j) => ({ transform: f.t, opacity: f.o, offset: off(j) })), opts));
      anims.push(dims[i].animate(fr.map((f, j) => ({ opacity: f.dim, offset: off(j) })), opts));
      // stacking changes only as a card passes another: a few timed writes, not an animation, so the
      // main thread does no work on the frames in between
      fr.forEach((f, j) => { if (j && f.z !== fr[j - 1].z) timers.push(setTimeout(() => put(i, 'z', f.z, (v2) => { el.style.zIndex = v2; }), pts[j][0] * 1000)); });
    });
    let done = false;
    const finish = (xNow) => {
      if (done) return; done = true; x = xNow;
      if (Math.abs(x - t) < 1e-6) { busy = false; x = mod(t); }
      timers.forEach(clearTimeout); paint(); anims.forEach((a) => a.cancel());
    };
    anims[0]?.finished.then(() => finish(t), () => {});
    if (!anims.length) finish(t);
    // interrupted by a new touch: stop where the cards are now
    cancel = () => {
      if (done) return;
      const ms = anims[0]?.currentTime ?? T * 1000, s = Math.min(T, ms / 1000);
      let j = pts.findIndex(([tt]) => tt >= s); if (j < 1) j = Math.max(1, j === -1 ? pts.length - 1 : 1);
      const [ta, qa] = pts[j - 1], [tb, qb] = pts[j];
      finish(qa + (qb - qa) * Math.max(0, Math.min(1, (s - ta) / Math.max(1e-6, tb - ta))));
    };
  };
  const head = () => {
    const d = ALL[idx], c = d.col, txt = `<h1>${esc(c.name)}</h1><p>${esc(kindOf(c).name)} · ${esc(c.sub)} · <b>${esc(statusOf(c).text)}</b></p>`;
    const [a, b] = root.querySelectorAll('.cd-l'), on = a.classList.contains('on') ? a : b, off = on === a ? b : a;
    if (lastCol === c.id) { on.innerHTML = txt; return; }
    lastCol = c.id; off.innerHTML = txt; off.classList.add('on'); on.classList.remove('on');
  };
  const actions = () => {
    const d = ALL[idx], c = d.col, inUse = chosen() === d.id;
    root.querySelector('.cd-acts').innerHTML = `<div class="cd-name"><b>${esc(d.name)}</b>${d.en ? `<small>${esc(d.en)}</small>` : ''}${inUse ? '<span class="tag ok">In use</span>' : ''}</div>
      <div class="cd-btns"><button class="btn lg" data-flip>${icon('refresh', 's')}${flipped ? 'Show front' : 'Show back'}</button>
      ${unlocked(c) ? (inUse ? '<a class="btn lg gilt" href="#cards" data-back>Back to your card</a>' : '<button class="btn lg gilt" data-use>Use this design</button>') : (c.kind === 'design' ? `<button class="btn lg gilt" data-unlock aria-label="Unlock the ${esc(c.name)} collection for ${c.price} ResPoints">${icon('lock', 's')}Unlock · ${c.price} pts</button>` : `<button class="btn lg gilt" data-how>${icon(c.kind === 'passport' ? 'globe' : 'star', 's')}${c.kind === 'passport' ? 'How to earn it' : 'See the milestone'}</button>`)}</div>`;
  };
  const setFlip = (on) => { flipped = on; centre().classList.toggle('flipped', on); actions(); };
  /** Leave for the card screen. The centre card travels there when it is the card in use. */
  const leave = () => goWithCard('#cards', chosen() === ALL[idx].id && !flipped && !busy ? centre() : null, '.cm-stage .vc');

  // drag / swipe with velocity; a short tap flips the centre card or brings a side card to the centre
  let sx = 0, sxIdx = 0, t0 = 0, moved = false, hist = [], downCard = null;
  stage.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; downCard = e.target.closest('.cd-card'); cancel(); light.release(); busy = true; measure(); sx = e.clientX; sxIdx = x; t0 = performance.now(); moved = false; hist = [[t0, x]]; stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); });
  stage.addEventListener('pointermove', (e) => {
    if (!stage.classList.contains('drag')) return;
    const dx = e.clientX - sx; if (Math.abs(dx) > 6) moved = true;
    x = sxIdx - dx / (W * 0.62); paint(); hist.push([performance.now(), x]); if (hist.length > 6) hist.shift();
  });
  const up = () => {
    if (!stage.classList.contains('drag')) return; stage.classList.remove('drag');
    const here = Math.round(x);
    if (!moved) { const c = downCard; if (c) { const i = +c.dataset.i; if (i === idx) { setFlip(!flipped); go(here); } else go(Math.round(x + rel(i))); } else go(here); return; }
    const [ta, xa] = hist[0], [tb, xb] = hist.at(-1), v = (xb - xa) / Math.max(0.016, (tb - ta) / 1000);
    go(Math.round(x + Math.max(-3, Math.min(3, v * 0.18))), v);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(Math.round(x) + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(Math.round(x) - 1); }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlip(!flipped); }
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) { e.preventDefault(); leave(); return; }
    if (e.target.closest('[data-flip]')) { setFlip(!flipped); return; }
    if (e.target.closest('[data-use]')) { choose(ALL[idx].id); toast(`${ALL[idx].name} is your card design`); actions(); leave(); return; }
    if (e.target.closest('[data-unlock]')) { unlockSheet(ALL[idx].col, () => refreshLocks()); return; }
    if (e.target.closest('[data-how]')) { const k = idx; openStory(k, { list: ALL, from: centre(), onUse: (d) => { choose(d.id); toast(`${d.name} is your card design`); actions(); }, onUnlock: (col, done) => unlockSheet(col, () => { refreshLocks(); done(); }), onStudio: () => {}, onEarn: () => refreshLocks() }); return; }
    const g = e.target.closest('[data-open]');
    if (g) { const j = ALL.findIndex((d) => d.id === g.dataset.open); openStory(j, { list: ALL,
      from: g.querySelector('.vc'),
      onUse: (d) => { choose(d.id); toast(`${d.name} is your card design`); if (ALL[idx].id === d.id) actions(); },
      onUnlock: (col, done) => unlockSheet(col, () => { refreshLocks(); done(); }),
      onEarn: () => refreshLocks(),
      onStudio: (k) => openFromGallery(root.querySelector(`[data-open="${ALL[k].id}"]`), k),
    }); return; }
  });
  const refreshLocks = () => { cards.forEach((c, i) => { const open = unlocked(ALL[i].col); setLocked(c.firstElementChild, !open); if (open) c.setAttribute('aria-label', c.getAttribute('aria-label').replace(/, locked$/, '')); }); root.querySelectorAll('.cg').forEach((g) => { const p = g.querySelector('.cg-p'), c = COLS.find((x) => x.id === g.dataset.col), st = statusOf(c); p.textContent = st.text; p.className = `cg-p ${st.cls}`; if (unlocked(c)) g.querySelectorAll('.vc').forEach((v) => setLocked(v, false)); }); lastCol = null; head(); actions(); };
  // gallery card → carousel: the same card travels up (shared-element transition where supported)
  const openFromGallery = (btn, i) => {
    const jump = () => { cancel(); light.release(); busy = false; x = i; settle(i); paint(); root.closest('.canvas')?.scrollTo({ top: 0 }); };
    const src = btn.querySelector('.vc');
    if (!document.startViewTransition || reducedMotion()) { jump(); stage.focus({ preventScroll: true }); return; }
    src.style.viewTransitionName = 'card-pick';
    const vt = document.startViewTransition(() => { src.style.viewTransitionName = ''; jump(); cards[i].querySelector('.vc').style.viewTransitionName = 'card-pick'; });
    vt.finished.finally(() => { cards[i].querySelector('.vc').style.viewTransitionName = ''; stage.focus({ preventScroll: true }); });
  };
  const ro = new ResizeObserver(() => { measure(); paint(); }); ro.observe(stage);
  measure(); settle(idx); paint();
  return { unmount: () => { cancel(); light.destroy(); ro.disconnect(); } };
}

function unlockSheet(col, done) {
  const have = balance(), ok = have >= col.price;
  openSheet({ label: `Unlock ${col.name}`, html: `<div class="cf-dlg"><h2 tabindex="-1" data-sh-focus>Unlock ${esc(col.name)}</h2>
    <p>${ok ? `This uses ${col.price} of your ${have} ResPoints. You keep the collection; points are demo points with no cash value.` : `You have ${have} ResPoints. This collection needs ${col.price}. Earn points for everyday actions in Rewards.`}</p>
    <div class="fl-go">${ok ? `<button class="btn lg gilt" data-yes>Unlock for ${col.price} ResPoints</button>` : '<a class="btn lg gilt" href="#rewards" data-sh-close>See how to earn points</a>'}<button class="btn lg ghost" data-sh-close>Not now</button></div></div>`,
    onMount(b) { b.querySelector('[data-yes]')?.addEventListener('click', () => { if (unlock(col)) { closeSheet(); toast(`${col.name} unlocked`); done(); } }); } });
}
