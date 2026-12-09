// Card showcase: tap a design in the gallery and it lifts out of the list, spins once and settles,
// floating, in the middle of the screen, with what the design is, the theme behind it and the tier it
// belongs to. Swipe or use the arrows to move through the designs; tap the card to turn it over.
//
// SMOOTHNESS: every movement here is a Web Animation or a CSS animation on transform and opacity, so
// Safari runs it on its compositor at the screen's own rate. The only per-frame JavaScript is the
// existing pointer light (ui/cardlight.js), which stops when the finger lifts.
import { esc, icon } from '../lib/dom.js';
import { DESIGNS, unlocked, chosen, KINDS, kindOf, statusOf, balance, countryBy, DAYS, placeOf, placeName, daysIn, residentOf, addDemoDay, placeEarned, MILESTONES, milestoneMet, markMilestoneDemo, PRIVILEGE_NOTE } from '../services/rewards.js';
import { playUnlock } from '../ui/unlock.js';
import { openSheet } from '../ui/sheet.js';
import { mountOk } from '../ui/originkit.js';
import { cardHTML } from '../ui/cardart.js';
import { attachLight } from '../ui/cardlight.js';
import { reducedMotion } from '../ui/spring.js';


/** The three collections side by side: how each is earned and what it gives. Fixed columns that wrap,
 *  so it fits a phone without sideways scrolling. `hi` marks one column. */
