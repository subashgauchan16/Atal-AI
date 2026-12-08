// Card showcase: tap a design in the gallery and it lifts out of the list, spins once and settles,
// floating, in the middle of the screen, with what the design is, the theme behind it and the tier it
// belongs to. Swipe or use the arrows to move through the designs; tap the card to turn it over.
//
// SMOOTHNESS: every movement here is a Web Animation or a CSS animation on transform and opacity, so
// Safari runs it on its compositor at the screen's own rate. The only per-frame JavaScript is the
// existing pointer light (ui/cardlight.js), which stops when the finger lifts.
import { esc, icon } from '../lib/dom.js';
import { DESIGNS, unlocked, isHomeCity, chosen, TIERS, TIER_ROWS, TIER_NOTE, tierOf, spendRule, addDemoSpend, balance, countryBy } from '../services/rewards.js';
import { cardHTML } from '../ui/cardart.js';
import { attachLight } from '../ui/cardlight.js';
import { reducedMotion } from '../ui/spring.js';


/** The Standard / Plus / Premium comparison. Four fixed columns that wrap their text, so it fits a
 *  phone without sideways scrolling. `hi` marks one tier's column. */
export function tierTableHTML(hi = '') {
  const cell = (v) => (v === true ? `${icon('check', 's tt-y')}<span class="sr">Included</span>` : v === false ? '<span class="tt-no" aria-hidden="true">—</span><span class="sr">Not included</span>' : esc(v));
  return `<div class="tt">
    <table class="tt-t">
      <caption class="sr">Card design tiers compared</caption>
      <thead><tr><th scope="col"><span class="sr">Feature</span></th>${TIERS.map((t) => `<th scope="col" class="t-${t.id} ${t.id === hi ? 'hi' : ''}"><b>${esc(t.name)}</b><small>${esc(t.price)}</small></th>`).join('')}</tr></thead>
      <tbody>${TIER_ROWS.map(([f, ...v]) => `<tr><th scope="row">${esc(f)}</th>${v.map((x, j) => `<td class="${TIERS[j].id === hi ? 'hi' : ''}">${cell(x)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="tt-n">${icon('info', 's')}${esc(TIER_NOTE)}</p>
  </div>`;
}

/**
 * Open the showcase on design `i`.
 *   from      the gallery card it lifts out of (and returns to on close), if any
 *   onUse(d)  make d the card's design;  onUnlock(col, done);  onStudio(i)  open the full studio on i
 */
export function openStory(i, { list = DESIGNS, from = null, onUse, onUnlock, onStudio, onSpend } = {}) {
  const ALL = list, N = ALL.length, mod = (k) => ((k % N) + N) % N;
  const still = reducedMotion();
  let idx = mod(i), back = document.activeElement, closing = false;
  const wrap = document.createElement('div');
  wrap.className = 'cst';
  wrap.innerHTML = `<div class="cst-bg" aria-hidden="true">${TIERS.map((t) => `<video class="cst-vid" data-t="${t.id}" src="assets/cards/tier-${t.id}.mp4" muted playsinline loop preload="auto" disablepictureinpicture></video>`).join('')}<i class="cst-glow"></i></div>
    <section class="cst-sc" role="dialog" aria-modal="true" aria-labelledby="cstH" tabindex="-1">
      <div class="cst-top"><button type="button" class="ib cst-x" data-close aria-label="Close">${icon('x')}</button><span class="cst-tier" data-tier></span></div>
      <div class="cst-stage">
        <button type="button" class="ib cst-nav p" data-step="-1" aria-label="Previous design">${icon('chevl')}</button>
        <div class="cst-fly"><div class="cst-float"><div class="cst-card" data-card></div><i class="cst-shine" aria-hidden="true"></i></div><i class="cst-floor" aria-hidden="true"></i></div>
        <button type="button" class="ib cst-nav n" data-step="1" aria-label="Next design">${icon('chevr')}</button>
      </div>
      <p class="cst-hint" aria-hidden="true">Tap the card to turn it over · swipe for the next</p>
      <div class="cst-body" data-body aria-live="polite"></div>
    </section>`;
  document.body.appendChild(wrap);
  document.documentElement.classList.add('cst-open');
  const sc = wrap.querySelector('.cst-sc'), fly = wrap.querySelector('.cst-fly'), host = wrap.querySelector('[data-card]'), body = wrap.querySelector('[data-body]');
  const vc = () => host.querySelector('.vc');
  const light = attachLight(wrap.querySelector('.cst-stage'), vc, { maxX: 6, maxY: 9 });

  const actions = (d) => {
    const c = d.col, open = unlocked(c), inUse = chosen() === d.id;
    const main = !open ? `<button class="btn lg gilt" data-unlock>Unlock for ${c.price} ResPoints</button>`
      : inUse ? `<span class="btn lg ghost cst-inuse" aria-disabled="true">${icon('check', 's')}Your card design</span>`
        : '<button class="btn lg gilt" data-use>Use this design</button>';
    const r = !open ? spendRule(c) : null;
    // two ways in: ResPoints now, or spending the minimum in that place with the card
    const ways = !open ? `<div class="cst-ways"><h3>Two ways to unlock</h3>
      <div class="cst-way"><span class="cst-wn">1</span><div><b>With ResPoints</b><small>${c.price} ResPoints · you have ${balance()}</small></div></div>
      ${r ? `<div class="cst-way"><span class="cst-wn">2</span><div><b>Spend ${esc(r.fmt(r.target))} ${esc(r.where)}</b><small>with your Resolute card · ${esc(r.fmt(Math.min(r.done, r.target)))} of ${esc(r.fmt(r.target))}</small>
        <span class="cst-bar" role="progressbar" aria-label="Spent ${esc(r.where)}" aria-valuemin="0" aria-valuemax="${r.target}" aria-valuenow="${Math.min(r.done, r.target)}"><i style="width:${Math.min(100, (r.done / r.target) * 100).toFixed(1)}%"></i></span>
        <button type="button" class="btn sm ghost cst-demo" data-demo-spend>${icon('plus', 's')}Add a demo purchase ${esc(r.where)}</button>
        <small class="cst-dn">Demo: the card is not live, so this adds pretend spending to show how unlocking works. No money moves.</small></div></div>` : ''}
    </div>` : '';
    return `<div class="cst-acts">${main}<button class="btn lg ghost" data-studio>Open in the studio</button></div>${ways}`;
  };
  /** What the card is made of and how it behaves. Physical cards are planned, so their lines say so. */
  const specs = (d) => {
    const c = d.col, t = tierOf(c);
    const art = { plate: 'Oil-style painting, made in Higgsfield from our own brief', dhaka: 'Dhaka weave, drawn in code', mandala: 'Fine gold line, drawn in code', fluid: 'Flowing colour, drawn in code' }[d.art] || 'Artwork';
    const rows = [
      ['Card', 'Virtual debit card (demo)'],
      ['Line-up', `${c.country || 'Nepal'} · ${c.name} collection`],
      ['Tier', `${t.name}`],
      ['Artwork', art],
      ['Finish', d.art === 'fluid' ? 'Gloss, with moving light' : 'Matte, gold rim, moving light'],
      ['Physical card', `Planned · ${t.id === 'premium' ? 'metal' : t.id === 'plus' ? 'recycled plastic, soft-touch' : 'recycled plastic'}`],
      ['Size', 'Standard bank card, 85.6 × 54 mm'],
      ['Pay', 'Contactless and online, when live'],
      ['Currency', `${countryBy(c.country || 'Nepal').ccy}, and others at the exchange rate`],
    ];
    return `<div class="cst-specs"><h3>Card specs</h3><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`;
  };
  // the tier's backdrop: a short silent loop made in Higgsfield (assets/cards/tier-<id>.mp4), the same
  // motion for every tier with small changes (dust, glow, gold). It cross-fades when the tier changes.
  // All three loops are loaded up front and stacked, so changing tier is a cross-fade between two
  // videos that are already playing: no black gap while a new file loads.
  const vids = Object.fromEntries([...wrap.querySelectorAll('.cst-vid')].map((v) => [v.dataset.t, v]));
  let curVid = null;
  const setVideo = (id) => {
    const next = vids[id], prev = curVid; if (!next || next === prev) return;
    curVid = next;
    if (!still) next.play().catch(() => {});
    next.style.zIndex = '1'; if (prev) prev.style.zIndex = '0';
    next.animate([{ opacity: prev ? 0 : 0 }, { opacity: 0.9 }], { duration: prev ? 700 : 500, easing: 'ease-in-out', fill: 'forwards' });
    if (prev) prev.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 700, easing: 'ease-in-out', fill: 'forwards' }).finished.then(() => { if (curVid !== prev) prev.pause(); }, () => {});
  };
  const fill = (d, quiet = false) => {
    const c = d.col, t = tierOf(c), sibs = c.designs;
    if (wrap.dataset.tier !== t.id) setVideo(t.id);
    wrap.dataset.tier = t.id;
    wrap.style.setProperty('--cst-c', d.c?.[1] || '#d8b36f');
    wrap.querySelector('[data-tier]').innerHTML = `${esc(t.name)}<small>${c.price === 0 ? 'Free' : isHomeCity(c) ? 'Your city · free' : unlocked(c) ? 'Unlocked' : `${c.price} ResPoints`}</small>`;
    host.innerHTML = cardHTML(d, { label: true, locked: !unlocked(c) });
    body.innerHTML = `
      <div class="cst-id"><h2 id="cstH">${esc(d.name)}</h2>${d.en ? `<p class="cst-en">${esc(d.en)}</p>` : ''}<p class="cst-col">${esc(c.name)} collection${c.country ? ` · ${esc(c.country)}` : ''} · <b class="t-${t.id}">${esc(t.name)}</b></p></div>
      ${sibs.length > 1 ? `<div class="cst-sib" role="group" aria-label="Other designs in ${esc(c.name)}">${sibs.map((s) => `<button type="button" class="chip ${s.id === d.id ? 'on' : ''}" data-go="${s.id}" ${s.id === d.id ? 'aria-current="true"' : ''}>${esc(s.name)}</button>`).join('')}</div>` : ''}
      ${actions(d)}
      <div class="cst-ben"><h3>${esc(t.name)} benefits <small>demo</small></h3><ul>${TIER_ROWS.slice(2).map(([f, ...v]) => { const x = v[TIERS.findIndex((q) => q.id === t.id)]; return x === false ? '' : `<li><span>${esc(f)}</span><b>${x === true ? icon('check', 's tt-y') : esc(x)}</b></li>`; }).join('')}</ul></div>
      <div class="cst-txt"><h3>The theme</h3><p>${esc(c.story || c.sub)}</p><h3>Why choose it</h3><p>${esc(c.why || '')}</p></div>
      ${specs(d)}
      <h3 class="cst-th">Standard, Plus and Premium</h3>
      ${tierTableHTML(t.id)}`;
    if (!still && !quiet) body.querySelectorAll('.cst-id, .cst-sib, .cst-acts, .cst-ways, .cst-ben, .cst-txt, .cst-specs, .cst-th, .tt').forEach((el, j) => el.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 140 + j * 55, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  };

  // the entrance: from the gallery card to the centre, with one full turn on the way
  const enter = () => {
    const d = ALL[idx]; fill(d);
    if (still) return;
    wrap.querySelector('.cst-bg').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    const a = from?.getBoundingClientRect(), b = fly.getBoundingClientRect();
    const start = a && a.width ? `translate(${(a.left + a.width / 2 - (b.left + b.width / 2)).toFixed(1)}px, ${(a.top + a.height / 2 - (b.top + b.height / 2)).toFixed(1)}px) scale(${(a.width / b.width).toFixed(3)})` : 'translateY(40px) scale(.8)';
    fly.animate([{ transform: start, opacity: a ? 1 : 0 }, { transform: 'translateY(-18px) scale(1.04)', opacity: 1, offset: 0.62 }, { transform: 'none', opacity: 1 }], { duration: 760, easing: 'cubic-bezier(.22,.9,.24,1)' });
    vc()?.querySelector('.vc-in')?.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)' }], { duration: 1050, delay: 90, easing: 'cubic-bezier(.35,.65,.2,1)' });
    sc.querySelectorAll('.cst-top, .cst-nav, .cst-hint').forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 350, fill: 'backwards' }));
  };

  // moving to another design: the card turns away to one side and the next turns in from the other
  let stepping = false;
  const show = async (j, dir) => {
    if (stepping || closing) return;
    j = mod(j); if (j === idx) return;
    stepping = true; light.release();
    if (!still) await fly.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 38}%) rotateY(${dir * 38}deg) scale(.86)`, opacity: 0 }], { duration: 210, easing: 'cubic-bezier(.4,0,1,1)' }).finished.catch(() => {});
    idx = j; fill(ALL[idx]);
    if (!still) await fly.animate([{ transform: `translateX(${dir * 38}%) rotateY(${-dir * 38}deg) scale(.86)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.25,1.08)' }).finished.catch(() => {});
    stepping = false;
  };

  const close = async () => {
    if (closing) return; closing = true; light.destroy();
    if (!still) {
      const a = from?.isConnected && ALL[idx].id === from.closest('[data-open]')?.dataset.open ? from.getBoundingClientRect() : null, b = fly.getBoundingClientRect();
      const end = a && a.width && a.bottom > 0 && a.top < innerHeight ? `translate(${(a.left + a.width / 2 - (b.left + b.width / 2)).toFixed(1)}px, ${(a.top + a.height / 2 - (b.top + b.height / 2)).toFixed(1)}px) scale(${(a.width / b.width).toFixed(3)})` : 'translateY(30px) scale(.9)';
      body.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      sc.querySelectorAll('.cst-top, .cst-nav, .cst-hint').forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }));
      wrap.querySelector('.cst-bg').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 80, fill: 'forwards' });
      await fly.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: a ? 1 : 0 }], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished.catch(() => {});
    }
    wrap.remove(); document.documentElement.classList.remove('cst-open'); removeEventListener('keydown', key, true);
    back?.focus?.({ preventScroll: true });
  };

  // swipe on the stage; a short tap on the card turns it over
  let sx = 0, sy = 0, down = false;
  const stage = wrap.querySelector('.cst-stage');
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('.cst-nav')) return; down = true; sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    if (!down) return; down = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy)) { show(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && e.target.closest('[data-card]')) vc()?.classList.toggle('flipped');
  });
  stage.addEventListener('pointercancel', () => { down = false; });

  wrap.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { close(); return; }
    const st = e.target.closest('[data-step]'); if (st) { const dir = Number(st.dataset.step); show(idx + dir, dir); return; }
    const g = e.target.closest('[data-go]'); if (g) { const j = ALL.findIndex((d) => d.id === g.dataset.go); show(j, j > idx ? 1 : -1); return; }
    if (e.target.closest('[data-use]')) { onUse?.(ALL[idx]); fill(ALL[idx]); return; }
    if (e.target.closest('[data-demo-spend]')) { const c = ALL[idx].col, r = spendRule(c); if (!r) return; addDemoSpend(c, Math.ceil(r.target / 4)); const now = unlocked(c); onSpend?.(c, now); fill(ALL[idx], true); return; }
    if (e.target.closest('[data-unlock]')) { onUnlock?.(ALL[idx].col, () => fill(ALL[idx])); return; }
    if (e.target.closest('[data-studio]')) { const j = idx; from = null; close().then(() => onStudio?.(j)); }
  });
  const key = (e) => {
    if (!wrap.isConnected || document.querySelector('.shw')) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1, 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1, -1); }
  };
  addEventListener('keydown', key, true);

  enter();
  sc.focus({ preventScroll: true });
  return { close };
}