const ROWS = [
  ['How you get it', 'Live there, or use your card there on 3 separate days', 'ResPoints, or free', 'Loyalty milestones over time'],
  ['Can it be bought', false, true, false],
  ['Local privileges', true, false, false],
  ['Examples', 'Nepal Heritage, city cards', 'Himal, Mandala, Barkha', 'Chandi, Yatri, Bachat'],
];
export function collectionsHTML(hi = '') {
  const cell = (v) => (v === true ? `${icon('check', 's tt-y')}<span class="sr">Yes</span>` : v === false ? '<span class="tt-no" aria-hidden="true">—</span><span class="sr">No</span>' : esc(v));
  return `<div class="tt">
    <table class="tt-t">
      <caption class="sr">The three card collections compared</caption>
      <thead><tr><th scope="col"><span class="sr">Feature</span></th>${KINDS.map((k) => `<th scope="col" class="t-${k.id} ${k.id === hi ? 'hi' : ''}"><b>${esc(k.name)}</b><small>${esc(k.how)}</small></th>`).join('')}</tr></thead>
      <tbody>${ROWS.map(([f, ...v]) => `<tr><th scope="row">${esc(f)}</th>${v.map((x, j) => `<td class="${KINDS[j].id === hi ? 'hi' : ''}">${cell(x)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
    <p class="tt-n">${icon('info', 's')}Every customer gets the same money features. Collections change the card design and, for Passport cards, add local privileges. Your AI plan never affects your cards or privileges.</p>
  </div>`;
}

/**
 * Open the showcase on design `i`.
 *   from      the gallery card it lifts out of (and returns to on close), if any
 *   onUse(d)  make d the card's design;  onUnlock(col, done);  onStudio(i)  open the full studio on i
 */
export function openStory(i, { list = DESIGNS, from = null, onUse, onUnlock, onStudio, onEarn } = {}) {
  const ALL = list, N = ALL.length, mod = (k) => ((k % N) + N) % N;
  const still = reducedMotion();
  let idx = mod(i), back = document.activeElement, closing = false;
  const wrap = document.createElement('div');
  wrap.className = 'cst';
  wrap.innerHTML = `<div class="cst-bg" aria-hidden="true">${KINDS.map((t) => `<video class="cst-vid" data-t="${t.id}" src="assets/cards/bg-${t.id}.mp4" muted playsinline loop preload="auto" disablepictureinpicture></video>`).join('')}<i class="cst-glow"></i></div>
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
    const main = open ? (inUse ? `<span class="btn lg ghost cst-inuse" aria-disabled="true">${icon('check', 's')}Your card design</span>` : '<button class="btn lg gilt" data-use>Use this design</button>')
      : c.kind === 'design' ? `<button class="btn lg gilt" data-unlock>Unlock for ${c.price} ResPoints</button>`
        : `<button class="btn lg gilt" data-how>${c.kind === 'passport' ? 'How to earn it' : 'See the milestone'}</button>`;
    return `<div class="cst-acts">${main}<button class="btn lg ghost" data-studio>Open in the studio</button></div>`;
  };
  /** How this card is earned or unlocked, with demo controls where the real thing cannot happen yet. */
  const ways = (d) => {
    const c = d.col;
    if (c.kind === 'passport') {
      const p = placeOf(c), n = Math.min(daysIn(p), DAYS), res = residentOf(p), done = placeEarned(p), where = placeName(p);
      return `<div class="cst-ways"><h3>${done ? 'Earned' : 'How to earn it'}</h3>
        <div class="cst-way"><span class="cst-wn">${res ? icon('check', 's') : '1'}</span><div><b>Live in ${esc(where)}</b><small>${res ? 'Your home, from sign-up' : 'Your home city or country is yours from sign-up'}</small></div></div>
        <div class="cst-way"><span class="cst-wn">${!res && done ? icon('check', 's') : '2'}</span><div><b>Use your card in ${esc(where)} on ${DAYS} separate days</b><small>${n} of ${DAYS} days · any amount counts, even one coffee</small>
          <span class="cst-days" aria-label="${n} of ${DAYS} days">${Array.from({ length: DAYS }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>
          ${done ? '' : `<button type="button" class="btn sm ghost cst-demo" data-demo-day>${icon('plus', 's')}Record a demo day in ${esc(where)}</button>
          <small class="cst-dn">Demo: the card is not live, so this records a pretend day of card use. No money moves.</small>`}</div></div>
        <p class="cst-fine">Earned, never bought. There is no amount to reach and nothing to spend for it.</p></div>`;
    }
    if (c.kind === 'signature') {
      const m = MILESTONES[c.milestone], [a, b, unit] = m.progress(), met = milestoneMet(c);
      return `<div class="cst-ways"><h3>${met ? 'Earned' : 'The milestone'}</h3>
        <div class="cst-way"><span class="cst-wn">${met ? icon('check', 's') : icon('star', 's')}</span><div><b>${esc(m.label)}</b><small>${Math.min(a, b)} of ${b} ${esc(unit)}</small>
          <span class="cst-bar" role="progressbar" aria-label="${esc(m.label)}" aria-valuemin="0" aria-valuemax="${b}" aria-valuenow="${Math.min(a, b)}"><i style="width:${met ? 100 : Math.min(100, (a / b) * 100).toFixed(1)}%"></i></span>
          ${met ? '' : `<button type="button" class="btn sm ghost cst-demo" data-demo-mile>${icon('eye', 's')}Preview it as earned (demo)</button>`}</div></div>
        <button type="button" class="btn sm ghost cst-holo" data-holo>${icon('wand', 's')}See the metal finish</button>
        <p class="cst-fine">Signature cards reward time and good habits, never amounts spent. They cannot be bought.</p></div>`;
    }
    return open(c) ? '' : `<div class="cst-ways"><h3>Unlock with ResPoints</h3><div class="cst-way"><span class="cst-wn">${icon('star', 's')}</span><div><b>${c.price} ResPoints</b><small>You have ${balance()}. Points come from everyday actions in Rewards, never from trading.</small></div></div></div>`;
  };
  const open = (c) => unlocked(c);
  const perksHTML = (d) => {
    const c = d.col; if (c.kind !== 'passport' || !c.perks) return '';
    const done = placeEarned(placeOf(c));
    return `<div class="cst-ben"><h3>Local privileges <small>illustrative</small></h3><ul>${c.perks.map((x) => `<li><span>${esc(x)}</span><b>${done ? icon('check', 's tt-y') : '<span class="tt-no">—</span>'}</b></li>`).join('')}</ul>
      <p class="cst-fine">${done ? 'Yours, whichever card design you use.' : 'Yours once earned, whichever card design you use.'} ${esc(PRIVILEGE_NOTE)}</p></div>`;
  };
  /** What the card is made of and how it behaves. Physical cards are planned, so their lines say so. */
  const specs = (d) => {
    const c = d.col, k = kindOf(c);
    const art = { plate: 'Oil-style painting, made in Higgsfield from our own brief', dhaka: 'Dhaka weave, drawn in code', mandala: 'Fine line seal, drawn in code', fluid: 'Flowing colour, drawn in code' }[d.art] || 'Artwork';
    const rows = [
      ['Card', 'Virtual debit card (demo)'],
      ['Collection', `${k.name}${c.country && c.kind === 'passport' ? ` · ${c.country}` : ''} · ${c.name}`],
      ['Artwork', art],
      ['Finish', d.art === 'fluid' ? 'Gloss, with moving light' : 'Matte, fine rim, moving light'],
      ['Physical card', `Planned · ${c.kind === 'signature' ? 'metal' : c.kind === 'passport' ? 'recycled plastic' : 'recycled plastic, soft-touch'}`],
      ['Size', 'Standard bank card, 85.6 × 54 mm'],
      ['Pay', 'Contactless and online, when live'],
    ];
    return `<div class="cst-specs"><h3>Card specs</h3><dl>${rows.map(([kk, v]) => `<div><dt>${esc(kk)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>`;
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
    const c = d.col, k = kindOf(c), st = statusOf(c), sibs = c.designs;
    if (wrap.dataset.tier !== k.id) setVideo(k.id);
    wrap.dataset.tier = k.id;
    wrap.style.setProperty('--cst-c', d.c?.[1] || '#d8b36f');
    wrap.querySelector('[data-tier]').innerHTML = `${esc(k.name)}<small>${esc(st.text)}</small>`;
    host.innerHTML = cardHTML(d, { label: true, locked: !unlocked(c) });
    body.innerHTML = `
      <div class="cst-id"><h2 id="cstH">${esc(d.name)}</h2>${d.en ? `<p class="cst-en">${esc(d.en)}</p>` : ''}<p class="cst-col">${esc(c.name)} · <b>${esc(k.name)}${c.kind === 'passport' ? ` · ${esc(countryBy(c.country).collection)}` : ''}</b></p></div>
      ${sibs.length > 1 ? `<div class="cst-sib" role="group" aria-label="Other designs in ${esc(c.name)}">${sibs.map((s2) => `<button type="button" class="chip ${s2.id === d.id ? 'on' : ''}" data-go="${s2.id}" ${s2.id === d.id ? 'aria-current="true"' : ''}>${esc(s2.name)}</button>`).join('')}</div>` : ''}
      ${actions(d)}
      ${ways(d)}
      ${perksHTML(d)}
      <div class="cst-txt"><h3>The theme</h3><p>${esc(c.story || c.sub)}</p><h3>How it works</h3><p>${esc(c.why || '')}</p></div>
      ${specs(d)}
      <h3 class="cst-th">Passport, Design and Signature</h3>
      ${collectionsHTML(k.id)}`;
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
    if (e.target.closest('[data-how]')) { body.querySelector('.cst-ways')?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); return; }
    if (e.target.closest('[data-demo-day]')) {
      const d = ALL[idx], p = placeOf(d.col), was = placeEarned(p);
      addDemoDay(p);
      if (!was && placeEarned(p)) { onEarn?.(d.col); playUnlock({ design: d, place: p }).then(() => fill(ALL[idx], true)); return; }
      fill(d, true); return;
    }
    if (e.target.closest('[data-holo]')) { showMetal(ALL[idx]); return; }
    if (e.target.closest('[data-demo-mile]')) { const d = ALL[idx]; markMilestoneDemo(d.col); onEarn?.(d.col); playUnlock({ design: d }).then(() => fill(ALL[idx], true)); return; }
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

// A Signature card's planned metal finish: the card front in holographic brushed metal that tilts
// with the finger (Originkit's Holo Card Dispenser, used as delivered). The picture is this app's own
// card artwork, rendered to assets/cards/holo-<id>.webp; no outside image is used.
function showMetal(d) {
  openSheet({
    label: `${d.name} in metal`, cls: 'shs-holo',
    html: `<div class="cf-dlg ho-dlg"><h2 tabindex="-1" data-sh-focus>${esc(d.name)} in metal</h2>
      <div class="ho-stage" data-holo-stage><img src="assets/cards/holo-${esc(d.id)}.webp" alt="" class="ho-flat"></div>
      <p class="ho-n">Move your finger or pointer over the card to catch the light; tap it for a pass of foil.</p>
      <p class="cst-fine">Concept: Signature cards are planned in metal. The finish shown is an illustration, not the final card.</p>
      <div class="fl-go"><button class="btn lg ghost" data-sh-close>Close</button></div></div>`,
    onMount(b) {
      const stage = b.querySelector('[data-holo-stage]');
      mountOk('holo', stage, {
        image: { src: `assets/cards/holo-${d.id}.webp`, alt: `${d.name} card` }, background: 'transparent',
        metal: 46, foilStrength: 60, scale: 96, speed: 50, style: { minWidth: 0, minHeight: 0 },
        advanced: { cardRadius: 16, shadowOpacity: 60, glitter: 30 },
      }).then((h) => { if (h) stage.querySelector('.ho-flat')?.remove(); });
    },
  });
}
